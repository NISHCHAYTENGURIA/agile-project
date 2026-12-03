import { Router } from 'express';
import { authenticateJWT } from '../../middleware/authenticate';
import { authorizeGlobal } from '../../middleware/authorize';
import * as userController from './user.controller';

const router = Router();

router.get('/', authenticateJWT, userController.listUsers);
router.patch('/:userId/deactivate', authenticateJWT, authorizeGlobal(['ADMIN']), userController.deactivate);

export default router;
