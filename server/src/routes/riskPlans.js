import express from 'express';
import RiskPlan from '../models/RiskPlan.js';
import TradingAccount from '../models/TradingAccount.js';
import { asyncHandler } from '../utils/http.js';
import { auth } from '../middleware/auth.js';

const router = express.Router();
router.use(auth);

async function assertOwnsAccount(req, accountId) {
  const account = await TradingAccount.findById(accountId);
  if (!account) { const e = new Error('Account not found'); e.status = 404; throw e; }
  if (req.user.role !== 'admin' && String(account.userId) !== String(req.user._id)) { const e = new Error('Forbidden'); e.status = 403; throw e; }
  return account;
}

router.post('/:accountId', asyncHandler(async (req, res) => {
  await assertOwnsAccount(req, req.params.accountId);
  // archive existing active plan
  await RiskPlan.updateMany({ accountId: req.params.accountId, isActive: true }, { isActive: false });
  const plan = await RiskPlan.create({ ...req.body, accountId: req.params.accountId, isActive: true });
  res.status(201).json({ plan });
}));

router.get('/:accountId', asyncHandler(async (req, res) => {
  await assertOwnsAccount(req, req.params.accountId);
  const plan = await RiskPlan.findOne({ accountId: req.params.accountId, isActive: true });
  res.json({ plan });
}));

router.patch('/:accountId', asyncHandler(async (req, res) => {
  await assertOwnsAccount(req, req.params.accountId);
  const current = await RiskPlan.findOne({ accountId: req.params.accountId, isActive: true });
  if (current) { current.isActive = false; await current.save(); }
  const plan = await RiskPlan.create({
    accountId: req.params.accountId,
    riskPerTrade: req.body.riskPerTrade ?? current?.riskPerTrade ?? 1,
    riskPerDay: req.body.riskPerDay ?? current?.riskPerDay ?? 3,
    maxTradesPerDay: req.body.maxTradesPerDay ?? current?.maxTradesPerDay ?? 5,
    maxLotSize: req.body.maxLotSize ?? current?.maxLotSize ?? 10,
    maxOpenPositions: req.body.maxOpenPositions ?? current?.maxOpenPositions ?? 5,
    allowedSessions: req.body.allowedSessions ?? current?.allowedSessions ?? ['London','New York'],
    allowedTradingHours: req.body.allowedTradingHours ?? current?.allowedTradingHours ?? { start:'00:00', end:'23:59' },
    maxConsecutiveLosses: req.body.maxConsecutiveLosses ?? current?.maxConsecutiveLosses ?? 3,
    minimumRR: req.body.minimumRR ?? current?.minimumRR ?? 1,
    weekendHoldingAllowed: req.body.weekendHoldingAllowed ?? current?.weekendHoldingAllowed ?? false,
    newsTradingAllowed: req.body.newsTradingAllowed ?? current?.newsTradingAllowed ?? true,
    isActive: true
  });
  res.json({ plan, archivedPlanId: current?._id || null });
}));

export default router;
