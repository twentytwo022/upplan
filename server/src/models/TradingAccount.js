import mongoose from 'mongoose';

const tradingAccountSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  accountName: { type: String, required: true },
  broker: { type: String, default: 'Other' },
  platform: { type: String, default: 'MT5' },
  accountType: { type: String, enum: ['Personal', 'Prop Challenge', 'Funded', 'Demo'], default: 'Personal' },
  accountSize: { type: Number, required: true },
  accountNumber: { type: String, default: '' },
  loggingMethod: { type: String, enum: ['screenshot', 'mt_sync'], default: 'screenshot' },
  currency: { type: String, default: 'USD' },
  isActive: { type: Boolean, default: false },
  // Prop firm rule inputs
  propRules: {
    dailyDrawdown: { type: Number, default: null },
    overallDrawdown: { type: Number, default: null },
    profitTarget: { type: Number, default: null },
    maxTradingDays: { type: Number, default: null },
    minTradingDays: { type: Number, default: null }
  }
}, { timestamps: true });

export default mongoose.model('TradingAccount', tradingAccountSchema);
