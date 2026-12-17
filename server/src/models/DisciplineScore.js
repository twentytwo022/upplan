import mongoose from 'mongoose';

const disciplineScoreSchema = new mongoose.Schema({
  traderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  accountId: { type: mongoose.Schema.Types.ObjectId, ref: 'TradingAccount', required: true, index: true },
  weekStartDate: { type: Date, required: true },
  weekEndDate: { type: Date, required: true },
  overallScore: { type: Number, default: 100 },
  riskScore: { type: Number, default: 100 },
  executionScore: { type: Number, default: 100 },
  journalScore: { type: Number, default: 100 },
  consistencyScore: { type: Number, default: 100 },
  emotionalScore: { type: Number, default: 100 },
  status: { type: String, enum: ['Elite', 'Good', 'Warning', 'High Risk', 'Critical'], default: 'Elite' }
}, { timestamps: true });

disciplineScoreSchema.index({ accountId: 1, weekStartDate: 1 }, { unique: true });

export default mongoose.model('DisciplineScore', disciplineScoreSchema);
