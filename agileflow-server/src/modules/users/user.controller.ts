import { Request, Response, NextFunction } from 'express';
import { sendSuccess } from '../../utils/errors';
import { getParam } from '../../utils/params';
import * as userService from './user.service';

export async function listUsers(req: Request, res: Response, next: NextFunction) {
  try {
    const includeInactive = req.query.includeInactive === 'true' && req.authContext?.globalRole === 'ADMIN';
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const users = includeInactive
      ? await userService.listAllWorkspaceUsersForAdmin()
      : await userService.listWorkspaceUsers(search);
    return sendSuccess(res, users);
  } catch (err) {
    next(err);
  }
}

export async function deactivate(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = getParam(req, 'userId');
    const { successorOwnerId } = req.body as { successorOwnerId?: string };
    const result = await userService.deactivateUser(userId, req.authContext!.userId, successorOwnerId);
    return sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}
