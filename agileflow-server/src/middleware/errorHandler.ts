import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { AppError, sendError } from '../utils/errors';

export function notFoundHandler(req: Request, res: Response) {
  return sendError(res, 404, 'ROUTE_NOT_FOUND', `Route ${req.method} ${req.originalUrl} not found.`);
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return sendError(res, err.statusCode, err.code, err.message, err.details);
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => ({
      path: e.path,
      message: e.message,
    }));
    return sendError(res, 400, 'VALIDATION_ERROR', 'Database validation failed.', details);
  }

  if (err instanceof mongoose.Error.CastError) {
    return sendError(res, 400, 'INVALID_ID', `Invalid identifier for field '${err.path}'.`);
  }

  if (err instanceof mongoose.Error.VersionError) {
    return sendError(
      res,
      409,
      'OPTIMISTIC_LOCK_CONFLICT',
      'Task was updated by another user. Please refresh and try again.'
    );
  }

  // Handle MongoDB duplicate key errors (code 11000)
  if (typeof err === 'object' && err !== null && 'code' in err && (err as { code: number }).code === 11000) {
    const mongoErr = err as { keyPattern?: Record<string, unknown>; message?: string };
    if (mongoErr.message?.includes('unique_active_sprint_per_project')) {
      return sendError(
        res,
        409,
        'ACTIVE_SPRINT_ALREADY_EXISTS',
        'Another sprint is already active for this project.'
      );
    }
    const key = mongoErr.keyPattern ? Object.keys(mongoErr.keyPattern).join(', ') : 'resource';
    return sendError(res, 409, 'DUPLICATE_KEY', `A record with that ${key} already exists.`);
  }

  console.error('Unhandled error:', err);
  return sendError(res, 500, 'INTERNAL_SERVER_ERROR', 'An unexpected server error occurred.');
}
