import express from 'express';
import { asyncHandler } from '../utils/http.js';
import { auth } from '../middleware/auth.js';
import TradingAccount from '../models/TradingAccount.js';
import DisciplineEvent from '../models/DisciplineEvent.js';
import { getOrCreateCurrentScore, getDisciplineHistory } from '../services/disciplineService.js';

const router = express.Router();
router.use(auth);

async function assertOwnsAccount(req, accountId) {
  const account = await TradingAccount.findById(accountId);
  if (!account) { const e = new Error('Account not found'); e.status = 404; throw e; }
  if (req.user.role !== 'admin' && String(account.userId) !== String(req.user._id)) { const e = new Error('Forbidden'); e.status = 403; throw e; }
  return account;
}

router.get('/:accountId/current', asyncHandler(async (req, res) => {
  const account = await assertOwnsAccount(req, req.params.accountId);
  const score = await getOrCreateCurrentScore({ traderId: account.userId, accountId: account._id });
  res.json({ score });
}));

router.get('/:accountId/history', asyncHandler(async (req, res) => {
  await assertOwnsAccount(req, req.params.accountId);
  const history = await getDisciplineHistory({ accountId: req.params.accountId, limit: 24 });
  res.json({ history });
}));

router.get('/:accountId/events', asyncHandler(async (req, res) => {
  await assertOwnsAccount(req, req.params.accountId);
  const events = await DisciplineEvent.find({ accountId: req.params.accountId }).sort({ createdAt: -1 }).limit(200);
  res.json({ events });
}));

export default router;
