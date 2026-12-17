import express from 'express';
import bcrypt from 'bcryptjs';
import { nanoid } from 'nanoid';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Subscription from '../models/Subscription.js';
import { asyncHandler } from '../utils/http.js';
import { signAccessToken, signRefreshToken, publicUser } from '../utils/auth.js';
import { auth } from '../middleware/auth.js';
import { config } from '../config.js';

const router = express.Router();

router.post('/register', asyncHandler(async (req, res) => {
  const { username, email, password, fullName, country } = req.body;
  if (!username || !email || !password) return res.status(400).json({ message: 'username, email, password are required' });
  const exists = await User.findOne({ $or: [{ email: email.toLowerCase() }, { username }] });
  if (exists) return res.status(409).json({ message: 'User with that email or username already exists' });
  const hash = await bcrypt.hash(password, 10);
  const verificationToken = nanoid(24);
  const user = await User.create({
    username,
    email: email.toLowerCase(),
    password: hash,
    fullName: fullName || '',
    country: country || '',
    role: 'trader',
    isVerified: true, // demo-friendly
    verificationToken,
    subscriptionPlan: 'free'
  });
  await Subscription.create({ userId: user._id, plan: 'free', amount: 0, status: 'active', startDate: new Date() });
  const token = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  res.status(201).json({ token, refreshToken, user: publicUser(user), message: 'Account created. (Demo: email auto-verified.)' });
}));

router.post('/login', asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ message: 'email and password required' });
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) return res.status(401).json({ message: 'Invalid credentials' });
  const ok = await bcrypt.compare(password, user.password);
  if (!ok) return res.status(401).json({ message: 'Invalid credentials' });
  const token = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  res.json({ token, refreshToken, user: publicUser(user) });
}));

router.post('/verify-email', asyncHandler(async (req, res) => {
  const { token } = req.body;
  if (!token) return res.status(400).json({ message: 'token required' });
  const user = await User.findOne({ verificationToken: token });
  if (!user) return res.status(400).json({ message: 'Invalid or expired verification token' });
  user.isVerified = true;
  user.verificationToken = null;
  await user.save();
  res.json({ message: 'Email verified', user: publicUser(user) });
}));

router.post('/refresh-token', asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;
  if (!refreshToken) return res.status(400).json({ message: 'refreshToken required' });
  try {
    const payload = jwt.verify(refreshToken, config.jwtRefreshSecret);
    const user = await User.findById(payload.sub);
    if (!user) return res.status(401).json({ message: 'Invalid refresh token' });
    const token = signAccessToken(user);
    res.json({ token });
  } catch {
    return res.status(401).json({ message: 'Invalid refresh token' });
  }
}));

router.post('/forgot-password', asyncHandler(async (_req, res) => {
  res.json({ message: 'If the email exists, a reset link was sent (demo stub).' });
}));

router.post('/reset-password', asyncHandler(async (_req, res) => {
  res.json({ message: 'Password reset flow is a demo stub in this build.' });
}));

router.get('/me', auth, asyncHandler(async (req, res) => {
  res.json({ user: publicUser(req.user) });
}));

export default router;
