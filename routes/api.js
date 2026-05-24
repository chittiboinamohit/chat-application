// routes/api.js
const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Message = require('../models/Message');
const Room = require('../models/Room');

/**
 * GET /api/users
 * Fetches all registered users, excluding password fields.
 */
router.get('/users', async (req, res) => {
  try {
    const users = await User.find({}, '-password').sort({ name: 1 });
    res.json(users);
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ error: 'Server error while fetching users' });
  }
});

/**
 * GET /api/rooms
 * Fetches all active chat rooms.
 */
router.get('/rooms', async (req, res) => {
  try {
    const rooms = await Room.find({}).sort({ name: 1 });
    res.json(rooms);
  } catch (error) {
    console.error('Error fetching rooms:', error);
    res.status(500).json({ error: 'Server error while fetching rooms' });
  }
});

/**
 * GET /api/messages/:roomId
 * Fetches all messages in a specific room (either a group room or a DM room)
 * sorted by timestamp (oldest first).
 */
router.get('/messages/:roomId', async (req, res) => {
  try {
    const { roomId } = req.params;
    const messages = await Message.find({ room: roomId }).sort({ timestamp: 1 });
    res.json(messages);
  } catch (error) {
    console.error(`Error fetching messages for room ${req.params.roomId}:`, error);
    res.status(500).json({ error: 'Server error while fetching messages' });
  }
});

/**
 * GET /api/unread/:username
 * Fetches the count of unread messages for a given user, grouped by DM sender.
 */
router.get('/unread/:username', async (req, res) => {
  try {
    const { username } = req.params;
    const lowercaseUser = username.toLowerCase();
    
    // Count unread DM messages where receiver is current user
    const unreadMessages = await Message.aggregate([
      {
        $match: {
          receiver: lowercaseUser,
          status: 'sent'
        }
      },
      {
        $group: {
          _id: '$from',
          count: { $sum: 1 }
        }
      }
    ]);
    
    // Format response as an object { sender1: count, sender2: count }
    const unreadCounts = {};
    unreadMessages.forEach(item => {
      // Find the corresponding DM room ID: dm_user1_user2
      const roomKey = 'dm_' + [lowercaseUser, item._id].sort().join('_');
      unreadCounts[roomKey] = item.count;
    });
    
    res.json(unreadCounts);
  } catch (error) {
    console.error(`Error fetching unread counts for ${req.params.username}:`, error);
    res.status(500).json({ error: 'Server error while fetching unread counts' });
  }
});

module.exports = router;
