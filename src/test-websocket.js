const io = require('socket.io-client');
const socket = io('http://localhost:3001', {
  auth: { token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiIzNGU1Yjg5OS1lNDY3LTQ5ZTYtOGIxZi1mNzAxNzZlZWNkYTYiLCJyb2xlIjoicGxheWVyIiwiaWF0IjoxNzU3NDQ3NzAxLCJleHAiOjE3NTgwNTI1MDF9.RhpAMEEvlQ5mX5B-mBMotb-JH2XeFrxSoA-Gy_0BgFA' }
});

socket.on('connect', () => {
  console.log('✅ WebSocket connected successfully!');
  console.log('Socket ID:', socket.id);
  
  // Test sending an event
  socket.emit('character_update', { test: 'data' });
  
  // Disconnect after 2 seconds
  setTimeout(() => {
    console.log('Disconnecting...');
    socket.disconnect();
    process.exit(0);
  }, 2000);
});

socket.on('connect_error', (error) => {
  console.log('❌ Connection error:', error.message);
  process.exit(1);
});

socket.on('disconnect', () => {
  console.log('Disconnected from WebSocket');
});