const express = require('express');
const Chat = require('../models/Chat');
const Message = require('../models/Message');
const User = require('../models/User');
const auth = require('../middleware/auth');

const router = express.Router();

// Get all chats for current user
router.get('/', auth, async (req, res) => {
  try {
    const chats = await Chat.find({
      participants: req.user._id
    })
    .populate('participants', '_id name email avatar isOnline lastSeen')
    .populate({
      path: 'lastMessage',
      populate: {
        path: 'sender',
        select: '_id name email avatar isOnline lastSeen'
      }
    })
    .populate('initiator')
    .populate('recipient')
    .sort({ lastMessageTime: -1 });

    console.log('chats: ', chats);

    res.json(chats);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Send chat request
router.post('/request', auth, async (req, res) => {
  try {
    const { recipientId } = req.body;

    if (!recipientId) {
      return res.status(400).json({ error: 'Recipient ID is required' });
    }

    if (req.user._id.toString() === recipientId) {
      return res.status(400).json({ error: 'Cannot send request to yourself' });
    }

    // Check if recipient exists
    const recipient = await User.findById(recipientId);
    if (!recipient) {
      return res.status(400).json({ error: 'Recipient not found' });
    }

    // Check if chat already exists
    const existingChat = await Chat.findOne({
      participants: { $all: [req.user._id, recipientId] }
    });

    if (existingChat) {
      return res.status(400).json({ error: 'Chat already exists' });
    }

    const chat = new Chat({
      participants: [req.user._id, recipientId],
      initiator: req.user._id,
      recipient: recipientId,
      status: 'pending'
    });

    await chat.save();

    const populatedChat = await Chat.findById(chat._id)
      .populate('participants', '_id name email avatar isOnline lastSeen')
      .populate('initiator', '_id name email avatar')
      .populate('recipient', '_id name email avatar');

    res.status(201).json(populatedChat);
  } catch (error) {
    console.error('Chat request error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Accept/Reject chat request
router.put('/:chatId/status', auth, async (req, res) => {
  try {
    const { status } = req.body;
    const chat = await Chat.findById(req.params.chatId);

    if (!chat) {
      return res.status(404).json({ error: 'Chat not found' });
    }

    if (chat.recipient.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    chat.status = status;
    await chat.save();

    const populatedChat = await Chat.findById(chat._id)
      .populate('participants', '_id name email avatar isOnline lastSeen')
      .populate('initiator', '_id name email avatar')
      .populate('recipient', '_id name email avatar');

    res.json(populatedChat);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get messages for a chat
router.get('/:chatId/messages', auth, async (req, res) => {
  try {
    const chat = await Chat.findById(req.params.chatId);
    
    if (!chat) {
      return res.status(404).json({ error: 'Chat not found' });
    }

    if (!chat.participants.includes(req.user._id)) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const messages = await Message.find({ chatId: req.params.chatId })
      .populate('sender', '_id name email avatar')
      .sort({ createdAt: 1 });

    res.json(messages);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router; 