import { Router } from 'express';
import { authenticateJWT } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { resolveProjectRole } from '../../middleware/resolveProjectRole';
import { validate } from '../../middleware/validate';
import * as sprintController from './sprint.controller';
import { completeSprintSchema, createSprintSchema, startSprintSchema } from './sprint.schema';

const router = Router({ mergeParams: true });

router.get('/', authenticateJWT, resolveProjectRole, authorize('analytics:view'), sprintController.list);

router.post(
  '/',
  authenticateJWT,
  resolveProjectRole,
  authorize('sprint:manage'),
  validate({ body: createSprintSchema }),
  sprintController.create
);

router.patch(
  '/:sprintId/start',
  authenticateJWT,
  resolveProjectRole,
  authorize('sprint:manage'),
  validate({ body: startSprintSchema }),
  sprintController.start
);

router.post(
  '/:sprintId/complete',
  authenticateJWT,
  resolveProjectRole,
  authorize('sprint:manage'),
  validate({ body: completeSprintSchema }),
  sprintController.complete
);

router.delete(
  '/:sprintId',
  authenticateJWT,
  resolveProjectRole,
  authorize('sprint:manage'),
  sprintController.remove
);

export default router;
