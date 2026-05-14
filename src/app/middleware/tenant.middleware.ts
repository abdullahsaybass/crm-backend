import { Request, Response, NextFunction } from 'express';
import { prisma } from '../../core/database/prisma/Prisma.client'; // ← shared singleton, has Tenant model
import { AppError } from '../../shared/errors/AppError';

// Attaches tenant to req — use on any route that needs tenant context
export async function resolveTenant(req: Request, res: Response, next: NextFunction) {
  try {
    const tenantId = typeof req.params.tenantId === 'string' ? req.params.tenantId : req.user?.tenantId;
    if (!tenantId) return next(new AppError('Tenant not identified', 400));

    const tenant = await prisma.tenant.findUnique({
      where:  { id: tenantId },
      select: { id: true, isActive: true, name: true, slug: true },
    });

    if (!tenant) return next(new AppError('Company not found', 404));
    if (!tenant.isActive) return next(new AppError('This company account is inactive', 403));

    (req as any).tenant = tenant;
    next();
  } catch (err) {
    next(err);
  }
}