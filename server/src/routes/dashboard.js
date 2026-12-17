import express from 'express';
import { asyncHandler } from '../utils/http.js';
import { auth } from '../middleware/auth.js';
import TradingAccount from '../models/TradingAccount.js';
import Trade from '../models/Trade.js';
import RuleViolation from '../models/RuleViolation.js';
import Notification from '../models/Notification.js';
import DisciplineScore from '../models/DisciplineScore.js';
import { getOrCreateCurrentScore } from '../services/disciplineService.js';

const router = express.Router();
router.use(auth);

router.get('/', asyncHandler(async (req, res) => {
  const isAdmin = req.user.role === 'admin';
  const accounts = await TradingAccount.find(isAdmin ? {} : { userId: req.user._id }).sort({ createdAt: -1 });
  const accountIds = accounts.map((a) => a._id);

  const [trades, violations, unread, scores, totalTrades] = await Promise.all([
    Trade.find({ accountId: { $in: accountIds } }).sort({ openTime: -1 }).limit(10),
    RuleViolation.find({ accountId: { $in: accountIds }, status: { $ne: 'annulled' } }).sort({ createdAt: -1 }).limit(10),
    Notification.countDocuments({ recipientId: req.user._id, status: { $ne: 'read' } }),
    DisciplineScore.find({ accountId: { $in: accountIds } }).sort({ weekStartDate: -1 }).limit(12),
    Trade.countDocuments({ accountId: { $in: accountIds } })
  ]);

  const totalPnl = trades.reduce((s, t) => s + (t.pnl || 0), 0);
  const wins = trades.filter((t) => t.pnl > 0).length;
  const winRate = trades.length ? (wins / trades.length) * 100 : 0;
  const currentScore = scores[0] || (accountIds[0] ? await getOrCreateCurrentScore({ traderId: req.user._id, accountId: accountIds[0] }) : null);

  res.json({
    accounts: accounts.map((a) => ({
      id: a._id,
      accountName: a.accountName,
      broker: a.broker,
      accountType: a.accountType,
      accountSize: a.accountSize,
      isActive: a.isActive
    })),
    stats: {
      totalAccounts: accounts.length,
      totalTrades,
      recentPnl: Number(totalPnl.toFixed(2)),
      recentWinRate: Number(winRate.toFixed(1)),
      openViolations: violations.length,
      unreadNotifications: unread
    },
    recentTrades: trades,
    recentViolations: violations,
    score: currentScore,
    scoreHistory: scores.slice().reverse()
  });
}));

export default router;
