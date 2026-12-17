import mongoose from 'mongoose';

const ruleWarningSchema = new mongoose.Schema({
  traderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  accountId: { type: mongoose.Schema.Types.ObjectId, ref: 'TradingAccount', required: true, index: true },
  warningType: { type: String, required: true },
  ruleId: { type: mongoose.Schema.Types.ObjectId, ref: 'TradingRule', default: null },
  warningLevel: { type: String, enum: ['INFO', 'WARNING', 'DANGER', 'CRITICAL'], default: 'WARNING' },
  currentValue: { type: mongoose.Schema.Types.Mixed, default: null },
  thresholdValue: { type: mongoose.Schema.Types.Mixed, default: null },
  message: { type: String, required: true }
}, { timestamps: true });

export default mongoose.model('RuleWarning', ruleWarningSchema);
