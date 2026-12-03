import { Router } from 'express';
import { authenticateJWT } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { resolveProjectRole } from '../../middleware/resolveProjectRole';
import { validate } from '../../middleware/validate';
import * as taskController from './task.controller';
import { createTaskSchema, moveTaskSchema, updateTaskSchema } from './task.schema';

const router = Router({ mergeParams: true });

router.post(
  '/',
  authenticateJWT,
  resolveProjectRole,
  authorize('task:create'),
  validate({ body: createTaskSchema }),
  taskController.create
);

router.get(
  '/',
  authenticateJWT,
  resolveProjectRole,
  authorize('analytics:view'),
  taskController.list
);

router.get(
  '/:taskId',
  authenticateJWT,
  resolveProjectRole,
  authorize('analytics:view'),
  taskController.getById
);

router.patch(
  '/:taskId/move',
  authenticateJWT,
  resolveProjectRole,
  authorize('task:move', (role) =>
    role === 'PRODUCT_OWNER' ? 'PRODUCT_OWNER_READ_ONLY_BOARD' : 'FORBIDDEN'
  ),
  validate({ body: moveTaskSchema }),
  taskController.move
);

router.patch(
  '/:taskId',
  authenticateJWT,
  resolveProjectRole,
  authorize('task:update'),
  validate({ body: updateTaskSchema }),
  taskController.update
);

router.delete(
  '/:taskId',
  authenticateJWT,
  resolveProjectRole,
  authorize('task:delete'),
  taskController.remove
);

export default router;
