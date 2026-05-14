import rateLimit from 'express-rate-limit';

// maxRequests: max calls allowed
// windowMinutes: time window in minutes
export function rateLimiter(maxRequests: number, windowMinutes: number) {
  return rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    max: maxRequests,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message: `Too many requests. Please try again after ${windowMinutes} minutes.`,
    },
  });
}
