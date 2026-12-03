import { Router } from 'express';
import { authenticateJWT } from '../../middleware/authenticate';
import { authorize, authorizeGlobal } from '../../middleware/authorize';
import { resolveProjectRole } from '../../middleware/resolveProjectRole';
import { validate } from '../../middleware/validate';
import * as projectController from './project.controller';
import { addMemberSchema, createProjectSchema, updateMemberRoleSchema } from './project.schema';

const router = Router();

router.post(
  '/',
  authenticateJWT,
  authorizeGlobal(['ADMIN']),
  validate({ body: createProjectSchema }),
  projectController.create
);

router.get('/', authenticateJWT, projectController.list);

router.get('/:projectId', authenticateJWT, resolveProjectRole, projectController.getById);

router.post(
  '/:projectId/members',
  authenticateJWT,
  resolveProjectRole,
  authorize('project:manage_members'),
  validate({ body: addMemberSchema }),
  projectController.addMember
);

router.patch(
  '/:projectId/members/:userId',
  authenticateJWT,
  resolveProjectRole,
  authorize('project:manage_members'),
  validate({ body: updateMemberRoleSchema }),
  projectController.updateMemberRole
);

router.delete(
  '/:projectId/members/:userId',
  authenticateJWT,
  resolveProjectRole,
  authorize('project:manage_members'),
  projectController.removeMember
);

export default router;
