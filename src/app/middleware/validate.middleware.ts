import { Request, Response, NextFunction } from 'express';
import { ZodSchema } from 'zod';

// Usage: router.post('/login', validate(loginSchema), controller)
export function validate(schema: ZodSchema) {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return next(result.error); // ZodError → caught by errorHandler
    }
    req.body = result.data; // replace body with parsed + typed data
    next();
  };
}
