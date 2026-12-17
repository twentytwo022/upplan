import express from 'express';
import { asyncHandler } from '../utils/http.js';
import { auth } from '../middleware/auth.js';
import ChatRoom from '../models/ChatRoom.js';
import Message from '../models/Message.js';
import TradingAccount from '../models/TradingAccount.js';

const router = express.Router();
router.use(auth);

async function getOrCreateAiRoom(userId) {
  let room = await ChatRoom.findOne({ traderId: userId, type: 'ai' });
  if (!room) room = await ChatRoom.create({ traderId: userId, managerId: null, type: 'ai' });
  return room;
}

function aiReply(text) {
  const t = (text || '').toLowerCase();
  if (t.includes('revenge')) return "Revenge trading usually shows up as urgency after a loss. Your rule: pause for 20 minutes after any loss and cut size in half on the next trade. Want me to log that as your reset rule?";
  if (t.includes('risk') || t.includes('lot')) return "Stick to your plan: risk per trade is fixed. If you feel the urge to size up after a win or loss, that's emotional variance—not edge. Check your Risk Plan before the next entry.";
  if (t.includes('drawdown')) return "Drawdown protection comes first. When you hit 75% of your daily limit, stop taking new setups. Protecting capital is a winning day.";
  if (t.includes('plan')) return "Your trading plan is your contract. Before every trade ask: is this setup allowed, is risk within limit, is session valid? If any answer is no, it's a no-trade.";
  if (t.includes('hello') || t.includes('hi')) return "Hey — I'm your Upplan AI coach. I can help you review rule breaks, tighten your plan, and stay disciplined. What's on your mind?";
  return "Noted. I recommend logging every trade, respecting your max daily risk, and stopping after consecutive losses. Consistency beats intensity. If you want, tell me what happened on your last trade and I'll give a discipline-focused review.";
}

router.get('/rooms', asyncHandler(async (req, res) => {
  const q = req.user.role === 'manager'
    ? { $or: [{ managerId: req.user._id }, { traderId: req.user._id }] }
    : req.user.role === 'admin'
      ? {}
      : { traderId: req.user._id };
  let rooms = await ChatRoom.find(q).sort({ updatedAt: -1 });
  // ensure AI room exists for traders
  if (req.user.role === 'trader') {
    const ai = await getOrCreateAiRoom(req.user._id);
    rooms = await ChatRoom.find({ traderId: req.user._id }).sort({ updatedAt: -1 });
    if (!rooms.find((r) => String(r._id) === String(ai._id))) rooms.unshift(ai);
  }
  res.json({ rooms });
}));

router.post('/rooms/ai', asyncHandler(async (req, res) => {
  const room = await getOrCreateAiRoom(req.user._id);
  res.status(201).json({ room });
}));

router.get('/rooms/:roomId/messages', asyncHandler(async (req, res) => {
  const room = await ChatRoom.findById(req.params.roomId);
  if (!room) return res.status(404).json({ message: 'Room not found' });
  const isMember = String(room.traderId) === String(req.user._id) || String(room.managerId) === String(req.user._id) || req.user.role === 'admin';
  if (!isMember) return res.status(403).json({ message: 'Forbidden' });
  const messages = await Message.find({ roomId: room._id }).sort({ createdAt: 1 }).limit(500);
  res.json({ messages, room });
}));

router.post('/rooms/:roomId/messages', asyncHandler(async (req, res) => {
  const room = await ChatRoom.findById(req.params.roomId);
  if (!room) return res.status(404).json({ message: 'Room not found' });
  const isMember = String(room.traderId) === String(req.user._id) || String(room.managerId) === String(req.user._id) || req.user.role === 'admin';
  if (!isMember) return res.status(403).json({ message: 'Forbidden' });

  const { text } = req.body;
  if (!text && !(req.body.attachments || []).length) return res.status(400).json({ message: 'Message text or attachment required' });

  const msg = await Message.create({
    roomId: room._id,
    senderId: req.user._id,
    senderRole: req.user.role === 'manager' ? 'manager' : (req.user.role === 'admin' ? 'admin' : 'trader'),
    text: text || '',
    attachments: req.body.attachments || [],
    isRead: false
  });

  room.updatedAt = new Date();
  await room.save();

  // AI auto-reply for AI rooms
  let aiMsg = null;
  if (room.type === 'ai' && req.user.role === 'trader') {
    aiMsg = await Message.create({
      roomId: room._id,
      senderId: null,
      senderRole: 'ai',
      text: aiReply(text),
      attachments: [],
      isRead: false
    });
  }

  res.status(201).json({ message: msg, aiMessage: aiMsg });
}));

export default router;
