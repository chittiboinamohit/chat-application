// server.js
require('dotenv').config(); // Load environment variables from .env
const path = require('path');
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const connectDB = require('./config/db');
const User = require('./models/User');
const Room = require('./models/Room');
const Message = require('./models/Message');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Parse JSON request bodies
app.use(express.json());

// Serves static frontend assets (index.html, styling, client-side JS)
app.use(express.static(path.join(__dirname)));

// Mount REST API endpoints
app.use('/api', require('./routes/api'));

// Bind Socket.io events using the modularized handler
require('./sockets/chat')(io);

/**
 * Seeds default chat rooms and a default admin/user (Mohit) in MongoDB if they don't already exist.
 * This guarantees the app is functional immediately upon start.
 */
async function seedDatabase() {
  try {
    // 1. Seed Dynamic Rooms
    const roomCount = await Room.countDocuments();
    if (roomCount === 0) {
      console.log('Seeding default rooms...');
      const defaultRooms = [
        { id: 'general', name: 'general', topic: 'General discussion · Welcome!', priv: false, announce: false },
        { id: 'tech-talk', name: 'tech-talk', topic: 'Dev, engineering & architecture', priv: false, announce: false },
        { id: 'design', name: 'design', topic: 'UI/UX, design systems & creativity', priv: false, announce: false },
        { id: 'security', name: 'security', topic: '🔐 Cryptography, InfoSec & best practices', priv: true, announce: false },
        { id: 'random', name: 'random', topic: 'Off-topic, memes & fun', priv: false, announce: false },
        { id: 'announcements', name: 'announcements', topic: '📢 Official team announcements', priv: false, announce: true },
      ];
      await Room.insertMany(defaultRooms);
      console.log('Default rooms seeded successfully.');

      // Insert an initial system message for general room
      const generalRoomCreatedMsg = new Message({
        id: 'init-general-msg',
        room: 'general',
        from: 'system',
        text: 'Room #general created · E2E encryption enabled',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        timestamp: Date.now(),
        type: 'sys',
        status: 'read'
      });
      await generalRoomCreatedMsg.save();
    }

    // 2. Seed Default User (mohit)
    const mohitExists = await User.findOne({ username: 'mohit' });
    if (!mohitExists) {
      console.log("Seeding default user 'mohit'...");
      const mohitUser = new User({
        username: 'mohit',
        password: 'pass123', // In full production, this would be hashed
        name: 'Mohit Kumar',
        status: 'offline',
        bio: 'IoT Engineer & Full Stack Developer',
        key: Array.from({ length: 44 }, () => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'[Math.floor(Math.random() * 64)]).join('') + '=='
      });
      await mohitUser.save();
      console.log("Default user 'mohit' seeded successfully.");
    }

  } catch (error) {
    console.error('Database seeding error:', error);
  }
}

// Connect to MongoDB Atlas/Local and start server
const PORT = process.env.PORT || 5000;
connectDB().then(async () => {
  // Seed the DB with default rooms/users
  await seedDatabase();
  
  server.listen(PORT, () => {
    console.log(`SecureChat socket server running at http://localhost:${PORT}`);
  });
}).catch(err => {
  console.error('Failed to connect to the database. Server not started.', err);
});