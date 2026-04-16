import { Router, type Router as RouterType } from 'express';

export const router: RouterType = Router();

router.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'chess-coach-backend' });
});
