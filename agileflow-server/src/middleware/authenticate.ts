import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { GlobalRole } from '../config/permissions';
import { User } from '../models/User';
import { AppError } from '../utils/errors';

interface JwtPayload {
  sub: string;
  email: string;
  role: GlobalRole;
}

export async function authenticateJWT(req: Request, _res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Missing or invalid authorization header.');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Access token is required.');
    }

    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as JwtPayload;
    const user = await User.findById(decoded.sub).select('_id email role isActive').lean();
    if (!user) {
      throw new AppError(401, 'UNAUTHENTICATED', 'User associated with token no longer exists.');
    }
    if (!user.isActive) {
      throw new AppError(403, 'ACCOUNT_DEACTIVATED', 'Your account has been deactivated.');
    }

    req.user = {
      id: user._id.toString(),
      email: user.email,
      role: user.role,
    };

    req.authContext = {
      userId: user._id.toString(),
      email: user.email,
      globalRole: user.role,
      projectRole: null,
    };

    next();
  } catch (err) {
    if (err instanceof AppError) {
      return next(err);
    }
    return next(new AppError(401, 'UNAUTHENTICATED', 'Invalid or expired access token.'));
  }
}
