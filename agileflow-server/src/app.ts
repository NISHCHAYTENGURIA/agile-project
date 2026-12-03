import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { apiRateLimiter } from './middleware/rateLimiter';
import activityRoutes from './modules/activity/activity.routes';
import analyticsRoutes from './modules/analytics/analytics.routes';
import authRoutes from './modules/auth/auth.routes';
import projectRoutes from './modules/projects/project.routes';
import sprintRoutes from './modules/sprints/sprint.routes';
import taskRoutes from './modules/tasks/task.routes';
import userRoutes from './modules/users/user.routes';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.CLIENT_URL,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use('/api/v1', apiRateLimiter);

  app.get('/health', (_req, res) => {
    res.json({ success: true, data: { status: 'ok', service: 'agileflow-server' } });
  });

  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/users', userRoutes);
  app.use('/api/v1/projects', projectRoutes);
  app.use('/api/v1/projects/:projectId/sprints', sprintRoutes);
  app.use('/api/v1/projects/:projectId/tasks', taskRoutes);
  app.use('/api/v1/projects/:projectId/analytics', analyticsRoutes);
  app.use('/api/v1/projects/:projectId/activity', activityRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
