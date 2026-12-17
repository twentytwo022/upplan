import mongoose from 'mongoose';

const tradingRuleSchema = new mongoose.Schema({
  accountId: { type: mongoose.Schema.Types.ObjectId, ref: 'TradingAccount', required: true, index: true },
  ruleType: { type: String, required: true },
  ruleName: { type: String, required: true },
  value: { type: mongoose.Schema.Types.Mixed, default: null },
  ruleSource: { type: String, enum: ['personal', 'prop_firm'], default: 'personal' },
  isActive: { type: Boolean, default: true },
  severity: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'], default: 'MEDIUM' }
}, { timestamps: true });

export default mongoose.model('TradingRule', tradingRuleSchema);
