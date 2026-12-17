import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import Trade from '../models/Trade.js';
import TradingAccount from '../models/TradingAccount.js';
import RiskPlan from '../models/RiskPlan.js';
import { asyncHandler } from '../utils/http.js';
import { auth } from '../middleware/auth.js';
import { evaluateTrade } from '../services/ruleEngine.js';
import { getOrCreateCurrentScore, applyDisciplineEvent } from '../services/disciplineService.js';
import { emitNotification } from '../services/notificationService.js';
import { getSession } from '../utils/scoring.js';

const router = express.Router();
router.use(auth);

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const uploadDir = path.join(projectRoot, 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, Date.now() + '-' + safe);
  }
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

async function assertOwnsAccount(req, accountId) {
  const account = await TradingAccount.findById(accountId);
  if (!account) { const e = new Error('Account not found'); e.status = 404; throw e; }
  if (req.user.role !== 'admin' && String(account.userId) !== String(req.user._id)) { const e = new Error('Forbidden'); e.status = 403; throw e; }
  return account;
}

function toNum(v, def = 0) { const n = Number(v); return Number.isFinite(n) ? n : def; }

function computeDerived(trade, accountSize) {
  const open = toNum(trade.openPrice);
  const close = toNum(trade.closePrice);
  const sl = trade.stopLoss != null && trade.stopLoss !== '' ? toNum(trade.stopLoss) : null;
  const tp = trade.takeProfit != null && trade.takeProfit !== '' ? toNum(trade.takeProfit) : null;
  let riskAmount = toNum(trade.riskAmount);
  let rewardAmount = toNum(trade.rewardAmount);
  const direction = trade.direction;
  if (!riskAmount && sl != null) {
    riskAmount = Math.abs(open - sl) * toNum(trade.lotSize) * 100; // simplified for demo (forex-like)
  }
  if (!rewardAmount && tp != null) {
    rewardAmount = Math.abs(tp - open) * toNum(trade.lotSize) * 100;
  }
  // Fallback: estimate risk as % of account size from provided riskPercent if any
  if (!riskAmount && trade.riskPercent) {
    riskAmount = (toNum(trade.riskPercent) / 100) * (accountSize || 0);
  }
  let rrRatio = toNum(trade.rrRatio);
  if (!rrRatio && riskAmount > 0 && rewardAmount > 0) rrRatio = rewardAmount / riskAmount;
  if (!rrRatio && riskAmount > 0) rrRatio = Math.abs(toNum(trade.pnl)) / riskAmount;
  // If still no riskAmount but pnl negative, assume riskAmount = abs(pnl) for demo
  if (!riskAmount && toNum(trade.pnl) < 0) riskAmount = Math.abs(toNum(trade.pnl));
  if (!riskAmount && toNum(trade.pnl) > 0 && rrRatio > 0) riskAmount = Math.abs(toNum(trade.pnl)) / rrRatio;
  // final fallback small %
  if (!riskAmount) riskAmount = (accountSize || 10000) * 0.01;
  return { riskAmount: Number(riskAmount.toFixed(2)), rewardAmount: Number(rewardAmount.toFixed(2)), rrRatio: Number(rrRatio.toFixed(2)) };
}

function makeDemoTradeFromImage(filename, accountSize) {
  const symbols = ['EURUSD','GBPUSD','XAUUSD','NAS100','US30','BTCUSD'];
  const sym = symbols[Math.floor(Math.random()*symbols.length)];
  const direction = Math.random() > 0.45 ? 'buy' : 'sell';
  const lotSize = [0.1,0.2,0.5,1,2][Math.floor(Math.random()*5)];
  const open = sym === 'XAUUSD' ? 2350 + Math.random()*20 : sym.includes('USD') && sym.length === 6 ? 1.1 + Math.random()*0.05 : 18000 + Math.random()*200;
  const win = Math.random() > 0.45;
  const move = open * (win ? 0.002 : -0.0015);
  const close = direction === 'buy' ? open + move : open - move;
  const pnl = (win ? 1 : -1) * (accountSize * (0.005 + Math.random()*0.015));
  const now = new Date();
  const openTime = new Date(now.getTime() - (30 + Math.random()*180) * 60000);
  return {
    ticket: 'IMG-' + Math.floor(100000 + Math.random()*900000),
    symbol: sym, direction, lotSize: Number(lotSize.toFixed(2)),
    openPrice: Number(open.toFixed(sym === 'XAUUSD' || sym==='NAS100' || sym==='US30' ? 2 : 5)),
    closePrice: Number(close.toFixed(sym === 'XAUUSD' || sym==='NAS100' || sym==='US30' ? 2 : 5)),
    stopLoss: null, takeProfit: null,
    pnl: Number(pnl.toFixed(2)),
    openTime: openTime.toISOString(),
    closeTime: now.toISOString(),
    notes: `Auto-extracted (demo) from screenshot ${filename}`,
    source: 'screenshot'
  };
}

