import { Request, Response, NextFunction, CookieOptions } from 'express';
import { env } from '../../config/env';
import { sendSuccess } from '../../utils/errors';
import * as authService from './auth.service';

const REFRESH_COOKIE_NAME = 'refreshToken';

function getRefreshCookieOptions(req: Request): CookieOptions {
  return {
    httpOnly: true,
    secure: req.secure || env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/api/v1/auth',
    maxAge: env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
  };
}

export async function register(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await authService.registerUser(req.body);
    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions(req));
    return sendSuccess(
      res,
      {
        accessToken: result.accessToken,
        user: result.user,
      },
      201
    );
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await authService.loginUser(req.body);
    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions(req));
    return sendSuccess(res, {
      accessToken: result.accessToken,
      user: result.user,
    });
  } catch (err) {
    next(err);
  }
}

export async function refresh(req: Request, res: Response, next: NextFunction) {
  try {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    const result = await authService.rotateRefreshToken(rawToken);
    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions(req));
    return sendSuccess(res, {
      accessToken: result.accessToken,
      user: result.user,
    });
  } catch (err) {
    res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/v1/auth' });
    next(err);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction) {
  try {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    await authService.logoutSession(rawToken);
    res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/v1/auth' });
    return sendSuccess(res, { message: 'Logged out successfully.' });
  } catch (err) {
    next(err);
  }
}

export async function me(req: Request, res: Response, next: NextFunction) {
  try {
    const user = await authService.getCurrentUser(req.authContext!.userId);
    return sendSuccess(res, { user });
  } catch (err) {
    next(err);
  }
}
