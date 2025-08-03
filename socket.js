const jwt = require('jsonwebtoken');
const User = require('./models/User');
const Message = require('./models/Message');
const Chat = require('./models/Chat');
const config = require('./config');

class SocketManager {
  constructor(io) {
    this.io = io;
    this.typingUsers = new Map(); // Map to track typing users
    this.setupMiddleware();
    this.setupEventHandlers();
  }

  setupMiddleware() {
    this.io.use(async (socket, next) => {
      try {
        const token = socket.handshake.auth.token;
        if (!token) {
          return next(new Error('Authentication error'));
        }

        const decoded = jwt.verify(token, config.JWT_SECRET);
        const user = await User.findById(decoded.userId);
        
        if (!user) {
          return next(new Error('User not found'));
        }

        socket.userId = user._id.toString();
        socket.user = user;
        next();
      } catch (error) {
        next(new Error('Authentication error'));
      }
    });
  }

  setupEventHandlers() {
    this.io.on('connection', (socket) => {
      console.log(`User connected: ${socket.user.name} (${socket.userId})`);
      
      this.handleConnection(socket);
      this.handleDisconnection(socket);
      this.handleJoinChat(socket);
      this.handleLeaveChat(socket);
      this.handleTyping(socket);
      this.handleStopTyping(socket);
      this.handleSendMessage(socket);
      this.handleReadMessage(socket);
    });
  }

  async handleConnection(socket) {
    try {
      // Update user's online status
      await User.findByIdAndUpdate(socket.userId, {
        isOnline: true,
        socketId: socket.id,
        lastSeen: new Date()
      });

      // Notify other users about online status
      socket.broadcast.emit('user_online', {
        userId: socket.userId,
        isOnline: true,
        lastSeen: new Date()
      });
    } catch (error) {
      console.error('Error handling connection:', error);
    }
  }

  async handleDisconnection(socket) {
    try {
      // Update user's offline status
      await User.findByIdAndUpdate(socket.userId, {
        isOnline: false,
        socketId: null,
        lastSeen: new Date()
      });

      // Notify other users about offline status
      socket.broadcast.emit('user_offline', {
        userId: socket.userId,
        isOnline: false,
        lastSeen: new Date()
      });

      // Remove from typing users
      this.typingUsers.delete(socket.userId);
    } catch (error) {
      console.error('Error handling disconnection:', error);
    }
  }

  handleJoinChat(socket) {
    socket.on('join_chat', (chatId) => {
      socket.join(`chat_${chatId}`);
      console.log(`User ${socket.user.name} joined chat ${chatId}`);
    });
  }

  handleLeaveChat(socket) {
    socket.on('leave_chat', (chatId) => {
      socket.leave(`chat_${chatId}`);
      console.log(`User ${socket.user.name} left chat ${chatId}`);
    });
  }

  handleTyping(socket) {
    socket.on('typing', ({ chatId }) => {
      this.typingUsers.set(socket.userId, { chatId, timestamp: Date.now() });
      
      socket.to(`chat_${chatId}`).emit('user_typing', {
        userId: socket.userId,
        userName: socket.user.name,
        chatId
      });
    });
  }

  handleStopTyping(socket) {
    socket.on('stop_typing', ({ chatId }) => {
      this.typingUsers.delete(socket.userId);
      
      socket.to(`chat_${chatId}`).emit('user_stop_typing', {
        userId: socket.userId,
        chatId
      });
    });
  }

  async handleSendMessage(socket) {
    socket.on('send_message', async (data) => {
      try {
        const { chatId, content, messageType = 'text', fileUrl = '', fileName = '', fileSize = 0, duration = 0 } = data;

        // Verify chat exists and user is participant
        const chat = await Chat.findById(chatId);
        if (!chat || !chat.participants.includes(socket.userId)) {
          socket.emit('error', { message: 'Chat not found or access denied' });
          return;
        }

        // Create new message
        const message = new Message({
          chatId,
          sender: socket.userId,
          content,
          messageType,
          fileUrl,
          fileName,
          fileSize,
          duration
        });

        await message.save();

        // Populate sender info
        const populatedMessage = await Message.findById(message._id)
          .populate('sender', 'name email avatar');

        // Update chat's last message
        await Chat.findByIdAndUpdate(chatId, {
          lastMessage: message._id,
          lastMessageTime: new Date()
        });

        // Emit message to all participants in the chat
        this.io.to(`chat_${chatId}`).emit('new_message', populatedMessage);

        // Stop typing indicator
        this.typingUsers.delete(socket.userId);
        socket.to(`chat_${chatId}`).emit('user_stop_typing', {
          userId: socket.userId,
          chatId
        });

      } catch (error) {
        console.error('Error sending message:', error);
        socket.emit('error', { message: 'Failed to send message' });
      }
    });
  }

  async handleReadMessage(socket) {
    socket.on('read_message', async ({ messageId }) => {
      try {
        const message = await Message.findById(messageId);
        if (!message) {
          return;
        }

        // Only mark as read if the user is not the sender
        if (message.sender.toString() !== socket.userId) {
          message.isRead = true;
          message.readAt = new Date();
          await message.save();

          // Notify sender that message was read
          socket.to(`chat_${message.chatId}`).emit('message_read', {
            messageId,
            readBy: socket.userId,
            readAt: message.readAt
          });
        }
      } catch (error) {
        console.error('Error marking message as read:', error);
      }
    });
  }

  // Utility method to get online users
  getOnlineUsers() {
    return Array.from(this.io.sockets.sockets.values())
      .map(socket => ({
        userId: socket.userId,
        name: socket.user.name,
        email: socket.user.email
      }));
  }

  // Utility method to send notification to specific user
  sendToUser(userId, event, data) {
    const userSocket = this.io.sockets.sockets.get(userId);
    if (userSocket) {
      userSocket.emit(event, data);
    }
  }
}

module.exports = SocketManager; 