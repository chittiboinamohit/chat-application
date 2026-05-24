// models/Room.js
const mongoose = require('mongoose');

const RoomSchema = new mongoose.Schema({
  id: {
    type: String,
    required: [true, 'Room ID is required'],
    unique: true,
    index: true
  },
  name: {
    type: String,
    required: [true, 'Room name is required']
  },
  topic: {
    type: String,
    default: 'General discussion'
  },
  priv: {
    type: Boolean,
    default: false
  },
  announce: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Room', RoomSchema);
