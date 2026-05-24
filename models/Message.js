// models/Message.js
const mongoose = require('mongoose');

const MessageSchema = new mongoose.Schema({
  id: {
    type: String,
    required: [true, 'Message ID is required'],
    unique: true,
    index: true
  },
  room: {
    type: String,
    required: [true, 'Room identifier is required'],
    index: true
  },
  from: {
    type: String,
    required: [true, 'Sender username is required'],
    index: true
  },
  receiver: {
    type: String,
    default: null,
    index: true
  },
  text: {
    type: String,
    default: ''
  },
  timestamp: {
    type: Number,
    default: () => Date.now(),
    index: true
  },
  time: {
    type: String,
    required: [true, 'Time string is required']
  },
  type: {
    type: String,
    enum: ['msg', 'sys'],
    default: 'msg'
  },
  status: {
    type: String,
    enum: ['sent', 'read'],
    default: 'sent'
  },
  reactions: {
    type: Map,
    of: [String], // Array of usernames who reacted with this emoji
    default: {}
  },
  replyTo: {
    type: String,
    default: null
  },
  fileData: {
    name: { type: String },
    size: { type: String },
    icon: { type: String },
    url: { type: String }
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Message', MessageSchema);
