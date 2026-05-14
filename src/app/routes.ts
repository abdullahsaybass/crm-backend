import { Router } from 'express';
import authRouter from '../modules/auth/auth.routes';

const router = Router();

router.get('/health', (_, res) => {
  res.json({ success: true, message: 'API Healthy' });
});

// ── Feature routers ───────────────────────────────────────────
router.use('/auth', authRouter);

export default router;