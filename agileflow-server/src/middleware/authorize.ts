import { Request, Response, NextFunction } from 'express';
import { GlobalRole, hasPermission, Permission } from '../config/permissions';
import { AppError } from '../utils/errors';

export function authorizeGlobal(allowedRoles: GlobalRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.authContext) {
      return next(new AppError(401, 'UNAUTHENTICATED', 'Authentication required.'));
    }

    if (!allowedRoles.includes(req.authContext.globalRole)) {
      return next(
        new AppError(
          403,
          'FORBIDDEN',
          `Global role '${req.authContext.globalRole}' is not authorized for this action.`
        )
      );
    }

    next();
  };
}

export function authorize(
  requiredPermission: Permission,
  customDeniedCode?: (projectRole: string | null) => string | undefined
) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.authContext) {
      return next(new AppError(401, 'UNAUTHENTICATED', 'Authentication required.'));
    }

    const { globalRole, projectRole } = req.authContext;
    if (!hasPermission(globalRole, projectRole, requiredPermission)) {
      const code = customDeniedCode?.(projectRole) ?? 'FORBIDDEN';
      return next(
        new AppError(
          403,
          code,
          `Role '${projectRole ?? globalRole}' lacks '${requiredPermission}' permission.`
        )
      );
    }

    next();
  };
}
