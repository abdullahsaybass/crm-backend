import { Router } from 'express';
import * as AuthController from './auth.controller';
import { protect } from '../../app/middleware/auth.middleware';
import { rateLimiter } from '../../app/middleware/rateLimit.middleware'; // ← fixed (was auth.middleware)

const router = Router();

// Public routes — rate limited to prevent brute force
router.post('/register',        rateLimiter(10, 15), AuthController.register);
router.post('/login',           rateLimiter(10, 15), AuthController.login);
router.post('/refresh',         rateLimiter(20, 15), AuthController.refresh);
router.post('/forgot-password', rateLimiter(5,  60), AuthController.forgotPassword);
router.post('/reset-password',  rateLimiter(5,  60), AuthController.resetPassword);
router.post('/google',          rateLimiter(20, 15), AuthController.googleAuth);

// Protected routes — require valid access token
router.post('/logout', protect, AuthController.logout);
router.get('/me',      protect, AuthController.me);

export default router;