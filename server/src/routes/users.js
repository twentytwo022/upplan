import express from 'express';
import { asyncHandler } from '../utils/http.js';
import { auth } from '../middleware/auth.js';
import { publicUser } from '../utils/auth.js';
import User from '../models/User.js';

const router = express.Router();
router.use(auth);

router.get('/me', asyncHandler(async (req, res) => {
  res.json({ user: publicUser(req.user) });
}));

router.patch('/me', asyncHandler(async (req, res) => {
  const allowed = ['fullName', 'country', 'timezone', 'username'];
  for (const k of allowed) if (req.body[k] !== undefined) req.user[k] = req.body[k];
  await req.user.save();
  res.json({ user: publicUser(req.user) });
}));

// Admin: list users
router.get('/', asyncHandler(async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admin only' });
  const users = await User.find().select('-password').sort({ createdAt: -1 }).limit(200);
  res.json({ users });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  if (req.user.role !== 'admin' && String(req.user._id) !== String(req.params.id)) return res.status(403).json({ message: 'Forbidden' });
  const user = await User.findById(req.params.id).select('-password');
  if (!user) return res.status(404).json({ message: 'User not found' });
  res.json({ user });
}));

export default router;
