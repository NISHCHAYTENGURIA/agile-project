import { Router } from 'express';
import { authenticateJWT } from '../../middleware/authenticate';
import { resolveProjectRole } from '../../middleware/resolveProjectRole';
import { authorize } from '../../middleware/authorize';
import * as activityController from './activity.controller';

const router = Router({ mergeParams: true });

router.get('/', authenticateJWT, resolveProjectRole, authorize('analytics:view'), activityController.getActivity);

export default router;
