import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import { loadProductAccess } from '../middleware/productAccess.js';
import { bulkImportProducts, createProduct, deleteProduct, getProduct, listProducts, updateProduct } from '../controllers/productController.js';

const router = Router();
router.use(authenticate, loadProductAccess);
router.get('/', listProducts);
router.get('/:productId', getProduct);
router.post('/', createProduct);
router.post('/bulk-import', bulkImportProducts);
router.patch('/:productId', updateProduct);
router.delete('/:productId', deleteProduct);

export default router;
