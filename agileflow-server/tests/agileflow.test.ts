import http from 'http';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { io as ioClient, Socket } from 'socket.io-client';
import { createApp } from '../src/app';
import { connectDatabase, disconnectDatabase } from '../src/config/database';
import { memoryStore } from '../src/config/redis';
import { ActivityLog } from '../src/models/ActivityLog';
import { Project } from '../src/models/Project';
import { Sprint } from '../src/models/Sprint';
import { Task } from '../src/models/Task';
import { User } from '../src/models/User';
import { initSocketServer } from '../src/sockets/socketServer';

let mongod: MongoMemoryServer;
let httpServer: http.Server;
let serverUrl: string;
const app = createApp();

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  mongod = await MongoMemoryServer.create();
  await connectDatabase(mongod.getUri());
  await Promise.all([
    User.syncIndexes(),
    Project.syncIndexes(),
    Sprint.syncIndexes(),
    Task.syncIndexes(),
    ActivityLog.syncIndexes(),
  ]);

  httpServer = http.createServer(app);
  await initSocketServer(httpServer);
  await new Promise<void>((resolve) => {
    httpServer.listen(0, '127.0.0.1', () => {
      const addr = httpServer.address();
      if (addr && typeof addr === 'object') {
        serverUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

afterAll(async () => {
  if (httpServer && httpServer.listening) {
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
  }
  await disconnectDatabase();
  if (mongod) {
    await mongod.stop();
  }
});

beforeEach(async () => {
  memoryStore.clear();
  await Promise.all([
    ActivityLog.deleteMany({}),
    Task.deleteMany({}),
    Sprint.deleteMany({}),
    Project.deleteMany({}),
    User.deleteMany({}),
  ]);
});

async function registerUser(name: string, email: string, password = 'Password@2026') {
  const res = await request(app).post('/api/v1/auth/register').send({ name, email, password });
  return res;
}

describe('AgileFlow Backend API & Real-Time Suite', () => {
  it('enforces dual-token rotation, reuse detection, and first-user ADMIN assignment', async () => {
    const adminRes = await registerUser('Admin User', 'admin@test.io');
    expect(adminRes.status).toBe(201);
    expect(adminRes.body.success).toBe(true);
    expect(adminRes.body.data.user.role).toBe('ADMIN');

    const cookies1 = adminRes.headers['set-cookie'] as unknown as string[];
    expect(cookies1?.[0]).toContain('refreshToken=');

    const memberRes = await registerUser('Dev User', 'dev@test.io');
    expect(memberRes.status).toBe(201);
    expect(memberRes.body.data.user.role).toBe('MEMBER');

    // Rotate refresh token once
    const refresh1 = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookies1);
    expect(refresh1.status).toBe(200);
    expect(refresh1.body.data.accessToken).toBeTruthy();

    const cookies2 = refresh1.headers['set-cookie'] as unknown as string[];
    expect(cookies2?.[0]).toContain('refreshToken=');

    // Reuse the already-consumed first cookie -> must detect reuse and revoke family
    const reuseAttempt = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookies1);
    expect(reuseAttempt.status).toBe(401);
    expect(reuseAttempt.body.error.code).toBe('TOKEN_REUSE_DETECTED');

    // Second cookie from same family must also now be revoked
    const afterRevoke = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookies2);
    expect(afterRevoke.status).toBe(401);
  });

  it('enforces two-tier RBAC across projects, sprints, and read-only PO board', async () => {
    const adminRes = await registerUser('Admin', 'admin@rbac.io');
    const poRes = await registerUser('Product Owner', 'po@rbac.io');
    const smRes = await registerUser('Scrum Master', 'sm@rbac.io');
    const devRes = await registerUser('Developer', 'dev@rbac.io');

    const adminToken = adminRes.body.data.accessToken;
    const poToken = poRes.body.data.accessToken;
    const smToken = smRes.body.data.accessToken;
    const devToken = devRes.body.data.accessToken;

    // Non-admin cannot create project
    const forbiddenProj = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${poToken}`)
      .send({ title: 'Blocked', key: 'BLK' });
    expect(forbiddenProj.status).toBe(403);

    // Admin creates project
    const projRes = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'AgileFlow Core', key: 'AGF', description: 'Main platform' });
    expect(projRes.status).toBe(201);
    const projectId = projRes.body.data._id;

    // Add PO, SM, DEV
    await request(app)
      .post(`/api/v1/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ email: 'po@rbac.io', role: 'PRODUCT_OWNER' })
      .expect(200);
    await request(app)
      .post(`/api/v1/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ email: 'sm@rbac.io', role: 'SCRUM_MASTER' })
      .expect(200);
    await request(app)
      .post(`/api/v1/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ email: 'dev@rbac.io', role: 'DEVELOPER' })
      .expect(200);

    // SM cannot invite members
    await request(app)
      .post(`/api/v1/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${smToken}`)
      .send({ email: 'x@rbac.io', role: 'DEVELOPER' })
      .expect(403);

    // PO cannot create sprint
    await request(app)
      .post(`/api/v1/projects/${projectId}/sprints`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        name: 'Sprint 1',
        startDate: '2026-12-01T00:00:00.000Z',
        endDate: '2026-12-14T00:00:00.000Z',
      })
      .expect(403);

    // SM creates two planned sprints
    const s1 = await request(app)
      .post(`/api/v1/projects/${projectId}/sprints`)
      .set('Authorization', `Bearer ${smToken}`)
      .send({
        name: 'Sprint 1',
        startDate: '2026-12-01T00:00:00.000Z',
        endDate: '2026-12-14T00:00:00.000Z',
      })
      .expect(201);
    const sprint1Id = s1.body.data._id;

    const s2 = await request(app)
      .post(`/api/v1/projects/${projectId}/sprints`)
      .set('Authorization', `Bearer ${smToken}`)
      .send({
        name: 'Sprint 2',
        startDate: '2026-12-15T00:00:00.000Z',
        endDate: '2026-12-28T00:00:00.000Z',
      })
      .expect(201);
    const sprint2Id = s2.body.data._id;

    // Empty sprint cannot start
    const emptyStart = await request(app)
      .patch(`/api/v1/projects/${projectId}/sprints/${sprint1Id}/start`)
      .set('Authorization', `Bearer ${smToken}`)
      .send({});
    expect(emptyStart.status).toBe(400);
    expect(emptyStart.body.error.code).toBe('EMPTY_SPRINT');

    // Create two tasks in sprint 1 and one in sprint 2
    const t1 = await request(app)
      .post(`/api/v1/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${devToken}`)
      .send({
        sprintId: sprint1Id,
        title: 'Build Kanban drag and drop',
        storyPoints: 5,
        priority: 'high',
        assigneeId: devRes.body.data.user._id,
      })
      .expect(201);
    expect(t1.body.data.issueKey).toBe('AGF-1');

    await request(app)
      .post(`/api/v1/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({
        sprintId: sprint2Id,
        title: 'Future sprint item',
        storyPoints: 3,
      })
      .expect(201);

    // Start Sprint 1
    await request(app)
      .patch(`/api/v1/projects/${projectId}/sprints/${sprint1Id}/start`)
      .set('Authorization', `Bearer ${smToken}`)
      .send({})
      .expect(200);

    // Starting Sprint 2 concurrently must fail with 409 ACTIVE_SPRINT_ALREADY_EXISTS
    const dupStart = await request(app)
      .patch(`/api/v1/projects/${projectId}/sprints/${sprint2Id}/start`)
      .set('Authorization', `Bearer ${smToken}`)
      .send({});
    expect(dupStart.status).toBe(409);
    expect(dupStart.body.error.code).toBe('ACTIVE_SPRINT_ALREADY_EXISTS');

    // Product Owner is read-only on Kanban board moves
    const poMove = await request(app)
      .patch(`/api/v1/projects/${projectId}/tasks/${t1.body.data._id}/move`)
      .set('Authorization', `Bearer ${poToken}`)
      .send({ status: 'in-progress', orderIndex: 1024, version: 0 });
    expect(poMove.status).toBe(403);
    expect(poMove.body.error.code).toBe('PRODUCT_OWNER_READ_ONLY_BOARD');

    // Developer moves task cleanly
    const devMove = await request(app)
      .patch(`/api/v1/projects/${projectId}/tasks/${t1.body.data._id}/move`)
      .set('Authorization', `Bearer ${devToken}`)
      .send({ status: 'done', orderIndex: 1024, version: 0, mutationId: 'mut-1' });
    expect(devMove.status).toBe(200);
    expect(devMove.body.data.status).toBe('done');
    expect(devMove.body.data.completedAt).toBeTruthy();
    expect(devMove.body.data.__v).toBe(1);

    // Stale version fails with 409 OPTIMISTIC_LOCK_CONFLICT
    const staleMove = await request(app)
      .patch(`/api/v1/projects/${projectId}/tasks/${t1.body.data._id}/move`)
      .set('Authorization', `Bearer ${devToken}`)
      .send({ status: 'review', orderIndex: 2048, version: 0 });
    expect(staleMove.status).toBe(409);
    expect(staleMove.body.error.code).toBe('OPTIMISTIC_LOCK_CONFLICT');
    expect(staleMove.body.error.details[0].__v).toBe(1);
  });

  it('handles precision reindexing, sprint rollover, analytics, user deactivation, and sockets', async () => {
    const adminRes = await registerUser('Admin', 'admin@e2e.io');
    const devRes = await registerUser('Dev', 'dev@e2e.io');
    const outsiderRes = await registerUser('Outsider', 'out@e2e.io');

    const adminToken = adminRes.body.data.accessToken;
    const devToken = devRes.body.data.accessToken;
    const outsiderToken = outsiderRes.body.data.accessToken;

    const proj = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Socket & Analytics', key: 'SNA' })
      .expect(201);
    const projectId = proj.body.data._id;

    await request(app)
      .post(`/api/v1/projects/${projectId}/members`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ email: 'dev@e2e.io', role: 'DEVELOPER' })
      .expect(200);

    const s1 = await request(app)
      .post(`/api/v1/projects/${projectId}/sprints`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Sprint Alpha',
        startDate: new Date(Date.now() - 3 * 86400000).toISOString(),
        endDate: new Date(Date.now() + 4 * 86400000).toISOString(),
      })
      .expect(201);
    const sprintId = s1.body.data._id;

    const tDone = await request(app)
      .post(`/api/v1/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        sprintId,
        title: 'Task Done',
        storyPoints: 8,
        assigneeId: devRes.body.data.user._id,
      })
      .expect(201);

    const tTodo = await request(app)
      .post(`/api/v1/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        sprintId,
        title: 'Task Incomplete',
        storyPoints: 5,
        assigneeId: devRes.body.data.user._id,
      })
      .expect(201);

    await request(app)
      .patch(`/api/v1/projects/${projectId}/sprints/${sprintId}/start`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({})
      .expect(200);

    // Connect Socket.io as dev and verify room join & task_moved broadcast
    const devSocket: Socket = ioClient(serverUrl, {
      auth: { token: devToken },
      transports: ['websocket'],
    });

    await new Promise<void>((resolve, reject) => {
      devSocket.on('connect', () => resolve());
      devSocket.on('connect_error', (err) => reject(err));
    });

    const joinAck = await new Promise<{ success: boolean; error?: string }>((resolve) => {
      devSocket.emit('join_project_room', { projectId }, resolve);
    });
    expect(joinAck.success).toBe(true);

    // Outsider cannot join room
    const outsiderSocket: Socket = ioClient(serverUrl, {
      auth: { token: outsiderToken },
      transports: ['websocket'],
    });
    await new Promise<void>((resolve) => outsiderSocket.on('connect', () => resolve()));
    const outAck = await new Promise<{ success: boolean; error?: string }>((resolve) => {
      outsiderSocket.emit('join_project_room', { projectId }, resolve);
    });
    expect(outAck.success).toBe(false);
    expect(outAck.error).toBe('FORBIDDEN_ROOM_ACCESS');
    outsiderSocket.disconnect();

    // Listen for task_moved + board_reindexed
    const movedPromise = new Promise<{ mutationId: string; task: { status: string } }>((resolve) => {
      devSocket.once('task_moved', resolve);
    });

    await request(app)
      .patch(`/api/v1/projects/${projectId}/tasks/${tDone.body.data._id}/move`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'done', orderIndex: 1024, version: 0, mutationId: 'mut-socket' })
      .expect(200);

    const movedEvent = await movedPromise;
    expect(movedEvent.mutationId).toBe('mut-socket');
    expect(movedEvent.task.status).toBe('done');

    // Trigger precision reindex by placing tTodo at orderIndex = 0.00005 in 'done' or 'todo'
    const reindexPromise = new Promise<{ positions: Array<{ orderIndex: number }> }>((resolve) => {
      devSocket.once('board_reindexed', resolve);
    });

    await request(app)
      .patch(`/api/v1/projects/${projectId}/tasks/${tTodo.body.data._id}/move`)
      .set('Authorization', `Bearer ${devToken}`)
      .send({ status: 'todo', orderIndex: 0.00005, version: 0 })
      .expect(200);

    const reindexed = await reindexPromise;
    expect(reindexed.positions[0].orderIndex).toBe(1024);

    devSocket.disconnect();

    // Analytics endpoint check before sprint completion
    const analytics = await request(app)
      .get(`/api/v1/projects/${projectId}/analytics?sprintId=${sprintId}`)
      .set('Authorization', `Bearer ${devToken}`)
      .expect(200);
    expect(analytics.body.data.burndown.totalPoints).toBe(13);
    expect(analytics.body.data.distribution.byStatus.length).toBeGreaterThanOrEqual(2);

    // Complete sprint with rollover to BACKLOG
    const completeRes = await request(app)
      .post(`/api/v1/projects/${projectId}/sprints/${sprintId}/complete`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ rolloverTarget: 'BACKLOG', targetSprintId: null })
      .expect(200);

    expect(completeRes.body.data.summary.completedStoryPoints).toBe(8);
    expect(completeRes.body.data.summary.rolledOverStoryPoints).toBe(5);

    // Verify rolled-over task is now in backlog (sprintId: null)
    const rolledTask = await Task.findById(tTodo.body.data._id).lean();
    expect(rolledTask?.sprintId).toBeNull();
    expect(rolledTask?.status).toBe('backlog');

    // Verify user deactivation preserves done tasks and unassigns incomplete tasks
    const deactRes = await request(app)
      .patch(`/api/v1/users/${devRes.body.data.user._id}/deactivate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({})
      .expect(200);

    expect(deactRes.body.data.unassignedActiveTasksCount).toBe(1);
    const doneTaskAfter = await Task.findById(tDone.body.data._id).lean();
    const todoTaskAfter = await Task.findById(tTodo.body.data._id).lean();
    expect(doneTaskAfter?.assigneeId?.toString()).toBe(devRes.body.data.user._id);
    expect(todoTaskAfter?.assigneeId).toBeNull();
  });
});
