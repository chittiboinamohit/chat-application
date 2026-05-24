// sockets/chat.js
const User = require('../models/User');
const Message = require('../models/Message');
const Room = require('../models/Room');

// Keep track of active online usernames
const onlineUsers = new Set();

/**
 * Generates a unique message ID (UUID alternative)
 */
function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/**
 * Returns formatted time (e.g., "10:42 AM")
 */
function nowTime() {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

/**
 * Compiles real-time presence data for all registered users
 */
async function getPresence() {
  try {
    const users = await User.find({});
    const presence = {};
    
    users.forEach(u => {
      presence[u.username] = {
        name: u.name,
        // If they are in the online set, use their DB status (online/away/busy), otherwise offline
        status: onlineUsers.has(u.username) ? (u.status || 'online') : 'offline',
        lastSeen: u.lastSeen,
        joined: u.joined ? new Date(u.joined).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : 'Dec 2025',
        bio: u.bio || 'SecureChat member',
        msgs: u.msgsCount || 0,
        key: u.key
      };
    });
    
    return presence;
  } catch (error) {
    console.error('Error compiled presence:', error);
    return {};
  }
}

/**
 * Initialize Socket.io chat events
 * @param {object} io - Socket.io Server instance
 */
module.exports = function(io) {
  io.on('connection', (socket) => {
    let currentUser = null;

    /**
     * Handle User Login
     */
    socket.on('login', async ({ user, pass }) => {
      const normalized = String(user || '').trim().toLowerCase();
      if (!normalized) {
        socket.emit('login-failed', 'Username cannot be blank');
        return;
      }

      try {
        const dbUser = await User.findOne({ username: normalized });
        if (!dbUser || dbUser.password !== pass) {
          socket.emit('login-failed', 'Invalid username or password');
          return;
        }

        currentUser = normalized;
        onlineUsers.add(currentUser);
        
        // Update user state to 'online' in MongoDB
        dbUser.status = 'online';
        await dbUser.save();

        // Join individual user room to enable cross-channel DM notifications
        socket.join(`user_${currentUser}`);

        // Notify client of successful authentication
        socket.emit('login-success', { user: currentUser });

        // Join default room
        socket.join('general');

        // 1. Sync active users presence
        const presenceData = await getPresence();
        io.emit('presence', presenceData);

        // 2. Fetch and seed all dynamic rooms from DB
        const rooms = await Room.find({});
        socket.emit('rooms-list', { rooms });

        // 3. Pre-seed last message of every room & conversation for instant sidebar sorting
        const lastMessages = await Message.aggregate([
          {
            $match: {
              $or: [
                { from: currentUser },
                { receiver: currentUser },
                { receiver: null }
              ]
            }
          },
          {
            $sort: { timestamp: -1 }
          },
          {
            $group: {
              _id: '$room',
              latestMsg: { $first: '$$ROOT' }
            }
          }
        ]);

        const histories = {};
        lastMessages.forEach(item => {
          histories[item._id] = [item.latestMsg];
        });
        socket.emit('init-chat-history', { histories });

        // 4. Send initial unread DM counts
        const unreads = await Message.aggregate([
          {
            $match: {
              receiver: currentUser,
              status: 'sent'
            }
          },
          {
            $group: {
              _id: '$room',
              count: { $sum: 1 }
            }
          }
        ]);
        const unreadCounts = {};
        unreads.forEach(item => {
          unreadCounts[item._id] = item.count;
        });
        socket.emit('unread-counts', { unreadCounts });

      } catch (error) {
        console.error('Login error:', error);
        socket.emit('login-failed', 'An error occurred during login');
      }
    });

    /**
     * Handle User Registration
     */
    socket.on('register', async ({ user, pass, name, bio }) => {
      const normalized = String(user || '').trim().toLowerCase();
      if (!normalized || !pass || !name) {
        socket.emit('register-failed', 'All fields are required');
        return;
      }

      try {
        const existing = await User.findOne({ username: normalized });
        if (existing) {
          socket.emit('register-failed', 'Username already taken');
          return;
        }

        // Create new user in database (starts as offline, will be online on login)
        const newUser = new User({
          username: normalized,
          password: pass, // In full production, this would be hashed using bcrypt
          name: name,
          bio: bio || 'SecureChat member',
          status: 'online',
          key: Array.from({ length: 44 }, () => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'[Math.floor(Math.random() * 64)]).join('') + '=='
        });

        await newUser.save();
        socket.emit('register-success', { user: normalized });
      } catch (error) {
        console.error('Registration error:', error);
        socket.emit('register-failed', 'An error occurred during registration');
      }
    });

    /**
     * Handle Joining Rooms or Conversations
     */
    socket.on('join-room', async ({ room }) => {
      const roomId = String(room || '').trim();
      if (!roomId) return;

      socket.join(roomId);

      try {
        // Fetch full message history from DB (limit to last 100 for scalability)
        const messages = await Message.find({ room: roomId })
          .sort({ timestamp: 1 })
          .limit(100);

        socket.emit('room-messages', { room: roomId, messages });

        // If it's a DM, mark received messages as read
        if (roomId.startsWith('dm_') && currentUser) {
          const result = await Message.updateMany(
            { room: roomId, receiver: currentUser, status: 'sent' },
            { $set: { status: 'read' } }
          );

          if (result.modifiedCount > 0) {
            // Notify the sender that messages in this room have been read
            const otherUser = roomId.split('_').find(u => u !== currentUser);
            io.to(`user_${otherUser}`).emit('messages-read', { room: roomId, reader: currentUser });
          }
        }
      } catch (error) {
        console.error(`Error joining room ${roomId}:`, error);
      }
    });

    /**
     * Handle Sending Messages (Room & DM)
     */
    socket.on('send-message', async ({ room, text, fileData }) => {
      if (!currentUser) return;
      const roomId = String(room || '').trim();
      if (!roomId) return;

      try {
        const isDM = roomId.startsWith('dm_');
        let receiver = null;
        if (isDM) {
          receiver = roomId.split('_').find(u => u !== currentUser);
        }

        const msgId = genId();
        const msg = new Message({
          id: msgId,
          room: roomId,
          from: currentUser,
          receiver: receiver,
          text: String(text || ''),
          time: nowTime(),
          timestamp: Date.now(),
          type: 'msg',
          status: 'sent',
          reactions: {},
          fileData: fileData || null
        });

        // Save message to MongoDB
        await msg.save();

        // Increment user sent message count
        await User.findOneAndUpdate({ username: currentUser }, { $inc: { msgsCount: 1 } });

        // Route message to active room/DM participants
        if (isDM) {
          // Emit to both users' private notification rooms individually for bulletproof delivery
          io.to(`user_${currentUser}`).emit('new-message', { room: roomId, msg });
          io.to(`user_${receiver}`).emit('new-message', { room: roomId, msg });
        } else {
          // Emit to group channel room
          io.to(roomId).emit('new-message', { room: roomId, msg });
        }
      } catch (error) {
        console.error('Error saving message:', error);
      }
    });

    /**
     * Handle Dynamic Room Creation
     */
    socket.on('create-room', async ({ room }) => {
      if (!currentUser || !room || !room.id) return;

      try {
        const existing = await Room.findOne({ id: room.id });
        if (existing) return;

        // Save Room to DB
        const newRoom = new Room({
          id: room.id,
          name: room.name,
          topic: room.topic || 'General chat channel',
          priv: room.priv || false,
          announce: room.announce || false
        });
        await newRoom.save();

        // Create a system notification message for room creation
        const sysMsg = new Message({
          id: genId(),
          room: room.id,
          from: 'system',
          text: `Room #${room.name} created by ${currentUser} · E2E encryption enabled`,
          time: nowTime(),
          timestamp: Date.now(),
          type: 'sys',
          status: 'read'
        });
        await sysMsg.save();

        // Notify all clients of new channel
        io.emit('room-created', { room: newRoom });
      } catch (error) {
        console.error('Room creation error:', error);
      }
    });

    /**
     * Handle Changing Status
     */
    socket.on('change-status', async ({ status }) => {
      if (!currentUser) return;
      const validStatuses = ['online', 'away', 'busy', 'invisible'];
      if (!validStatuses.includes(status)) return;

      try {
        await User.findOneAndUpdate({ username: currentUser }, { $set: { status } });
        
        // Broadcast presence update
        const presenceData = await getPresence();
        io.emit('presence', presenceData);
      } catch (error) {
        console.error('Error updating status:', error);
      }
    });

    /**
     * Handle Client Disconnect
     */
    socket.on('disconnect', async () => {
      if (currentUser) {
        onlineUsers.delete(currentUser);
        
        try {
          // Set status back to 'offline' and update lastSeen in MongoDB
          await User.findOneAndUpdate(
            { username: currentUser }, 
            { $set: { status: 'offline', lastSeen: new Date() } }
          );

          // Broadcast updated offline status & lastSeen timestamps to everyone
          const presenceData = await getPresence();
          io.emit('presence', presenceData);
        } catch (error) {
          console.error('Error updating status on disconnect:', error);
        }
      }
    });
  });
};
