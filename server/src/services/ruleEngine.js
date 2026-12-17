import RuleViolation from '../models/RuleViolation.js';
import RuleWarning from '../models/RuleWarning.js';
import Trade from '../models/Trade.js';
import { applyDisciplineEvent } from './disciplineService.js';
import { emitNotification } from './notificationService.js';
import { dayBounds, isWithinTradingHours, getSession } from '../utils/scoring.js';

function pct(n) { return Number(n || 0); }

async function getDayStats(accountId, when) {
  const { start, end } = dayBounds(when);
  const trades = await Trade.find({ accountId, openTime: { $gte: start, $lte: end } }).sort({ openTime: 1 });
  const totalPnl = trades.reduce((s, t) => s + (t.pnl || 0), 0);
  const totalRisk = trades.reduce((s, t) => s + Math.abs(t.riskAmount || 0), 0);
  let consecLosses = 0;
  for (let i = trades.length - 1; i >= 0; i--) {
    if (trades[i].pnl < 0) consecLosses++; else break;
  }
  return { trades, totalPnl, totalRisk, consecLosses };
}

function severityForRatio(ratio) {
  if (ratio >= 1.5) return 'CRITICAL';
  if (ratio >= 1.2) return 'HIGH';
  if (ratio > 1) return 'MEDIUM';
  return 'LOW';
}

