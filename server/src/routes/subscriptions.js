import express from 'express';
import { asyncHandler } from '../utils/http.js';
import { auth } from '../middleware/auth.js';
import Subscription from '../models/Subscription.js';

const router = express.Router();
router.use(auth);

router.get('/me', asyncHandler(async (req, res) => {
  const sub = await Subscription.findOne({ userId: req.user._id }).sort({ createdAt: -1 });
  res.json({ subscription: sub, plan: req.user.subscriptionPlan });
}));

router.post('/upgrade', asyncHandler(async (req, res) => {
  const plan = ['free', 'paid', 'pro'].includes(req.body.plan) ? req.body.plan : 'paid';
  const amount = plan === 'pro' ? 49 : plan === 'paid' ? 19 : 0;
  const sub = await Subscription.create({ userId: req.user._id, plan, amount, status: 'active', startDate: new Date() });
  req.user.subscriptionPlan = plan;
  await req.user.save();
  res.status(201).json({ subscription: sub, plan: req.user.subscriptionPlan, message: `Plan upgraded to ${plan} (demo checkout).` });
}));

router.post('/cancel', asyncHandler(async (req, res) => {
  const sub = await Subscription.findOne({ userId: req.user._id, status: 'active' }).sort({ createdAt: -1 });
  if (sub) { sub.status = 'cancelled'; sub.endDate = new Date(); await sub.save(); }
  req.user.subscriptionPlan = 'free';
  await req.user.save();
  res.json({ message: 'Subscription cancelled (demo).', plan: 'free' });
}));

export default router;
