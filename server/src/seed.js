import bcrypt from 'bcryptjs';
import User from './models/User.js';
import TradingAccount from './models/TradingAccount.js';
import RiskPlan from './models/RiskPlan.js';
import Trade from './models/Trade.js';
import RuleViolation from './models/RuleViolation.js';
import RuleWarning from './models/RuleWarning.js';
import DisciplineScore from './models/DisciplineScore.js';
import DisciplineEvent from './models/DisciplineEvent.js';
import Notification from './models/Notification.js';
import Subscription from './models/Subscription.js';
import ChatRoom from './models/ChatRoom.js';
import Message from './models/Message.js';
import NotificationRule from './models/NotificationRule.js';
import NotificationTemplate from './models/NotificationTemplate.js';
import { calcOverallScore, statusForScore, startOfWeek, endOfWeek } from './utils/scoring.js';

const DEMO_EMAIL = 'demo@upplan.app';
const DEMO_PASSWORD = 'Demo1234!';

function rand(min, max) { return min + Math.random() * (max - min); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function round(n, d = 2) { return Number(Number(n).toFixed(d)); }

async function seedNotificationDefaults() {
  const defaults = [
    { triggerEvent: 'SESSION_END_NO_UPLOAD', delayMinutes: 15, priority: 'MEDIUM', category: 'Journal', title: 'Trade upload reminder', body: 'You had trades today but no upload yet. Log them within the SLA to protect your Journal Discipline.' },
    { triggerEvent: 'DAILY_RISK_75_PERCENT', delayMinutes: 0, priority: 'HIGH', category: 'Risk', title: '75% of daily risk used', body: 'You have used {{currentValue}} of {{thresholdValue}} daily risk. Slow down.' },
    { triggerEvent: 'DAILY_RISK_90_PERCENT', delayMinutes: 0, priority: 'CRITICAL', category: 'Risk', title: '90% of daily risk used', body: 'You have used {{currentValue}} of {{thresholdValue}} daily risk. Stop trading for the day.' },
    { triggerEvent: 'REVENGE_TRADING_DETECTED', delayMinutes: 0, priority: 'CRITICAL', category: 'Risk', title: 'Revenge trading detected', body: 'A new trade was opened immediately after a loss with increased size. Take a 20-minute cooldown.' },
    { triggerEvent: 'DISCIPLINE_SCORE_BELOW_70', delayMinutes: 0, priority: 'HIGH', category: 'Discipline', title: 'Discipline score warning', body: 'Your discipline score dropped below 70. Review your recent violations.' },
    { triggerEvent: 'DISCIPLINE_SCORE_BELOW_60', delayMinutes: 0, priority: 'CRITICAL', category: 'Discipline', title: 'Critical discipline status', body: 'Your discipline score is critical. Pause trading and complete your correction review.' },
    { triggerEvent: '3_CONSECUTIVE_LOSSES', delayMinutes: 0, priority: 'HIGH', category: 'Risk', title: 'Three consecutive losses', body: 'You hit 3 consecutive losses. Stop trading for the session.' },
    { triggerEvent: 'PROP_DRAWDOWN_75_PERCENT', delayMinutes: 0, priority: 'HIGH', category: 'Risk', title: 'Prop drawdown warning', body: 'Drawdown at {{currentValue}} of {{thresholdValue}} limit.' },
    { triggerEvent: 'PROP_DRAWDOWN_90_PERCENT', delayMinutes: 0, priority: 'CRITICAL', category: 'Risk', title: 'Prop drawdown critical', body: 'Drawdown at {{currentValue}} of {{thresholdValue}} limit. STOP.' },
    { triggerEvent: 'WEEKLY_REPORT_READY', delayMinutes: 0, priority: 'LOW', category: 'Performance', title: 'Weekly report ready', body: 'Your weekly performance report is ready to review.' },
    { triggerEvent: 'DAILY_BRIEFING', delayMinutes: 0, priority: 'LOW', category: 'AI Coach', title: 'Daily discipline briefing', body: 'Review your plan: risk per trade, max trades, session rules. Trade the plan, not the mood.' }
  ];

  for (const d of defaults) {
    let template = await NotificationTemplate.findOne({ templateName: d.triggerEvent });
    if (!template) {
      template = await NotificationTemplate.create({
        templateName: d.triggerEvent,
        category: d.category,
        title: d.title,
        body: d.body,
        variables: ['currentValue', 'thresholdValue', 'symbol'],
        isActive: true
      });
    }
    let rule = await NotificationRule.findOne({ triggerEvent: d.triggerEvent });
    if (!rule) {
      await NotificationRule.create({
        triggerEvent: d.triggerEvent,
        delayMinutes: d.delayMinutes,
        notificationTemplateId: template._id,
        priority: d.priority,
        channel: ['in_app'],
        isActive: true
      });
    }
  }
}

export async function seedDemo() {
  try {
    // Default notification templates/rules
    await seedNotificationDefaults();

    const existingDemo = await User.findOne({ email: DEMO_EMAIL });
    if (!existingDemo) {
      const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
      const trader = await User.create({
        username: 'demo_trader',
        email: DEMO_EMAIL,
        password: hash,
        fullName: 'Alex Demo',
        country: 'United States',
        role: 'trader',
        isVerified: true,
        verificationToken: null,
        subscriptionPlan: 'pro',
        timezone: 'UTC'
      });
      await Subscription.create({ userId: trader._id, plan: 'pro', amount: 49, status: 'active', startDate: new Date() });

      const manager = await User.create({
        username: 'demo_manager',
        email: 'manager@upplan.app',
        password: hash,
        fullName: 'Morgan Coach',
        country: 'United Kingdom',
        role: 'manager',
        isVerified: true,
        verificationToken: null,
        subscriptionPlan: 'pro'
      });
      const admin = await User.create({
        username: 'demo_admin',
        email: 'admin@upplan.app',
        password: hash,
        fullName: 'Upplan Admin',
        country: 'Global',
        role: 'admin',
        isVerified: true,
        verificationToken: null,
        subscriptionPlan: 'pro'
      });

      const account = await TradingAccount.create({
        userId: trader._id,
        accountName: 'FTMO Challenge — 100K',
        broker: 'MetaTrader 5',
        platform: 'MT5',
        accountType: 'Prop Challenge',
        accountSize: 100000,
        accountNumber: 'DEMO-883201',
        loggingMethod: 'screenshot',
        currency: 'USD',
        isActive: true,
        propRules: {
          dailyDrawdown: 5,
          overallDrawdown: 10,
          profitTarget: 10,
          maxTradingDays: 30,
          minTradingDays: 5
        }
      });

      const personal = await TradingAccount.create({
        userId: trader._id,
        accountName: 'Personal Growth Account',
        broker: 'MetaTrader 5',
        platform: 'MT5',
        accountType: 'Personal',
        accountSize: 10000,
        accountNumber: 'DEMO-10001',
        loggingMethod: 'screenshot',
        currency: 'USD',
        isActive: true
      });

      await RiskPlan.create({
        accountId: account._id,
        riskPerTrade: 1,
        riskPerDay: 3,
        maxTradesPerDay: 5,
        maxLotSize: 2,
        maxOpenPositions: 3,
        allowedSessions: ['London', 'New York'],
        allowedTradingHours: { start: '07:00', end: '21:00' },
        maxConsecutiveLosses: 3,
        minimumRR: 1.5,
        weekendHoldingAllowed: false,
        newsTradingAllowed: true,
        isActive: true
      });
      await RiskPlan.create({
        accountId: personal._id,
        riskPerTrade: 1,
        riskPerDay: 3,
        maxTradesPerDay: 4,
        maxLotSize: 1,
        maxOpenPositions: 2,
        allowedSessions: ['London', 'New York'],
        allowedTradingHours: { start: '00:00', end: '23:59' },
        maxConsecutiveLosses: 3,
        minimumRR: 1.5,
        isActive: true
      });

      // Seed ~30 trades over last 7 days for the prop account
      const symbols = ['EURUSD', 'GBPUSD', 'XAUUSD', 'NAS100', 'US30'];
      const tradeDocs = [];
      const now = Date.now();
      for (let i = 0; i < 30; i++) {
        const daysAgo = Math.floor(i / 5);
        const d = new Date(now - daysAgo * 86400000 - Math.floor(rand(0, 8)) * 3600000);
        const openTime = d;
        const closeTime = new Date(d.getTime() + Math.floor(rand(5, 60)) * 60000);
        const sym = pick(symbols);
        const direction = Math.random() > 0.45 ? 'buy' : 'sell';
        const lotSize = round(pick([0.1, 0.2, 0.3, 0.5, 1]), 2);
        const isWin = Math.random() > 0.48;
        const accountSize = account.accountSize;
        const pnl = round((isWin ? 1 : -1) * accountSize * rand(0.003, 0.012), 2);
        const riskAmount = round(accountSize * 0.008, 2);
        const rewardAmount = round(Math.abs(pnl), 2);
        const rrRatio = round(riskAmount ? Math.abs(pnl) / riskAmount : 1, 2);
        const openPx = sym === 'XAUUSD' ? round(rand(2320, 2400), 2) : sym === 'NAS100' || sym === 'US30' ? round(rand(17000, 19500), 2) : round(rand(1.05, 1.25), 5);
        const closePx = round(openPx + (direction === 'buy' ? (isWin ? 1 : -1) : (isWin ? -1 : 1)) * openPx * 0.003, sym === 'XAUUSD' || sym === 'NAS100' || sym === 'US30' ? 2 : 5);
        tradeDocs.push({
          accountId: account._id,
          userId: trader._id,
          ticket: 'DEMO-' + String(10001 + i),
          symbol: sym,
          direction,
          lotSize,
          openPrice: openPx,
          closePrice: closePx,
          stopLoss: round(openPx + (direction === 'buy' ? -openPx * 0.005 : openPx * 0.005), 5),
          takeProfit: round(openPx + (direction === 'buy' ? openPx * 0.01 : -openPx * 0.01), 5),
          pnl,
          riskAmount,
          rewardAmount,
          rrRatio,
          openTime,
          closeTime,
          session: pick(['London', 'New York', 'London/New York Overlap', 'Off-hours']),
          source: 'screenshot',
          notes: i % 6 === 0 ? 'Felt rushed after the previous loss — needs review.' : 'Followed setup rules.',
          setupTag: i % 4 === 0 ? 'Breakout' : 'Pullback'
        });
      }
      await Trade.insertMany(tradeDocs, { ordered: false }).catch(() => {});

      // Seed some violations and a warning
      const firstTrades = await Trade.find({ accountId: account._id }).sort({ openTime: 1 }).limit(5);
      if (firstTrades.length >= 3) {
        await RuleViolation.create({
          traderId: trader._id, accountId: account._id, tradeId: firstTrades[0]._id,
          violationType: 'RISK_PER_TRADE_EXCEEDED', severity: 'HIGH', currentValue: 1.4, allowedValue: 1,
          description: 'Risked 1.4% on EURUSD while plan allows 1.0% per trade.',
          disciplineImpact: 10, category: 'risk', status: 'open'
        });
        await RuleViolation.create({
          traderId: trader._id, accountId: account._id, tradeId: firstTrades[2]._id,
          violationType: 'REVENGE_TRADING', severity: 'CRITICAL', currentValue: '8 min after loss', allowedValue: '>=20 min cooldown',
          description: 'Re-entered 8 minutes after a loss with a larger lot size.',
          disciplineImpact: 15, category: 'emotional', status: 'open'
        });
        await RuleViolation.create({
          traderId: trader._id, accountId: account._id, tradeId: firstTrades[4]._id,
          violationType: 'SESSION_VIOLATION', severity: 'LOW', currentValue: 'Off-hours', allowedValue: 'London, New York',
          description: 'Trade opened outside the allowed London/New York session.',
          disciplineImpact: 3, category: 'execution', status: 'open'
        });
        await RuleWarning.create({
          traderId: trader._id, accountId: account._id, warningType: 'DAILY_RISK_75_PERCENT',
          warningLevel: 'DANGER', currentValue: 2.3, thresholdValue: 3,
          message: 'Daily risk usage reached 2.3% of the 3.0% limit.'
        });
      }

      // Seed current-week discipline score with realistic deductions
      const ws = startOfWeek(new Date());
      const we = endOfWeek(ws);
      let ds = await DisciplineScore.findOne({ accountId: account._id, weekStartDate: ws });
      if (!ds) {
        ds = await DisciplineScore.create({
          traderId: trader._id, accountId: account._id, weekStartDate: ws, weekEndDate: we,
          riskScore: 68, executionScore: 88, journalScore: 96, consistencyScore: 90, emotionalScore: 72
        });
        ds.overallScore = calcOverallScore(ds);
        ds.status = statusForScore(ds.overallScore);
        await ds.save();
      }

      // Seed prior weeks for trend
      for (let w = 1; w <= 4; w++) {
        const s = startOfWeek(new Date(Date.now() - w * 7 * 86400000));
        const e = endOfWeek(s);
        const exists = await DisciplineScore.findOne({ accountId: account._id, weekStartDate: s });
        if (!exists) {
          const d = await DisciplineScore.create({
            traderId: trader._id, accountId: account._id, weekStartDate: s, weekEndDate: e,
            riskScore: round(rand(72, 96), 0), executionScore: round(rand(78, 98), 0), journalScore: round(rand(80, 100), 0),
            consistencyScore: round(rand(75, 98), 0), emotionalScore: round(rand(68, 95), 0)
          });
          d.overallScore = calcOverallScore(d);
          d.status = statusForScore(d.overallScore);
          await d.save();
        }
      }

      // Seed discipline events
      await DisciplineEvent.create({
        traderId: trader._id, accountId: account._id, eventType: 'REVENGE_TRADING', category: 'emotional',
        pointsDeducted: 15, description: 'Re-entered too quickly after a loss on XAUUSD.',
        metadata: { symbol: 'XAUUSD' }
      });
      await DisciplineEvent.create({
        traderId: trader._id, accountId: account._id, eventType: 'RISK_VIOLATION', category: 'risk',
        pointsDeducted: 10, description: 'Exceeded 1% per-trade risk on EURUSD.',
        metadata: { symbol: 'EURUSD' }
      });
      await DisciplineEvent.create({
        traderId: trader._id, accountId: account._id, eventType: 'DAILY_REVIEW_COMPLETED', category: 'journal',
        pointsAdded: 2, description: 'Completed the daily journal review.'
      });

      // Notifications
      await Notification.create({
        recipientId: trader._id, accountId: account._id, notificationType: 'REVENGE_TRADING_DETECTED',
        category: 'Risk', title: 'Revenge trading detected',
        message: 'You re-entered 8 minutes after a loss with a larger lot size. Take a 20-minute cooldown.',
        priority: 'CRITICAL', deliveryChannel: ['in_app'], status: 'sent', sentAt: new Date(Date.now() - 3600000)
      });
      await Notification.create({
        recipientId: trader._id, accountId: account._id, notificationType: 'DAILY_RISK_75_PERCENT',
        category: 'Risk', title: '75% of daily risk used',
        message: 'Daily risk usage reached 2.3% of the 3.0% limit. Slow down.',
        priority: 'HIGH', deliveryChannel: ['in_app'], status: 'sent', sentAt: new Date(Date.now() - 7200000)
      });
      await Notification.create({
        recipientId: trader._id, accountId: account._id, notificationType: 'WEEKLY_REPORT_READY',
        category: 'Performance', title: 'Weekly report ready',
        message: 'Your weekly performance report is ready.',
        priority: 'LOW', deliveryChannel: ['in_app'], status: 'sent', sentAt: new Date(Date.now() - 86400000)
      });

      // Chat rooms + seeded messages
      const aiRoom = await ChatRoom.create({ traderId: trader._id, managerId: null, type: 'ai' });
      await Message.create({ roomId: aiRoom._id, senderId: null, senderRole: 'ai', text: "Hey Alex — I'm your Upplan AI coach. I noticed a revenge-trading flag this week. Want a quick reset plan?", isRead: false });
      const mgrRoom = await ChatRoom.create({ traderId: trader._id, managerId: manager._id, type: 'manager' });
      await Message.create({ roomId: mgrRoom._id, senderId: manager._id, senderRole: 'manager', text: 'Hi Alex, I reviewed your week. Risk discipline is the main drag — let us keep size consistent after losses.', isRead: false });
      const { default: ManagerAssignment } = await import('./models/ManagerAssignment.js');
      await ManagerAssignment.create({ managerId: manager._id, traderId: trader._id, accountId: account._id, status: 'active', payoutRate: 99, startDate: new Date() });

      console.log('Demo data seeded (trader / manager / admin).');
    } else {
      // Ensure demo user has pro plan for full demo experience
      if (existingDemo.subscriptionPlan !== 'pro') {
        existingDemo.subscriptionPlan = 'pro';
        await existingDemo.save();
      }
      console.log('Demo data already present.');
    }

    console.log(`Demo login: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
  } catch (err) {
    console.warn('Seed skipped/failed (non-fatal):', err.message);
  }
}
