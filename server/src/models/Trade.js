import mongoose from 'mongoose';

const tradeSchema = new mongoose.Schema({
  accountId: { type: mongoose.Schema.Types.ObjectId, ref: 'TradingAccount', required: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  ticket: { type: String, required: true },
  symbol: { type: String, required: true },
  direction: { type: String, enum: ['buy', 'sell'], required: true },
  lotSize: { type: Number, required: true },
  openPrice: { type: Number, required: true },
  closePrice: { type: Number, required: true },
  stopLoss: { type: Number, default: null },
  takeProfit: { type: Number, default: null },
  pnl: { type: Number, required: true },
  riskAmount: { type: Number, default: 0 },
  rewardAmount: { type: Number, default: 0 },
  rrRatio: { type: Number, default: 0 },
  openTime: { type: Date, required: true },
  closeTime: { type: Date, required: true },
  session: { type: String, default: 'Unknown' },
  source: { type: String, enum: ['screenshot', 'mt_sync', 'manual'], default: 'screenshot' },
  notes: { type: String, default: '' },
  setupTag: { type: String, default: '' },
  screenshotUrl: { type: String, default: '' }
}, { timestamps: true });

tradeSchema.index({ accountId: 1, ticket: 1, openTime: 1 }, { unique: true });

export default mongoose.model('Trade', tradeSchema);
