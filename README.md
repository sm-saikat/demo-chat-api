# Chat Server

A realtime chat server built with Node.js, Express, Socket.io, and MongoDB.

## Features

- User authentication with JWT
- Real-time messaging with WebSocket
- File, image, and audio upload support
- Typing indicators
- Online/offline status
- Chat request system
- Message read receipts

## Setup

1. Install dependencies:
```bash
npm install
```

2. Create a `.env` file in the root directory:
```
PORT=3000
MONGODB_URI=mongodb://localhost:27017/chat_app
JWT_SECRET=your_jwt_secret_key_here
NODE_ENV=development
```

3. Start MongoDB server

4. Run the server:
```bash
npm start
```

For development with auto-restart:
```bash
npm run dev
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `GET /api/auth/me` - Get current user

### Users
- `GET /api/users` - Get all users (with search)
- `GET /api/users/:userId` - Get specific user

### Chats
- `GET /api/chats` - Get user's chats
- `POST /api/chats/request` - Send chat request
- `PUT /api/chats/:chatId/status` - Accept/reject chat request
- `GET /api/chats/:chatId/messages` - Get chat messages

### Upload
- `POST /api/upload` - Upload files/images/audio
- `GET /api/upload/uploads/:filename` - Serve uploaded files

## WebSocket Events

### Client to Server
- `join_chat` - Join a chat room
- `leave_chat` - Leave a chat room
- `typing` - Start typing indicator
- `stop_typing` - Stop typing indicator
- `send_message` - Send a message
- `read_message` - Mark message as read

### Server to Client
- `new_message` - New message received
- `user_typing` - User is typing
- `user_stop_typing` - User stopped typing
- `user_online` - User came online
- `user_offline` - User went offline
- `message_read` - Message was read

## Database Models

- **User**: User accounts with authentication
- **Chat**: Chat conversations between users
- **Message**: Individual messages in chats 