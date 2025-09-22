import { Router } from 'express';
import {
  getCharacters,
  getCharacter,
  createCharacter,
  updateCharacter,
  updateCharacterResources,
  deleteCharacter,
  longRest
} from '../controllers/characterController';
import { authenticateToken } from '../middleware/auth';

const router = Router();

// All character routes require authentication
router.use(authenticateToken);

router.get('/', getCharacters);
router.post('/', createCharacter);
router.get('/:id', getCharacter);
router.put('/:id', updateCharacter);
router.patch('/:id/resources', updateCharacterResources);
router.delete('/:id', deleteCharacter);
router.post('/:id/long-rest', longRest);

export default router;