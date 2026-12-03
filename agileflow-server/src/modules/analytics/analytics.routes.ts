import { Router } from 'express';
import { authenticateJWT } from '../../middleware/authenticate';
import { authorize } from '../../middleware/authorize';
import { resolveProjectRole } from '../../middleware/resolveProjectRole';
import * as analyticsController from './analytics.controller';

const router = Router({ mergeParams: true });

router.get(
  '/',
  authenticateJWT,
  resolveProjectRole,
  authorize('analytics:view'),
  analyticsController.getAnalytics
);

export default router;
