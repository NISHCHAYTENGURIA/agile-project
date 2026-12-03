import { Server as HttpServer } from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { GlobalRole } from '../config/permissions';
import { initRedis } from '../config/redis';
import { User } from '../models/User';
import { registerBoardHandlers } from './handlers/board.handler';

export interface SocketUser {
  id: string;
  email: string;
  role: GlobalRole;
}

export interface AuthenticatedSocket extends Socket {
  data: {
    user: SocketUser;
    joinedProjects: Set<string>;
  };
}

let ioInstance: SocketIOServer | null = null;

export async function initSocketServer(httpServer: HttpServer): Promise<SocketIOServer> {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: env.CLIENT_URL,
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  const { pubClient, subClient, isRedisConnected } = await initRedis();
  if (isRedisConnected && pubClient && subClient) {
    io.adapter(createAdapter(pubClient, subClient));
  }

  io.use(async (socket, next) => {
    try {
      const rawToken =
        (socket.handshake.auth?.token as string | undefined) ||
        (socket.handshake.headers?.authorization?.replace(/^Bearer\s+/i, '') ?? undefined);

      if (!rawToken) {
        return next(new Error('UNAUTHORIZED'));
      }

      const decoded = jwt.verify(rawToken, env.JWT_ACCESS_SECRET) as {
        sub: string;
        email: string;
        role: GlobalRole;
      };

      const user = await User.findById(decoded.sub).select('_id email role isActive').lean();
      if (!user || !user.isActive) {
        return next(new Error('UNAUTHORIZED'));
      }

      const authSocket = socket as AuthenticatedSocket;
      authSocket.data = {
        user: {
          id: user._id.toString(),
          email: user.email,
          role: user.role,
        },
        joinedProjects: new Set<string>(),
      };

      return next();
    } catch {
      return next(new Error('UNAUTHORIZED'));
    }
  });

  io.on('connection', (socket) => {
    registerBoardHandlers(io, socket as AuthenticatedSocket);
  });

  ioInstance = io;
  return io;
}

export function getIO(): SocketIOServer | null {
  return ioInstance;
}

export function emitToProject(projectId: string, event: string, payload: unknown): void {
  if (!ioInstance) return;
  ioInstance.to(`project:${projectId}`).emit(event, payload);
}
