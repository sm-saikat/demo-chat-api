require('dotenv').config();

module.exports = {
  PORT: process.env.PORT || 3000,
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb+srv://smsaikat99:19sm99%3B%3B@dev.rv5wpgt.mongodb.net/chat_app',
  JWT_SECRET: process.env.JWT_SECRET || 'your_jwt_secret_key_here',
  NODE_ENV: process.env.NODE_ENV || 'development'
}; 