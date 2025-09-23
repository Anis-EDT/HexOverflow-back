import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { createServer } from 'http';
import dotenv from 'dotenv';

import routes from './routes';
import { errorHandler } from './middleware/errorHandler';
import { setupWebSocket } from './websocket';

// Load environment variables
dotenv.config();

const app = express();
const server = createServer(app);
const PORT = process.env.PORT || 3001;

// Middleware
app.use(helmet());

const allowedOrigins = [
  'http://localhost:5173',          // Local development
  'http://localhost:3000',          // Alternative local port
  'https://hexoverflow.vercel.app', // 🆕 ADD THIS LINE
  'https://hexoverflow-di2yyegqk-anis-projects-0ba13408.vercel.app/',
];

app.use(cors({
  origin: allowedOrigins,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));



// Routes
app.use('/api', routes);

// Error handling
app.use(errorHandler);

// 404 handler - FIX: Change from '*' to catch-all
app.all('*', (req, res) => {
  res.status(404).json({
    message: 'Route not found',
    code: 'ROUTE_NOT_FOUND'
  });
});

// Setup WebSocket
const io = setupWebSocket(server);

// Make io available globally for controllers
app.set('io', io);

// Start server
server.listen(PORT, () => {
  console.log(`🚀 D&D Homebrew Backend running on port ${PORT}`);
  console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🔗 Supabase URL: ${process.env.SUPABASE_URL}`);
  console.log(`🎯 Frontend URL: ${process.env.FRONTEND_URL || 'http://localhost:5173'}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

export default app;