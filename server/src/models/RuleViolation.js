import mongoose from 'mongoose';

const ruleViolationSchema = new mongoose.Schema({
  traderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  accountId: { type: mongoose.Schema.Types.ObjectId, ref: 'TradingAccount', required: true, index: true },
  tradeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Trade', default: null },
  ruleId: { type: mongoose.Schema.Types.ObjectId, ref: 'TradingRule', default: null },
  violationType: { type: String, required: true },
  severity: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'], default: 'MEDIUM' },
  currentValue: { type: mongoose.Schema.Types.Mixed, default: null },
  allowedValue: { type: mongoose.Schema.Types.Mixed, default: null },
  description: { type: String, required: true },
  disciplineImpact: { type: Number, default: 0 }, // points deducted in affected category
  category: { type: String, default: 'risk' },
  status: { type: String, enum: ['open', 'disputed', 'annulled'], default: 'open' }
}, { timestamps: true });

export default mongoose.model('RuleViolation', ruleViolationSchema);
