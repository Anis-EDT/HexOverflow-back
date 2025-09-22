import { Router } from 'express';
import {
  getAllCharacters,
  getCharacterForDM,
  getInitiativeTracker,
  addToInitiative,
  nextTurn,
  clearInitiative
} from '../controllers/dmController';
import { authenticateToken } from '../middleware/auth';

const router = Router();

// All DM routes require authentication and DM role
router.use(authenticateToken);

// Characters management
router.get('/characters', getAllCharacters);
router.get('/characters/:id', getCharacterForDM);

// Initiative tracker
router.get('/initiative', getInitiativeTracker);
router.post('/initiative/add', addToInitiative);
router.post('/initiative/next-turn', nextTurn);
router.delete('/initiative/clear', clearInitiative);

export default router;