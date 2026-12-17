import mongoose from 'mongoose';

const riskPlanSchema = new mongoose.Schema({
  accountId: { type: mongoose.Schema.Types.ObjectId, ref: 'TradingAccount', required: true, index: true },
  riskPerTrade: { type: Number, required: true }, // percent
  riskPerDay: { type: Number, required: true }, // percent
  maxTradesPerDay: { type: Number, required: true },
  maxLotSize: { type: Number, default: 10 },
  maxOpenPositions: { type: Number, default: 5 },
  allowedSessions: { type: [String], default: ['London', 'New York'] },
  allowedTradingHours: { start: { type: String, default: '00:00' }, end: { type: String, default: '23:59' } },
  maxConsecutiveLosses: { type: Number, default: 3 },
  minimumRR: { type: Number, default: 1 },
  weekendHoldingAllowed: { type: Boolean, default: false },
  newsTradingAllowed: { type: Boolean, default: true },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

export default mongoose.model('RiskPlan', riskPlanSchema);