// Manual / JSON trade create
router.post('/:accountId', asyncHandler(async (req, res) => {
  const account = await assertOwnsAccount(req, req.params.accountId);
  const plan = await RiskPlan.findOne({ accountId: account._id, isActive: true });
  const body = req.body || {};
  const derived = computeDerived(body, account.accountSize);
  const openTime = body.openTime ? new Date(body.openTime) : new Date();
  const closeTime = body.closeTime ? new Date(body.closeTime) : new Date();
  const trade = await Trade.create({
    accountId: account._id,
    userId: req.user._id,
    ticket: body.ticket || ('MAN-' + Date.now()),
    symbol: (body.symbol || 'EURUSD').toUpperCase(),
    direction: body.direction === 'sell' ? 'sell' : 'buy',
    lotSize: toNum(body.lotSize, 0.1),
    openPrice: toNum(body.openPrice),
    closePrice: toNum(body.closePrice),
    stopLoss: body.stopLoss !== undefined && body.stopLoss !== '' ? toNum(body.stopLoss) : null,
    takeProfit: body.takeProfit !== undefined && body.takeProfit !== '' ? toNum(body.takeProfit) : null,
    pnl: toNum(body.pnl),
    riskAmount: derived.riskAmount,
    rewardAmount: derived.rewardAmount,
    rrRatio: derived.rrRatio,
    openTime,
    closeTime,
    session: body.session || getSession(openTime),
    source: body.source || 'manual',
    notes: body.notes || '',
    setupTag: body.setupTag || '',
    screenshotUrl: body.screenshotUrl || ''
  });

  const evaluation = await evaluateTrade({ account, plan, trade, user: req.user });
  await applyDisciplineEvent({
    traderId: req.user._id, accountId: account._id, eventType: 'TRADE_UPLOADED', category: 'journal',
    pointsAdded: 0, pointsDeducted: 0, description: `Trade ${trade.symbol} logged (${trade.ticket}).`, metadata: { tradeId: trade._id }
  });
  const score = await getOrCreateCurrentScore({ traderId: req.user._id, accountId: account._id });

  res.status(201).json({ trade, evaluation, score });
}));

// Screenshot upload -> demo extraction (or use provided fields)
router.post('/:accountId/upload', upload.single('screenshot'), asyncHandler(async (req, res) => {
  const account = await assertOwnsAccount(req, req.params.accountId);
  const plan = await RiskPlan.findOne({ accountId: account._id, isActive: true });
  if (!req.file) return res.status(400).json({ message: 'Screenshot file is required' });

  // If client sent trade fields alongside, use them; else demo-extract
  const hasFields = req.body && req.body.symbol && req.body.openPrice;
  const extracted = hasFields ? req.body : makeDemoTradeFromImage(req.file.originalname, account.accountSize);
  const derived = computeDerived(extracted, account.accountSize);
  const openTime = extracted.openTime ? new Date(extracted.openTime) : new Date();
  const closeTime = extracted.closeTime ? new Date(extracted.closeTime) : new Date();
  const ticket = extracted.ticket || ('IMG-' + Date.now());

  // duplicate check
  const dup = await Trade.findOne({ accountId: account._id, ticket, openTime });
  if (dup) {
    return res.status(409).json({ message: 'Duplicate trade detected (same ticket and open time).', trade: dup });
  }

  const trade = await Trade.create({
    accountId: account._id,
    userId: req.user._id,
    ticket,
    symbol: (extracted.symbol || 'EURUSD').toUpperCase(),
    direction: extracted.direction === 'sell' ? 'sell' : 'buy',
    lotSize: toNum(extracted.lotSize, 0.1),
    openPrice: toNum(extracted.openPrice),
    closePrice: toNum(extracted.closePrice),
    stopLoss: extracted.stopLoss ? toNum(extracted.stopLoss) : null,
    takeProfit: extracted.takeProfit ? toNum(extracted.takeProfit) : null,
    pnl: toNum(extracted.pnl),
    riskAmount: derived.riskAmount,
    rewardAmount: derived.rewardAmount,
    rrRatio: derived.rrRatio,
    openTime,
    closeTime,
    session: extracted.session || getSession(openTime),
    source: 'screenshot',
    notes: extracted.notes || `Extracted from screenshot: ${req.file.originalname}`,
    setupTag: extracted.setupTag || '',
    screenshotUrl: `/uploads/${encodeURIComponent(req.file.filename)}`
  });

  const evaluation = await evaluateTrade({ account, plan, trade, user: req.user });
  await applyDisciplineEvent({
    traderId: req.user._id, accountId: account._id, eventType: 'TRADE_UPLOADED', category: 'journal',
    pointsAdded: 1, pointsDeducted: 0, description: `Screenshot uploaded and trade ${trade.symbol} logged.`, metadata: { tradeId: trade._id }
  });
  const score = await getOrCreateCurrentScore({ traderId: req.user._id, accountId: account._id });
  await emitNotification({
    recipientId: req.user._id, accountId: account._id, triggerEvent: 'TRADE_UPLOADED', category: 'Journal',
    title: 'Trade logged from screenshot',
    message: `${trade.symbol} ${trade.direction.toUpperCase()} (${trade.lotSize} lots) was logged and evaluated.`,
    priority: evaluation.violations.length ? 'HIGH' : 'LOW',
    metadata: { tradeId: String(trade._id) }
  });

  res.status(201).json({ trade, evaluation, score, extraction: { mode: hasFields ? 'manual+Screenshot' : 'demo_auto_extract', note: hasFields ? 'Used provided fields.' : 'Demo mode: trade fields were auto-extracted (simulated). Connect OCR/MT5 sync for production.' } });
}));

