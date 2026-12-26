import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import { createQuotationRecord, listQuotations, updateQuotationRecord, updateQuotationStatus } from '../controllers/quotationController.js';

const router = Router();
router.use(authenticate);
router.get('/', listQuotations);
router.post('/', createQuotationRecord);
router.patch('/:quotationId', updateQuotationRecord);
router.patch('/:quotationId/status', updateQuotationStatus);

export default router;
