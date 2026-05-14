import { Request, Response, NextFunction } from 'express';
import * as AuthService from './auth.service';
import {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  refreshTokenSchema,
} from './auth.validation';
import { AppError } from '../../shared/errors/AppError';

// ── POST /auth/register ───────────────────────────────────────
export async function register(req: Request, res: Response, next: NextFunction) {
  try {
    const dto = registerSchema.parse(req.body);
    const result = await AuthService.register(dto);
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

// ── POST /auth/login ──────────────────────────────────────────
export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const dto = loginSchema.parse(req.body);
    const result = await AuthService.login(dto);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

// ── POST /auth/refresh ────────────────────────────────────────
export async function refresh(req: Request, res: Response, next: NextFunction) {
  try {
    const dto = refreshTokenSchema.parse(req.body);
    const tokens = await AuthService.refreshToken(dto);
    res.status(200).json({ success: true, data: tokens });
  } catch (err) {
    next(err);
  }
}

// ── POST /auth/forgot-password ────────────────────────────────
export async function forgotPassword(req: Request, res: Response, next: NextFunction) {
  try {
    const dto = forgotPasswordSchema.parse(req.body);
    await AuthService.forgotPassword(dto);
    // Always return success to not leak email existence
    res.status(200).json({
      success: true,
      message: 'If that email exists, a reset link has been sent.',
    });
  } catch (err) {
    next(err);
  }
}

// ── POST /auth/reset-password ─────────────────────────────────
export async function resetPassword(req: Request, res: Response, next: NextFunction) {
  try {
    const dto = resetPasswordSchema.parse(req.body);
    await AuthService.resetPassword(dto);
    res.status(200).json({ success: true, message: 'Password reset successfully.' });
  } catch (err) {
    next(err);
  }
}

// ── POST /auth/google ─────────────────────────────────────────
// Frontend sends the Google ID token after user signs in with Google
export async function googleAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const { idToken } = req.body;
    if (!idToken) throw new AppError('Google ID token is required', 400);
    const result = await AuthService.googleAuth(idToken);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

// ── POST /auth/logout ─────────────────────────────────────────
export async function logout(req: Request, res: Response, next: NextFunction) {
  try {
    // req.user is set by auth middleware
    const userId = (req as any).user?.sub;
    if (!userId) throw new AppError('Unauthorized', 401);
    await AuthService.logout(userId);
    res.status(200).json({ success: true, message: 'Logged out successfully.' });
  } catch (err) {
    next(err);
  }
}

// ── GET /auth/me ──────────────────────────────────────────────
export async function me(req: Request, res: Response, next: NextFunction) {
  try {
    const user = (req as any).user;
    if (!user) throw new AppError('Unauthorized', 401);
    res.status(200).json({ success: true, data: { user } });
  } catch (err) {
    next(err);
  }
}
