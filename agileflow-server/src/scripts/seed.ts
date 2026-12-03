import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { ActivityLog } from '../models/ActivityLog';
import { Project } from '../models/Project';
import { Sprint } from '../models/Sprint';
import { Task } from '../models/Task';
import { User } from '../models/User';

async function seed() {
  await connectDatabase();

  await Promise.all([
    ActivityLog.deleteMany({}),
    Task.deleteMany({}),
    Sprint.deleteMany({}),
    Project.deleteMany({}),
    User.deleteMany({}),
  ]);

  const passwordHash = await bcrypt.hash('Password@2026', 10);

  const [admin, po, sm, dev1, dev2] = await User.create([
    { name: 'Aarav Sharma', email: 'admin@agileflow.io', passwordHash, role: 'ADMIN' },
    { name: 'Meera Nair', email: 'po@agileflow.io', passwordHash, role: 'MEMBER' },
    { name: 'Rohan Kapoor', email: 'scrum@agileflow.io', passwordHash, role: 'MEMBER' },
    { name: 'Priya Verma', email: 'priya@agileflow.io', passwordHash, role: 'MEMBER' },
    { name: 'Kabir Mehta', email: 'kabir@agileflow.io', passwordHash, role: 'MEMBER' },
  ]);

  const agf = await Project.create({
    title: 'AgileFlow Core Platform',
    key: 'AGF',
    description: 'Core sprint engine, real-time Kanban board, and burndown analytics.',
    ownerId: admin._id,
    members: [
      { userId: po._id, role: 'PRODUCT_OWNER' },
      { userId: sm._id, role: 'SCRUM_MASTER' },
      { userId: dev1._id, role: 'DEVELOPER' },
      { userId: dev2._id, role: 'DEVELOPER' },
    ],
    issueCounter: 10,
  });

  await User.updateMany(
    { _id: { $in: [admin._id, po._id, sm._id, dev1._id, dev2._id] } },
    { $addToSet: { assignedProjects: agf._id } }
  );

  const now = new Date();
  const dayMs = 24 * 60 * 60 * 1000;

  const [sprint2, sprint3, sprint4, sprint5] = await Sprint.create([
    {
      projectId: agf._id,
      name: 'Sprint 2 - Auth & RBAC',
      goal: 'JWT dual-token authentication and project RBAC guards.',
      startDate: new Date(now.getTime() - 35 * dayMs),
      endDate: new Date(now.getTime() - 21 * dayMs),
      status: 'completed',
    },
    {
      projectId: agf._id,
      name: 'Sprint 3 - Backlog Engine',
      goal: 'Sprint planning and fractional orderIndex backlog.',
      startDate: new Date(now.getTime() - 20 * dayMs),
      endDate: new Date(now.getTime() - 7 * dayMs),
      status: 'completed',
    },
    {
      projectId: agf._id,
      name: 'Sprint 4 - Real-Time Sync',
      goal: 'Deliver WebSocket Kanban board sync and optimistic locking.',
      startDate: new Date(now.getTime() - 5 * dayMs),
      endDate: new Date(now.getTime() + 9 * dayMs),
      status: 'active',
    },
    {
      projectId: agf._id,
      name: 'Sprint 5 - Analytics Polish',
      goal: 'Exportable sprint velocity and workload charts.',
      startDate: new Date(now.getTime() + 10 * dayMs),
      endDate: new Date(now.getTime() + 24 * dayMs),
      status: 'planned',
    },
  ]);

  await Task.insertMany([
    // Historical completed sprint tasks for velocity
    {
      projectId: agf._id,
      sprintId: sprint2._id,
      issueKey: 'AGF-1',
      title: 'Implement dual-token JWT rotation',
      type: 'story',
      status: 'done',
      priority: 'critical',
      storyPoints: 13,
      assigneeId: dev1._id,
      reporterId: po._id,
      orderIndex: 1024,
      completedAt: new Date(now.getTime() - 24 * dayMs),
    },
    {
      projectId: agf._id,
      sprintId: sprint2._id,
      issueKey: 'AGF-2',
      title: 'Add project RBAC middleware',
      type: 'task',
      status: 'done',
      priority: 'high',
      storyPoints: 8,
      assigneeId: dev2._id,
      reporterId: po._id,
      orderIndex: 2048,
      completedAt: new Date(now.getTime() - 22 * dayMs),
    },
    {
      projectId: agf._id,
      sprintId: sprint3._id,
      issueKey: 'AGF-3',
      title: 'Build backlog accordion drag-and-drop',
      type: 'story',
      status: 'done',
      priority: 'high',
      storyPoints: 13,
      assigneeId: dev1._id,
      reporterId: po._id,
      orderIndex: 1024,
      completedAt: new Date(now.getTime() - 12 * dayMs),
    },
    {
      projectId: agf._id,
      sprintId: sprint3._id,
      issueKey: 'AGF-4',
      title: 'Sprint rollover transaction logic',
      type: 'task',
      status: 'done',
      priority: 'medium',
      storyPoints: 8,
      assigneeId: dev2._id,
      reporterId: sm._id,
      orderIndex: 2048,
      completedAt: new Date(now.getTime() - 9 * dayMs),
    },
    // Active sprint tasks
    {
      projectId: agf._id,
      sprintId: sprint4._id,
      issueKey: 'AGF-5',
      title: 'Socket.io project room authentication',
      type: 'story',
      status: 'done',
      priority: 'high',
      storyPoints: 8,
      assigneeId: dev1._id,
      reporterId: po._id,
      orderIndex: 1024,
      completedAt: new Date(now.getTime() - 2 * dayMs),
    },
    {
      projectId: agf._id,
      sprintId: sprint4._id,
      issueKey: 'AGF-6',
      title: 'Optimistic lock conflict recovery UI',
      type: 'bug',
      status: 'review',
      priority: 'critical',
      storyPoints: 5,
      assigneeId: dev2._id,
      reporterId: sm._id,
      dueDate: new Date(now.getTime() + 2 * dayMs),
      orderIndex: 1024,
    },
    {
      projectId: agf._id,
      sprintId: sprint4._id,
      issueKey: 'AGF-7',
      title: 'Implement JWT silent refresh interceptor',
      type: 'story',
      status: 'in-progress',
      priority: 'high',
      storyPoints: 5,
      assigneeId: dev1._id,
      reporterId: po._id,
      dueDate: new Date(now.getTime() + 3 * dayMs),
      orderIndex: 1024,
    },
    {
      projectId: agf._id,
      sprintId: sprint4._id,
      issueKey: 'AGF-8',
      title: 'Add Redis Pub/Sub board event adapter',
      type: 'task',
      status: 'todo',
      priority: 'medium',
      storyPoints: 3,
      assigneeId: dev2._id,
      reporterId: sm._id,
      dueDate: new Date(now.getTime() + 5 * dayMs),
      orderIndex: 1024,
    },
    // Planned sprint & backlog
    {
      projectId: agf._id,
      sprintId: sprint5._id,
      issueKey: 'AGF-9',
      title: 'Export sprint burndown CSV report',
      type: 'story',
      status: 'todo',
      priority: 'medium',
      storyPoints: 5,
      assigneeId: dev1._id,
      reporterId: po._id,
      orderIndex: 1024,
    },
    {
      projectId: agf._id,
      sprintId: null,
      issueKey: 'AGF-10',
      title: 'Keyboard shortcuts for board quick filters',
      type: 'task',
      status: 'backlog',
      priority: 'low',
      storyPoints: 3,
      assigneeId: null,
      reporterId: po._id,
      orderIndex: 1024,
    },
  ]);

  await ActivityLog.create({
    projectId: agf._id,
    userId: sm._id,
    action: 'SPRINT_STARTED',
    metadata: { sprintId: sprint4._id.toString(), sprintName: sprint4.name },
  });

  console.log('Seeded AgileFlow demo database successfully.');
  console.log('Demo credentials (password: Password@2026):');
  console.log('  Admin:         admin@agileflow.io');
  console.log('  Product Owner: po@agileflow.io');
  console.log('  Scrum Master:  scrum@agileflow.io');
  console.log('  Developer 1:   priya@agileflow.io');
  console.log('  Developer 2:   kabir@agileflow.io');

  await disconnectDatabase();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
