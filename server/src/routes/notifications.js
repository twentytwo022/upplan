import express from 'express';
import { asyncHandler } from '../utils/http.js';
import { auth } from '../middleware/auth.js';
import { listNotifications, markRead, markAllRead } from '../services/notificationService.js';
import Notification from '../models/Notification.js';

const router = express.Router();
router.use(auth);

router.get('/', asyncHandler(async (req, res) => {
  const unreadOnly = req.query.unreadOnly === 'true';
  const notifications = await listNotifications(req.user._id, { unreadOnly, limit: 100 });
  const unreadCount = await Notification.countDocuments({ recipientId: req.user._id, status: { $ne: 'read' } });
  res.json({ notifications, unreadCount });
}));

router.patch('/:id/read', asyncHandler(async (req, res) => {
  const n = await markRead(req.params.id, req.user._id);
  if (!n) return res.status(404).json({ message: 'Notification not found' });
  res.json({ notification: n });
}));

router.post('/read-all', asyncHandler(async (req, res) => {
  await markAllRead(req.user._id);
  res.json({ message: 'All notifications marked as read' });
}));

router.get('/preferences', asyncHandler(async (_req, res) => {
  res.json({ preferences: { email: true, push: true, smsCriticalOnly: false, inApp: true } });
}));

router.patch('/preferences', asyncHandler(async (req, res) => {
  res.json({ preferences: { email: true, push: true, smsCriticalOnly: false, inApp: true, ...req.body } });
}));

export default router;
