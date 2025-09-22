import { Server as SocketIOServer } from 'socket.io';
import { Server as HTTPServer } from 'http';
import { verifyToken } from '../utils/auth';

export const setupWebSocket = (server: HTTPServer) => {
  const io = new SocketIOServer(server, {
    cors: {
      origin: process.env.FRONTEND_URL || "http://localhost:5173",
      methods: ["GET", "POST"]
    }
  });

  // Authentication middleware for WebSocket
  io.use((socket, next) => {
    const token = socket.handshake.auth.token;
    
    if (!token) {
      return next(new Error('Authentication error'));
    }

    try {
      const { userId, role } = verifyToken(token);
      (socket as any).userId = userId;
      (socket as any).userRole = role;
      next();
    } catch (error) {
      next(new Error('Authentication error'));
    }
  });

  io.on('connection', (socket) => {
    const userId = (socket as any).userId;
    const userRole = (socket as any).userRole;
    
    console.log(`User ${userId} connected via WebSocket`);

    // Join user to their personal room
    socket.join(`user_${userId}`);

    // Join DMs to DM room for global updates
    if (userRole === 'dm' || userRole === 'admin') {
      socket.join('dm_room');
    }

    // Handle character resource updates
    socket.on('character_update', (data) => {
      // Broadcast to DMs and the character owner
      socket.to('dm_room').emit('character_updated', data);
      socket.to(`user_${data.character?.user_id}`).emit('character_updated', data);
    });

    // Handle initiative tracker updates
    socket.on('initiative_update', (data) => {
      // Broadcast to all connected users
      io.emit('initiative_updated', data);
    });

    // Handle spell casting
    socket.on('spell_cast', (data) => {
      // Broadcast to DMs
      socket.to('dm_room').emit('spell_cast', data);
    });

    socket.on('disconnect', () => {
      console.log(`User ${userId} disconnected`);
    });
  });

  return io;
};