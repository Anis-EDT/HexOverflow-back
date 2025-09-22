import { Router } from 'express';
import authRoutes from './auth';
import characterRoutes from './characters';
import spellRoutes from './spells';
import inventoryRoutes from './inventory';
import dmRoutes from './dm';

const router = Router();

router.use('/auth', authRoutes);
router.use('/characters', characterRoutes);
router.use('/spells', spellRoutes);
router.use('/inventory', inventoryRoutes);
router.use('/dm', dmRoutes);

// Health check endpoint
router.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    service: 'dnd-backend'
  });
});

export default router;