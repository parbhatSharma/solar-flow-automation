import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import { requireSuperadmin } from '../middleware/requireSuperadmin.js';
import {
  listRooftopDesigns,
  getRooftopDesign,
  createRooftopDesign,
  updateRooftopDesign,
  deleteRooftopDesign
} from '../controllers/rooftopController.js';

const router = Router();
router.use(authenticate, requireSuperadmin);

router.get('/', listRooftopDesigns);
router.get('/:id', getRooftopDesign);
router.post('/', createRooftopDesign);
router.put('/:id', updateRooftopDesign);
router.delete('/:id', deleteRooftopDesign);

export default router;
