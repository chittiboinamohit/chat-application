// config/db.js
const mongoose = require('mongoose');

/**
 * Establishes a connection to MongoDB.
 * Uses the MONGODB_URI environment variable, falling back to a local instance if not provided.
 */
const connectDB = async () => {
  try {
    const connUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/securechat';
    
    console.log('Connecting to MongoDB...');
    const conn = await mongoose.connect(connUri, {
      // Modern mongoose settings are defaulted, but we can configure if needed
    });

    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`MongoDB Connection Error: ${error.message}`);
    process.exit(1); // Exit process with failure
  }
};

module.exports = connectDB;
