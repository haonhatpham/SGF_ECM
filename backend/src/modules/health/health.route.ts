import { Router } from 'express';
import prisma from '../../config/database';

export const healthRouter = Router();

// Liveness — xác nhận process còn chạy. Probe gọi thẳng, không qua /api/v1.
healthRouter.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Readiness — app + DB sẵn sàng nhận traffic chưa.
healthRouter.get('/ready', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ready' });
  } catch {
    res.status(503).json({ status: 'not_ready' });
  }
});
