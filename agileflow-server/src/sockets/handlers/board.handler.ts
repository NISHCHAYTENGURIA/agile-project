import { Server as SocketIOServer } from 'socket.io';
import { Types } from 'mongoose';
import { Project } from '../../models/Project';
import { AuthenticatedSocket } from '../socketServer';

// Track active socket IDs per (projectId -> userId -> Set<socketId>)
const roomPresence = new Map<string, Map<string, Set<string>>>();

function addPresence(projectId: string, userId: string, socketId: string): string[] {
  let usersMap = roomPresence.get(projectId);
  if (!usersMap) {
    usersMap = new Map();
    roomPresence.set(projectId, usersMap);
  }
  let sockets = usersMap.get(userId);
  if (!sockets) {
    sockets = new Set();
    usersMap.set(userId, sockets);
  }
  sockets.add(socketId);
  return Array.from(usersMap.keys());
}

function removePresence(projectId: string, userId: string, socketId: string): {
  stillOnline: boolean;
  onlineUserIds: string[];
} {
  const usersMap = roomPresence.get(projectId);
  if (!usersMap) return { stillOnline: false, onlineUserIds: [] };

  const sockets = usersMap.get(userId);
  if (sockets) {
    sockets.delete(socketId);
    if (sockets.size === 0) {
      usersMap.delete(userId);
    }
  }

  const stillOnline = usersMap.has(userId);
  if (usersMap.size === 0) {
    roomPresence.delete(projectId);
  }
  return {
    stillOnline,
    onlineUserIds: Array.from(usersMap.keys()),
  };
}

export function getOnlineUserIds(projectId: string): string[] {
  const usersMap = roomPresence.get(projectId);
  return usersMap ? Array.from(usersMap.keys()) : [];
}

async function verifyMembership(projectId: string, userId: string, globalRole: string): Promise<boolean> {
  if (!Types.ObjectId.isValid(projectId)) return false;
  const project = await Project.findById(projectId).select('members').lean();
  if (!project) return false;
  if (globalRole === 'ADMIN') return true;
  return project.members.some((m) => m.userId.toString() === userId);
}

export function registerBoardHandlers(io: SocketIOServer, socket: AuthenticatedSocket): void {
  const userId = socket.data.user.id;
  const globalRole = socket.data.user.role;

  socket.on(
    'join_project_room',
    async (
      payload: { projectId?: string },
      ack?: (response: { success: boolean; room?: string; onlineUserIds?: string[]; error?: string }) => void
    ) => {
      try {
        const projectId = payload?.projectId;
        if (!projectId) {
          return ack?.({ success: false, error: 'INVALID_PROJECT_ID' });
        }

        const isMember = await verifyMembership(projectId, userId, globalRole);
        if (!isMember) {
          return ack?.({ success: false, error: 'FORBIDDEN_ROOM_ACCESS' });
        }

        const room = `project:${projectId}`;
        await socket.join(room);
        socket.data.joinedProjects.add(projectId);

        const onlineUserIds = addPresence(projectId, userId, socket.id);
        ack?.({ success: true, room, onlineUserIds });

        io.to(room).emit('presence_updated', {
          userId,
          status: 'online',
          onlineUserIds,
        });
      } catch {
        ack?.({ success: false, error: 'ROOM_JOIN_FAILED' });
      }
    }
  );

  socket.on(
    'leave_project_room',
    async (payload: { projectId?: string }, ack?: (res: { success: boolean }) => void) => {
      const projectId = payload?.projectId;
      if (!projectId) {
        return ack?.({ success: false });
      }

      const room = `project:${projectId}`;
      await socket.leave(room);
      socket.data.joinedProjects.delete(projectId);

      const { stillOnline, onlineUserIds } = removePresence(projectId, userId, socket.id);
      if (!stillOnline) {
        io.to(room).emit('presence_updated', {
          userId,
          status: 'offline',
          onlineUserIds,
        });
      }
      ack?.({ success: true });
    }
  );

  socket.on('disconnecting', () => {
    for (const projectId of socket.data.joinedProjects) {
      const room = `project:${projectId}`;
      const { stillOnline, onlineUserIds } = removePresence(projectId, userId, socket.id);
      if (!stillOnline) {
        io.to(room).emit('presence_updated', {
          userId,
          status: 'offline',
          onlineUserIds,
        });
      }
    }
    socket.data.joinedProjects.clear();
  });
}
