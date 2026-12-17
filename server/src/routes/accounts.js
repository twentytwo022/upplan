import express from 'express';
import TradingAccount from '../models/TradingAccount.js';
import RiskPlan from '../models/RiskPlan.js';
import DisciplineScore from '../models/DisciplineScore.js';
import { asyncHandler } from '../utils/http.js';
import { auth } from '../middleware/auth.js';
import { getOrCreateCurrentScore } from '../services/disciplineService.js';

const router = express.Router();
router.use(auth);

router.post('/', asyncHandler(async (req, res) => {
  const { accountName, broker, platform, accountType, accountSize, accountNumber, loggingMethod, currency, propRules, plan } = req.body;
  if (!accountName || !accountSize) return res.status(400).json({ message: 'accountName and accountSize are required' });
  const account = await TradingAccount.create({
    userId: req.user._id,
    accountName,
    broker: broker || 'Other',
    platform: platform || 'MT5',
    accountType: accountType || 'Personal',
    accountSize: Number(accountSize),
    accountNumber: accountNumber || '',
    loggingMethod: loggingMethod || 'screenshot',
    currency: currency || 'USD',
    isActive: true,
    propRules: propRules || {}
  });

  // Create risk plan (required for active account per spec)
  const rp = await RiskPlan.create({
    accountId: account._id,
    riskPerTrade: Number(plan?.riskPerTrade ?? 1),
    riskPerDay: Number(plan?.riskPerDay ?? 3),
    maxTradesPerDay: Number(plan?.maxTradesPerDay ?? 5),
    maxLotSize: Number(plan?.maxLotSize ?? 10),
    maxOpenPositions: Number(plan?.maxOpenPositions ?? 5),
    allowedSessions: plan?.allowedSessions?.length ? plan.allowedSessions : ['London', 'New York'],
    allowedTradingHours: plan?.allowedTradingHours || { start: '00:00', end: '23:59' },
    maxConsecutiveLosses: Number(plan?.maxConsecutiveLosses ?? 3),
    minimumRR: Number(plan?.minimumRR ?? 1),
    weekendHoldingAllowed: !!plan?.weekendHoldingAllowed,
    newsTradingAllowed: plan?.newsTradingAllowed !== false,
    isActive: true
  });

  await getOrCreateCurrentScore({ traderId: req.user._id, accountId: account._id });

  res.status(201).json({ account, riskPlan: rp });
}));

router.get('/', asyncHandler(async (req, res) => {
  const q = req.user.role === 'admin' ? {} : { userId: req.user._id };
  const accounts = await TradingAccount.find(q).sort({ createdAt: -1 });
  res.json({ accounts });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const account = await TradingAccount.findById(req.params.id);
  if (!account) return res.status(404).json({ message: 'Account not found' });
  if (req.user.role !== 'admin' && String(account.userId) !== String(req.user._id)) return res.status(403).json({ message: 'Forbidden' });
  const riskPlan = await RiskPlan.findOne({ accountId: account._id, isActive: true });
  res.json({ account, riskPlan });
}));

router.patch('/:id', asyncHandler(async (req, res) => {
  const account = await TradingAccount.findById(req.params.id);
  if (!account) return res.status(404).json({ message: 'Account not found' });
  if (req.user.role !== 'admin' && String(account.userId) !== String(req.user._id)) return res.status(403).json({ message: 'Forbidden' });
  const allowed = ['accountName','broker','platform','accountType','accountSize','accountNumber','loggingMethod','currency','isActive','propRules'];
  for (const k of allowed) if (req.body[k] !== undefined) account[k] = req.body[k];
  await account.save();
  res.json({ account });
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const account = await TradingAccount.findById(req.params.id);
  if (!account) return res.status(404).json({ message: 'Account not found' });
  if (req.user.role !== 'admin' && String(account.userId) !== String(req.user._id)) return res.status(403).json({ message: 'Forbidden' });
  account.isActive = false;
  await account.save();
  res.json({ message: 'Account deactivated', account });
}));

export default router;
