import { Router } from 'express';
import {
  getSpells,
  createSpell,
  updateSpell,
  deleteSpell,
  castSpell
} from '../controllers/spellController';
import { authenticateToken } from '../middleware/auth';

const router = Router();

// All spell routes require authentication
router.use(authenticateToken);

router.get('/character/:characterId', getSpells);
router.post('/character/:characterId', createSpell);
router.put('/:id', updateSpell);
router.delete('/:id', deleteSpell);
router.post('/character/:characterId/cast', castSpell);

export default router;