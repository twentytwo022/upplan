import express from 'express';
import { asyncHandler } from '../utils/http.js';
import { auth } from '../middleware/auth.js';
import TradingAccount from '../models/TradingAccount.js';
import Trade from '../models/Trade.js';
import RuleViolation from '../models/RuleViolation.js';
import PerformanceReport from '../models/PerformanceReport.js';
import { getOrCreateCurrentScore } from '../services/disciplineService.js';

const router = express.Router();
router.use(auth);

async function assertOwnsAccount(req, accountId) {
  const account = await TradingAccount.findById(accountId);
  if (!account) { const e = new Error('Account not found'); e.status = 404; throw e; }
  if (req.user.role !== 'admin' && String(account.userId) !== String(req.user._id)) { const e = new Error('Forbidden'); e.status = 403; throw e; }
  return account;
}

function computeMetrics(trades, violations, score) {
  const totalTrades = trades.length;
  const wins = trades.filter((t) => t.pnl > 0);
  const losses = trades.filter((t) => t.pnl < 0);
  const totalPnl = trades.reduce((s, t) => s + (t.pnl || 0), 0);
  const grossProfit = wins.reduce((s, t) => s + t.pnl, 0);
  const grossLoss = Math.abs(losses.reduce((s, t) => s + t.pnl, 0));
  const winRate = totalTrades ? (wins.length / totalTrades) * 100 : 0;
  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : (grossProfit > 0 ? 99.99 : 0);
  const avgRisk = totalTrades ? trades.reduce((s, t) => s + (t.riskAmount || 0), 0) / totalTrades : 0;
  const avgReward = wins.length ? wins.reduce((s, t) => s + t.pnl, 0) / wins.length : 0;
  const avgRR = totalTrades ? trades.reduce((s, t) => s + (t.rrRatio || 0), 0) / totalTrades : 0;

  const daySet = new Set(trades.map((t) => new Date(t.openTime).toISOString().slice(0, 10)));
  let maxWin = 0, maxLoss = 0, curWin = 0, curLoss = 0;
  const sorted = [...trades].sort((a, b) => new Date(a.openTime) - new Date(b.openTime));
  for (const t of sorted) {
    if (t.pnl > 0) { curWin++; curLoss = 0; maxWin = Math.max(maxWin, curWin); }
    else if (t.pnl < 0) { curLoss++; curWin = 0; maxLoss = Math.max(maxLoss, curLoss); }
    else { curWin = 0; curLoss = 0; }
  }
  const sessionViolations = violations.filter((v) => v.violationType === 'SESSION_VIOLATION' && v.status !== 'annulled').length;
  const sessionAdherence = totalTrades ? ((totalTrades - sessionViolations) / totalTrades) * 100 : 100;

  let cum = 0;
  const equityCurve = sorted.map((t) => {
    cum += (t.pnl || 0);
    return { date: t.closeTime || t.openTime, pnl: t.pnl, cumulative: Number(cum.toFixed(2)), symbol: t.symbol };
  });

  const dailyMap = {};
  for (const t of trades) {
    const d = new Date(t.openTime).toISOString().slice(0, 10);
    dailyMap[d] = (dailyMap[d] || 0) + (t.pnl || 0);
  }
  const dailyPnl = Object.entries(dailyMap).sort((a, b) => a[0].localeCompare(b[0])).map(([date, pnl]) => ({ date, pnl: Number(pnl.toFixed(2)) }));

  const bySymbol = {};
  for (const t of trades) {
    bySymbol[t.symbol] = bySymbol[t.symbol] || { symbol: t.symbol, trades: 0, pnl: 0, wins: 0 };
    bySymbol[t.symbol].trades++;
    bySymbol[t.symbol].pnl += t.pnl || 0;
    if (t.pnl > 0) bySymbol[t.symbol].wins++;
  }

  const violationsByType = violations.filter((v) => v.status !== 'annulled').reduce((acc, v) => {
    acc[v.violationType] = (acc[v.violationType] || 0) + 1;
    return acc;
  }, {});

  return {
    profitability: {
      totalPnl: Number(totalPnl.toFixed(2)),
      winRate: Number(winRate.toFixed(2)),
      profitFactor: Number(profitFactor.toFixed(2)),
      netProfit: Number(totalPnl.toFixed(2)),
      grossProfit: Number(grossProfit.toFixed(2)),
      grossLoss: Number(grossLoss.toFixed(2))
    },
    risk: {
      averageRisk: Number(avgRisk.toFixed(2)),
      averageReward: Number(avgReward.toFixed(2)),
      averageRR: Number(avgRR.toFixed(2))
    },
    behavioral: {
      disciplineScore: score?.overallScore ?? 100,
      status: score?.status ?? 'Elite',
      categoryBreakdown: {
        riskScore: score?.riskScore ?? 100,
        executionScore: score?.executionScore ?? 100,
        journalScore: score?.journalScore ?? 100,
        consistencyScore: score?.consistencyScore ?? 100,
        emotionalScore: score?.emotionalScore ?? 100
      },
      ruleViolationCount: violations.filter((v) => v.status !== 'annulled').length,
      violationsByType,
      sessionAdherence: Number(sessionAdherence.toFixed(2))
    },
    consistency: {
      tradingDaysActive: daySet.size,
      consecutiveWins: maxWin,
      consecutiveLosses: maxLoss,
      totalTrades,
      wins: wins.length,
      losses: losses.length
    },
    charts: {
      equityCurve,
      dailyPnl,
      bySymbol: Object.values(bySymbol).map((s) => ({ ...s, pnl: Number(s.pnl.toFixed(2)), winRate: s.trades ? Number(((s.wins / s.trades) * 100).toFixed(1)) : 0 }))
    }
  };
}

