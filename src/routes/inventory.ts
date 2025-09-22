import { Router } from 'express';
import {
  getInventory,
  createInventoryItem,
  updateInventoryItem,
  deleteInventoryItem,
  usePotion
} from '../controllers/inventoryController';
import { authenticateToken } from '../middleware/auth';

const router = Router();

// All inventory routes require authentication
router.use(authenticateToken);

router.get('/character/:characterId', getInventory);
router.post('/character/:characterId', createInventoryItem);
router.put('/:id', updateInventoryItem);
router.delete('/:id', deleteInventoryItem);
router.post('/character/:characterId/use-potion', usePotion);

export default router;