export async function evaluateTrade({ account, plan, trade, user }) {
  const violations = [];
  const warnings = [];
  const events = [];
  const notifications = [];
  const traderId = user._id;
  const accountId = account._id;

  const day = await getDayStats(accountId, new Date(trade.openTime));
  const accountBalanceBase = account.accountSize || 1;
  const tradeRiskPct = (Math.abs(trade.riskAmount || 0) / accountBalanceBase) * 100;
  const dayRiskPct = (day.totalRisk / accountBalanceBase) * 100;
  const dayLossPct = day.totalPnl < 0 ? (Math.abs(day.totalPnl) / accountBalanceBase) * 100 : 0;
  const tradesCountToday = day.trades.length;

  async function recordViolation({ violationType, severity, currentValue, allowedValue, description, category, disciplineImpact, eventType, deductPoints }) {
    const v = await RuleViolation.create({
      traderId, accountId, tradeId: trade._id, ruleId: null, violationType, severity,
      currentValue, allowedValue, description, disciplineImpact: deductPoints, category, status: 'open'
    });
    violations.push(v);
    const ev = await applyDisciplineEvent({
      traderId, accountId, eventType, category, pointsDeducted: deductPoints,
      description, metadata: { tradeId: trade._id, violationId: v._id, symbol: trade.symbol, currentValue, allowedValue }
    });
    events.push(ev.event);
    const notif = await emitNotification({
      recipientId: traderId, accountId,
      triggerEvent: eventType,
      category: category === 'risk' ? 'Compliance' : (category === 'emotional' ? 'Risk' : 'Compliance'),
      title: `Rule violation: ${violationType.replace(/_/g, ' ')}`,
      message: description,
      priority: severity === 'CRITICAL' || severity === 'HIGH' ? 'HIGH' : 'MEDIUM',
      metadata: { tradeId: String(trade._id), symbol: trade.symbol, currentValue, allowedValue }
    });
    notifications.push(notif);
    if (eventType === 'REVENGE_TRADING') {
      notifications.push(await emitNotification({
        recipientId: traderId, accountId, triggerEvent: 'REVENGE_TRADING_DETECTED', category: 'Risk',
        title: 'Revenge trading detected',
        message: `A trade was opened too soon after a loss on ${trade.symbol}. Step away and reset.`,
        priority: 'CRITICAL', metadata: { tradeId: String(trade._id) }
      }));
    }
    return v;
  }

  async function recordWarning({ warningType, warningLevel, currentValue, thresholdValue, message, triggerEvent, priority = 'HIGH' }) {
    const w = await RuleWarning.create({ traderId, accountId, warningType, ruleId: null, warningLevel, currentValue, thresholdValue, message });
    warnings.push(w);
    notifications.push(await emitNotification({
      recipientId: traderId, accountId, triggerEvent, category: 'Risk',
      title: `Risk warning: ${warningType.replace(/_/g, ' ')}`,
      message, priority, metadata: { currentValue, thresholdValue }
    }));
  }

  // RISK: per trade
  if (plan && pct(plan.riskPerTrade) > 0) {
    const limit = pct(plan.riskPerTrade);
    if (tradeRiskPct > limit) {
      await recordViolation({
        violationType: 'RISK_PER_TRADE_EXCEEDED', severity: severityForRatio(tradeRiskPct / limit),
        currentValue: Number(tradeRiskPct.toFixed(2)), allowedValue: limit,
        description: `Risk per trade was ${tradeRiskPct.toFixed(2)}% but your plan allows ${limit}% on ${trade.symbol}.`,
        category: 'risk', disciplineImpact: 10, eventType: 'RISK_VIOLATION', deductPoints: 10
      });
    } else if (tradeRiskPct > 0) {
      events.push((await applyDisciplineEvent({
        traderId, accountId, eventType: 'RISK_COMPLIANCE', category: 'risk', pointsAdded: 0, pointsDeducted: 0,
        description: `Trade ${trade.symbol} respected per-trade risk (${tradeRiskPct.toFixed(2)}% <= ${limit}%).`,
        metadata: { tradeId: trade._id }
      })).event);
    }
  }

  // RISK: daily risk
  if (plan && pct(plan.riskPerDay) > 0) {
    const limit = pct(plan.riskPerDay);
    const ratio = dayRiskPct / limit;
    if (ratio >= 1) {
      await recordViolation({
        violationType: 'DAILY_RISK_EXCEEDED', severity: severityForRatio(ratio),
        currentValue: Number(dayRiskPct.toFixed(2)), allowedValue: limit,
        description: `Daily risk used is ${dayRiskPct.toFixed(2)}% which exceeds your ${limit}% daily limit.`,
        category: 'risk', disciplineImpact: 20, eventType: 'DAILY_RISK_EXCEEDED', deductPoints: 20
      });
    } else if (ratio >= 0.9) {
      await recordWarning({ warningType: 'DAILY_RISK_90_PERCENT', warningLevel: 'CRITICAL', currentValue: Number(dayRiskPct.toFixed(2)), thresholdValue: limit, message: `You have used ${dayRiskPct.toFixed(1)}% of your ${limit}% daily risk limit. Stop trading for the day.`, triggerEvent: 'DAILY_RISK_90_PERCENT', priority: 'CRITICAL' });
    } else if (ratio >= 0.75) {
      await recordWarning({ warningType: 'DAILY_RISK_75_PERCENT', warningLevel: 'DANGER', currentValue: Number(dayRiskPct.toFixed(2)), thresholdValue: limit, message: `You have used ${dayRiskPct.toFixed(1)}% of your ${limit}% daily risk limit. Be cautious.`, triggerEvent: 'DAILY_RISK_75_PERCENT', priority: 'HIGH' });
    }
  }

  // FREQUENCY: max trades per day
  if (plan && pct(plan.maxTradesPerDay) > 0 && tradesCountToday > pct(plan.maxTradesPerDay)) {
    const overBy = tradesCountToday - pct(plan.maxTradesPerDay);
    const deduct = Math.min(20, 2 * overBy);
    await recordViolation({
      violationType: 'MAX_TRADES_PER_DAY_EXCEEDED', severity: overBy >= 3 ? 'HIGH' : 'MEDIUM',
      currentValue: tradesCountToday, allowedValue: pct(plan.maxTradesPerDay),
      description: `You took ${tradesCountToday} trades today, exceeding your max of ${plan.maxTradesPerDay} (over by ${overBy}).`,
      category: 'emotional', disciplineImpact: deduct, eventType: 'OVERTRADING', deductPoints: deduct
    });
  }

  // POSITION: max lot size
  if (plan && pct(plan.maxLotSize) > 0 && pct(trade.lotSize) > pct(plan.maxLotSize)) {
    await recordViolation({
      violationType: 'MAX_LOT_SIZE_EXCEEDED', severity: 'HIGH',
      currentValue: trade.lotSize, allowedValue: plan.maxLotSize,
      description: `Lot size ${trade.lotSize} exceeds max allowed ${plan.maxLotSize}.`,
      category: 'risk', disciplineImpact: 5, eventType: 'RISK_VIOLATION', deductPoints: 5
    });
  }

  // SESSION / HOURS
  if (plan) {
    const tradeTime = new Date(trade.openTime);
    const session = getSession(tradeTime);
    const allowedSessions = (plan.allowedSessions || []).map((s) => s.toLowerCase());
    const sessionOk = allowedSessions.length === 0 || allowedSessions.some((s) => session.toLowerCase().includes(s) || s.includes(session.toLowerCase()));
    const hoursOk = isWithinTradingHours(tradeTime, plan.allowedTradingHours);
    if (!sessionOk || !hoursOk) {
      await recordViolation({
        violationType: 'SESSION_VIOLATION', severity: 'LOW',
        currentValue: session, allowedValue: (plan.allowedSessions || []).join(', ') || 'Any',
        description: `Trade on ${trade.symbol} was taken during ${session} / ${tradeTime.toISOString().slice(11, 16)} UTC, outside your allowed session/hours.`,
        category: 'execution', disciplineImpact: 3, eventType: 'SESSION_VIOLATION', deductPoints: 3
      });
    } else {
      events.push((await applyDisciplineEvent({
        traderId, accountId, eventType: 'SESSION_COMPLIANCE', category: 'execution', pointsAdded: 0, pointsDeducted: 0,
        description: `Trade ${trade.symbol} was within allowed session/hours.`, metadata: { tradeId: trade._id }
      })).event);
    }
  }

  // STRATEGY: minimum RR
  if (plan && pct(plan.minimumRR) > 0 && trade.rrRatio > 0 && trade.rrRatio < pct(plan.minimumRR)) {
    await recordViolation({
      violationType: 'LOW_RR_SETUP', severity: 'LOW',
      currentValue: Number(trade.rrRatio.toFixed(2)), allowedValue: plan.minimumRR,
      description: `Trade RR ${trade.rrRatio.toFixed(2)} is below your minimum RR of ${plan.minimumRR}.`,
      category: 'execution', disciplineImpact: 5, eventType: 'LOW_RR_SETUP', deductPoints: 5
    });
  }

  // EMOTIONAL: revenge trading
  const prevLoss = [...day.trades].reverse().find((t) => String(t._id) !== String(trade._id) && t.pnl < 0 && new Date(t.closeTime) < new Date(trade.openTime));
  if (prevLoss) {
    const minsSinceLoss = (new Date(trade.openTime) - new Date(prevLoss.closeTime)) / 60000;
    if (minsSinceLoss >= 0 && minsSinceLoss <= 20 && pct(trade.lotSize) >= pct(prevLoss.lotSize)) {
      await recordViolation({
        violationType: 'REVENGE_TRADING', severity: 'CRITICAL',
        currentValue: `${minsSinceLoss.toFixed(0)} min after loss, lot ${trade.lotSize}`, allowedValue: '>=20 min cooldown / reduced size',
        description: `Possible revenge trading: ${trade.symbol} opened ${minsSinceLoss.toFixed(0)} min after a loss with equal/larger lot size.`,
        category: 'emotional', disciplineImpact: 15, eventType: 'REVENGE_TRADING', deductPoints: 15
      });
    }
  }

  // EMOTIONAL: consecutive losses
  if (plan && pct(plan.maxConsecutiveLosses) > 0 && day.consecLosses >= pct(plan.maxConsecutiveLosses)) {
    if (day.consecLosses > pct(plan.maxConsecutiveLosses) || (day.consecLosses === pct(plan.maxConsecutiveLosses) && trade.pnl < 0)) {
      await recordViolation({
        violationType: 'CONSECUTIVE_LOSS_TRADING', severity: 'HIGH',
        currentValue: day.consecLosses, allowedValue: plan.maxConsecutiveLosses,
        description: `You reached ${day.consecLosses} consecutive losses (limit ${plan.maxConsecutiveLosses}). You should stop trading for the session.`,
        category: 'emotional', disciplineImpact: 15, eventType: 'CONSECUTIVE_LOSS_TRADING', deductPoints: 15
      });
      await emitNotification({
        recipientId: traderId, accountId, triggerEvent: '3_CONSECUTIVE_LOSSES', category: 'Risk',
        title: 'Consecutive loss limit reached',
        message: `You have ${day.consecLosses} consecutive losses. Trading after this point is blocked by your plan's guidance.`,
        priority: 'HIGH', metadata: { consecLosses: day.consecLosses }
      });
    }
  }

  // PROP RULES
  if (account.accountType === 'Prop Challenge' || account.accountType === 'Funded') {
    const pr = account.propRules || {};
    if (pct(pr.dailyDrawdown) > 0) {
      const ratio = dayLossPct / pct(pr.dailyDrawdown);
      if (ratio >= 1) {
        await recordViolation({
          violationType: 'PROP_DAILY_DRAWDOWN_EXCEEDED', severity: 'CRITICAL',
          currentValue: Number(dayLossPct.toFixed(2)), allowedValue: pr.dailyDrawdown,
          description: `Daily drawdown ${dayLossPct.toFixed(2)}% exceeded prop firm limit ${pr.dailyDrawdown}%.`,
          category: 'risk', disciplineImpact: 20, eventType: 'DAILY_RISK_EXCEEDED', deductPoints: 20
        });
      } else if (ratio >= 0.9) {
        await recordWarning({ warningType: 'PROP_DRAWDOWN_90_PERCENT', warningLevel: 'CRITICAL', currentValue: Number(dayLossPct.toFixed(2)), thresholdValue: pr.dailyDrawdown, message: `Prop daily drawdown at ${dayLossPct.toFixed(1)}% of ${pr.dailyDrawdown}% limit. STOP trading.`, triggerEvent: 'PROP_DRAWDOWN_90_PERCENT', priority: 'CRITICAL' });
      } else if (ratio >= 0.75) {
        await recordWarning({ warningType: 'PROP_DRAWDOWN_75_PERCENT', warningLevel: 'DANGER', currentValue: Number(dayLossPct.toFixed(2)), thresholdValue: pr.dailyDrawdown, message: `Prop daily drawdown at ${dayLossPct.toFixed(1)}% of ${pr.dailyDrawdown}% limit.`, triggerEvent: 'PROP_DRAWDOWN_75_PERCENT', priority: 'HIGH' });
      }
    }
    if (pct(pr.overallDrawdown) > 0) {
      const allTrades = await Trade.find({ accountId });
      const totalPnl = allTrades.reduce((s, t) => s + (t.pnl || 0), 0);
      const overallLossPct = totalPnl < 0 ? (Math.abs(totalPnl) / accountBalanceBase) * 100 : 0;
      const ratio = overallLossPct / pct(pr.overallDrawdown);
      if (ratio >= 1) {
        await recordViolation({
          violationType: 'PROP_OVERALL_DRAWDOWN_EXCEEDED', severity: 'CRITICAL',
          currentValue: Number(overallLossPct.toFixed(2)), allowedValue: pr.overallDrawdown,
          description: `Overall drawdown ${overallLossPct.toFixed(2)}% exceeded prop firm limit ${pr.overallDrawdown}%.`,
          category: 'risk', disciplineImpact: 20, eventType: 'DAILY_RISK_EXCEEDED', deductPoints: 20
        });
      } else if (ratio >= 0.9) {
        await recordWarning({ warningType: 'PROP_OVERALL_DRAWDOWN_90_PERCENT', warningLevel: 'CRITICAL', currentValue: Number(overallLossPct.toFixed(2)), thresholdValue: pr.overallDrawdown, message: `Overall prop drawdown at ${overallLossPct.toFixed(1)}% of ${pr.overallDrawdown}% limit.`, triggerEvent: 'PROP_DRAWDOWN_90_PERCENT', priority: 'CRITICAL' });
      } else if (ratio >= 0.75) {
        await recordWarning({ warningType: 'PROP_OVERALL_DRAWDOWN_75_PERCENT', warningLevel: 'DANGER', currentValue: Number(overallLossPct.toFixed(2)), thresholdValue: pr.overallDrawdown, message: `Overall prop drawdown at ${overallLossPct.toFixed(1)}% of ${pr.overallDrawdown}% limit.`, triggerEvent: 'PROP_DRAWDOWN_75_PERCENT', priority: 'HIGH' });
      }
    }
  }

  return {
    violations,
    warnings,
    eventsCount: events.length,
    notificationsCount: notifications.length,
    dayStats: { tradesCountToday, dayRiskPct: Number(dayRiskPct.toFixed(2)), dayLossPct: Number(dayLossPct.toFixed(2)), consecLosses: day.consecLosses }
  };
}
