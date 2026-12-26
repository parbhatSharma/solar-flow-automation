import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import { createCustomer, deleteCustomer, listCustomers, updateCustomer } from '../controllers/customerController.js';

const router = Router();
router.use(authenticate);
router.get('/', listCustomers);
router.post('/', createCustomer);
router.patch('/:customerId', updateCustomer);
router.delete('/:customerId', deleteCustomer);

export default router;
