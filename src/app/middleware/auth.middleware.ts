import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken } from '../../modules/auth/auth.service';
import { AppError } from '../../shared/errors/AppError';
import { AuthRole, TokenPayload } from '../../modules/auth/auth.types';

// Extend Express Request to carry user
declare global {
  namespace Express {
    interface Request {
      user?: TokenPayload;
    }
  }
}

// ── Protect: requires valid access token ──────────────────────
export function protect(req: Request, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      throw new AppError('No token provided', 401);
    }

    const token = authHeader.split(' ')[1];
    const payload = verifyAccessToken(token);
    req.user = payload;
    next();
  } catch (err) {
    next(err);
  }
}

// ── Authorize: restrict to specific roles ─────────────────────
export function authorize(...roles: AuthRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) return next(new AppError('Unauthorized', 401));
    if (!roles.includes(req.user.role)) {
      return next(new AppError('You do not have permission to perform this action', 403));
    }
    next();
  };
}

// ── Tenant guard: ensure user belongs to the tenant ───────────
export function sameTenant(req: Request, res: Response, next: NextFunction) {
  const { tenantId } = req.params;
  const user = req.user;

  if (!user) return next(new AppError('Unauthorized', 401));

  // Super admin can access any tenant
  if (user.role === 'super_admin') return next();

  if (user.tenantId !== tenantId) {
    return next(new AppError('Access denied to this tenant', 403));
  }

  next();
}
