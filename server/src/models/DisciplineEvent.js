import mongoose from 'mongoose';

const disciplineEventSchema = new mongoose.Schema({
  traderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  accountId: { type: mongoose.Schema.Types.ObjectId, ref: 'TradingAccount', required: true, index: true },
  eventType: { type: String, required: true },
  category: { type: String, enum: ['risk', 'execution', 'journal', 'consistency', 'emotional'], required: true },
  pointsAdded: { type: Number, default: 0 },
  pointsDeducted: { type: Number, default: 0 },
  description: { type: String, required: true },
  metadata: { type: mongoose.Schema.Types.Mixed, default: {} }
}, { timestamps: true });

export default mongoose.model('DisciplineEvent', disciplineEventSchema);