// MT sync webhook (simplified)
router.post('/:accountId/sync-webhook', asyncHandler(async (req, res) => {
  const account = await assertOwnsAccount(req, req.params.accountId);
  const plan = await RiskPlan.findOne({ accountId: account._id, isActive: true });
  const items = Array.isArray(req.body.trades) ? req.body.trades : [req.body];
  const results = [];
  for (const body of items) {
    if (!body || !body.ticket) continue;
    const openTime = body.openTime ? new Date(body.openTime) : new Date();
    const exists = await Trade.findOne({ accountId: account._id, ticket: String(body.ticket), openTime });
    if (exists) { results.push({ ticket: body.ticket, status: 'duplicate' }); continue; }
    const derived = computeDerived(body, account.accountSize);
    const trade = await Trade.create({
      accountId: account._id, userId: req.user._id, ticket: String(body.ticket),
      symbol: (body.symbol || 'EURUSD').toUpperCase(), direction: body.direction === 'sell' ? 'sell' : 'buy',
      lotSize: toNum(body.lotSize, 0.1), openPrice: toNum(body.openPrice), closePrice: toNum(body.closePrice),
      stopLoss: body.stopLoss ? toNum(body.stopLoss) : null, takeProfit: body.takeProfit ? toNum(body.takeProfit) : null,
      pnl: toNum(body.pnl), riskAmount: derived.riskAmount, rewardAmount: derived.rewardAmount, rrRatio: derived.rrRatio,
      openTime, closeTime: body.closeTime ? new Date(body.closeTime) : new Date(), session: getSession(openTime),
      source: 'mt_sync', notes: body.notes || '', setupTag: body.setupTag || ''
    });
    const evaluation = await evaluateTrade({ account, plan, trade, user: req.user });
    results.push({ ticket: body.ticket, status: 'created', tradeId: trade._id, violations: evaluation.violations.length });
  }
  res.status(201).json({ results });
}));

router.get('/:accountId', asyncHandler(async (req, res) => {
  const account = await assertOwnsAccount(req, req.params.accountId);
  const { limit = 100, from, to } = req.query;
  const q = { accountId: account._id };
  if (from || to) q.openTime = {};
  if (from) q.openTime.$gte = new Date(from);
  if (to) q.openTime.$lte = new Date(to);
  const trades = await Trade.find(q).sort({ openTime: -1 }).limit(Math.min(Number(limit) || 100, 500));
  res.json({ trades });
}));

router.get('/:accountId/:tradeId', asyncHandler(async (req, res) => {
  await assertOwnsAccount(req, req.params.accountId);
  const trade = await Trade.findOne({ _id: req.params.tradeId, accountId: req.params.accountId });
  if (!trade) return res.status(404).json({ message: 'Trade not found' });
  res.json({ trade });
}));

export default router;
