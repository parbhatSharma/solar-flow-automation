import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';
const router = Router();
router.use(authenticate);
router.get('/', (_req, res) => res.json({ data: [], message: 'This resource is ready for implementation.' }));
export default router;
