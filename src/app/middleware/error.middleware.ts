import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../../shared/errors/AppError';

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  next: NextFunction           // required 4th param for Express error middleware
) {
  // ── Zod validation error ──────────────────────────────────
  if (err instanceof ZodError) {
    return res.status(422).json({
      success: false,
      message: 'Validation failed',
      errors: err.issues.map((e) => ({   // ← .issues (Zod v4); NOT .errors
        field:   e.path.join('.'),
        message: e.message,
      })),
    });
  }

  // ── Known app error ───────────────────────────────────────
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
    });
  }

  const e = err as any;

  // ── Prisma unique constraint ──────────────────────────────
  if (e?.code === 'P2002') {
    return res.status(409).json({
      success: false,
      message: `${e.meta?.target?.[0] ?? 'Field'} already exists`,
    });
  }

  // ── Prisma record not found ───────────────────────────────
  if (e?.code === 'P2025') {
    return res.status(404).json({
      success: false,
      message: 'Record not found',
    });
  }

  // ── JWT errors ────────────────────────────────────────────
  if (e?.name === 'JsonWebTokenError') {
    return res.status(401).json({ success: false, message: 'Invalid token' });
  }
  if (e?.name === 'TokenExpiredError') {
    return res.status(401).json({ success: false, message: 'Token expired' });
  }

  // ── Unknown server error ──────────────────────────────────
  console.error('UNHANDLED ERROR:', err);
  return res.status(500).json({
    success: false,
    message: process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : (e?.message ?? 'Unknown error'),
  });
}