router.post('/:accountId/generate', asyncHandler(async (req, res) => {
  const account = await assertOwnsAccount(req, req.params.accountId);
  const { startDate, endDate, reportType = 'custom' } = req.body || {};
  const start = startDate ? new Date(startDate) : new Date(Date.now() - 30 * 24 * 3600 * 1000);
  const end = endDate ? new Date(endDate) : new Date();
  end.setHours(23, 59, 59, 999);

  // Free-tier gating (soft): monthly is the intended free report type.
  const tierNote = req.user.subscriptionPlan === 'free' && reportType !== 'monthly'
    ? 'Note: Free plan is intended for monthly reports. This demo build allows generation for preview.'
    : null;

  const [trades, violations, score] = await Promise.all([
    Trade.find({ accountId: account._id, openTime: { $gte: start, $lte: end } }).sort({ openTime: 1 }),
    RuleViolation.find({ accountId: account._id, createdAt: { $gte: start, $lte: end } }),
    getOrCreateCurrentScore({ traderId: account.userId, accountId: account._id })
  ]);

  const metrics = computeMetrics(trades, violations, score);
  const report = await PerformanceReport.create({
    accountId: account._id,
    userId: account.userId,
    reportType,
    startDate: start,
    endDate: end,
    metrics: { ...metrics, tierNote }
  });

  res.status(201).json({ report });
}));

router.get('/:accountId', asyncHandler(async (req, res) => {
  await assertOwnsAccount(req, req.params.accountId);
  const reports = await PerformanceReport.find({ accountId: req.params.accountId }).sort({ createdAt: -1 }).limit(50);
  res.json({ reports });
}));

router.get('/:accountId/:reportId', asyncHandler(async (req, res) => {
  await assertOwnsAccount(req, req.params.accountId);
  const report = await PerformanceReport.findOne({ _id: req.params.reportId, accountId: req.params.accountId });
  if (!report) return res.status(404).json({ message: 'Report not found' });
  res.json({ report });
}));

export default router;
