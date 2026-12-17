import express from 'express';
import { asyncHandler } from '../utils/http.js';
import { auth, requireRole } from '../middleware/auth.js';
import User from '../models/User.js';
import TradingAccount from '../models/TradingAccount.js';
import Trade from '../models/Trade.js';
import RuleViolation from '../models/RuleViolation.js';
import Notification from '../models/Notification.js';
import ManagerAssignment from '../models/ManagerAssignment.js';
import AdminAction from '../models/AdminAction.js';

const router = express.Router();
router.use(auth, requireRole('admin'));

router.get('/overview', asyncHandler(async (_req, res) => {
  const [users, accounts, trades, violations, notifications, assignments, actions] = await Promise.all([
    User.countDocuments(), TradingAccount.countDocuments(), Trade.countDocuments(),
    RuleViolation.countDocuments({ status: 'open' }), Notification.countDocuments({ status: 'pending' }),
    ManagerAssignment.countDocuments({ status: 'active' }), AdminAction.countDocuments()
  ]);
  res.json({ stats: { users, accounts, trades, openViolations: violations, pendingNotifications: notifications, activeAssignments: assignments, adminActions: actions } });
}));

router.get('/actions', asyncHandler(async (_req, res) => {
  const actions = await AdminAction.find().populate('adminId', 'username fullName').sort({ createdAt: -1 }).limit(100);
  res.json({ actions });
}));

export default router;
