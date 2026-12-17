import express from 'express';
import { asyncHandler } from '../utils/http.js';
import { auth } from '../middleware/auth.js';
import TradingAccount from '../models/TradingAccount.js';
import RuleViolation from '../models/RuleViolation.js';
import RuleWarning from '../models/RuleWarning.js';
import AdminAction from '../models/AdminAction.js';
import { applyDisciplineEvent, getOrCreateCurrentScore } from '../services/disciplineService.js';

const router = express.Router();
router.use(auth);

async function assertOwnsAccount(req, accountId) {
  const account = await TradingAccount.findById(accountId);
  if (!account) { const e = new Error('Account not found'); e.status = 404; throw e; }
  if (req.user.role !== 'admin' && String(account.userId) !== String(req.user._id)) { const e = new Error('Forbidden'); e.status = 403; throw e; }
  return account;
}

router.get('/:accountId', asyncHandler(async (req, res) => {
  await assertOwnsAccount(req, req.params.accountId);
  const [violations, warnings] = await Promise.all([
    RuleViolation.find({ accountId: req.params.accountId }).sort({ createdAt: -1 }).limit(200),
    RuleWarning.find({ accountId: req.params.accountId }).sort({ createdAt: -1 }).limit(200)
  ]);
  res.json({ violations, warnings });
}));

router.patch('/:id/dispute', asyncHandler(async (req, res) => {
  const v = await RuleViolation.findById(req.params.id);
  if (!v) return res.status(404).json({ message: 'Violation not found' });
  const account = await TradingAccount.findById(v.accountId);
  if (!account) return res.status(404).json({ message: 'Account not found' });
  if (req.user.role !== 'admin' && String(account.userId) !== String(req.user._id)) return res.status(403).json({ message: 'Forbidden' });
  v.status = 'disputed';
  await v.save();
  res.json({ violation: v });
}));

router.patch('/:id/annul', asyncHandler(async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admin only' });
  const v = await RuleViolation.findById(req.params.id);
  if (!v) return res.status(404).json({ message: 'Violation not found' });
  if (v.status === 'annulled') return res.json({ violation: v, message: 'Already annulled' });
  const reason = req.body.reason || 'Annulled by admin';
  v.status = 'annulled';
  await v.save();

  // Reverse discipline impact (add points back)
  if (v.disciplineImpact > 0 && v.category) {
    await applyDisciplineEvent({
      traderId: v.traderId,
      accountId: v.accountId,
      eventType: 'ADMIN_ANNULMENT',
      category: v.category,
      pointsAdded: v.disciplineImpact,
      pointsDeducted: 0,
      description: `Violation ${v.violationType} annulled by admin. Points restored: ${v.disciplineImpact}. Reason: ${reason}`,
      metadata: { violationId: v._id, reason }
    });
  }

  await AdminAction.create({
    adminId: req.user._id,
    action: 'ANNUL_VIOLATION',
    targetType: 'RuleViolation',
    targetId: v._id,
    reason
  });

  const score = await getOrCreateCurrentScore({ traderId: v.traderId, accountId: v.accountId });
  res.json({ violation: v, score });
}));

export default router;
