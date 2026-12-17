import express from 'express';
import { asyncHandler } from '../utils/http.js';
import { auth, requireRole } from '../middleware/auth.js';
import ManagerAssignment from '../models/ManagerAssignment.js';
import ChatRoom from '../models/ChatRoom.js';
import User from '../models/User.js';
import TradingAccount from '../models/TradingAccount.js';
import DisciplineScore from '../models/DisciplineScore.js';
import Message from '../models/Message.js';
import Notification from '../models/Notification.js';

const router = express.Router();
router.use(auth);

router.get('/assigned-traders', requireRole('manager', 'admin'), asyncHandler(async (req, res) => {
  const q = req.user.role === 'admin' ? { status: 'active' } : { managerId: req.user._id, status: 'active' };
  const assignments = await ManagerAssignment.find(q)
    .populate('traderId', 'username email fullName subscriptionPlan')
    .populate('accountId', 'accountName accountType accountSize broker');
  res.json({ assignments });
}));

router.post('/:traderId/recommendation', requireRole('manager', 'admin'), asyncHandler(async (req, res) => {
  const { text } = req.body;
  if (!text) return res.status(400).json({ message: 'text required' });
  const room = await ChatRoom.findOne({ traderId: req.params.traderId, managerId: req.user._id });
  if (!room) return res.status(404).json({ message: 'Manager room not found' });
  await Message.create({
    roomId: room._id,
    senderId: req.user._id,
    senderRole: req.user.role === 'admin' ? 'admin' : 'manager',
    text: `Recommendation: ${text}`
  });
  await Notification.create({
    recipientId: req.params.traderId,
    notificationType: 'MANAGER_RECOMMENDATION',
    category: 'Manager',
    title: 'Your manager sent a recommendation',
    message: text,
    priority: 'MEDIUM',
    deliveryChannel: ['in_app'],
    status: 'sent',
    sentAt: new Date()
  });
  res.status(201).json({ message: 'Recommendation sent' });
}));

router.post('/assignments', requireRole('admin'), asyncHandler(async (req, res) => {
  const { managerId, traderId, accountId, payoutRate } = req.body;
  if (!managerId || !traderId) return res.status(400).json({ message: 'managerId and traderId are required' });
  const manager = await User.findOne({ _id: managerId, role: 'manager' });
  const trader = await User.findOne({ _id: traderId, role: 'trader' });
  if (!manager || !trader) return res.status(400).json({ message: 'Invalid manager or trader' });
  const assignment = await ManagerAssignment.create({
    managerId,
    traderId,
    accountId,
    payoutRate: payoutRate || 0,
    status: 'active',
    startDate: new Date()
  });
  let room = await ChatRoom.findOne({ traderId, managerId });
  if (!room) room = await ChatRoom.create({ traderId, managerId, type: 'manager' });
  await Notification.create({
    recipientId: traderId,
    notificationType: 'MANAGER_ASSIGNED',
    category: 'Manager',
    title: 'A trade manager was assigned',
    message: `${manager.fullName || manager.username} is now assigned to you. You can chat in the Manager room.`,
    priority: 'MEDIUM',
    deliveryChannel: ['in_app'],
    status: 'sent',
    sentAt: new Date()
  });
  res.status(201).json({ assignment, room });
}));

router.get('/:traderId/summary', requireRole('manager', 'admin'), asyncHandler(async (req, res) => {
  const accounts = await TradingAccount.find({ userId: req.params.traderId });
  const accountIds = accounts.map((a) => a._id);
  const scores = await DisciplineScore.find({ accountId: { $in: accountIds } }).sort({ weekStartDate: -1 }).limit(8);
  res.json({ accounts, scores });
}));

export default router;
