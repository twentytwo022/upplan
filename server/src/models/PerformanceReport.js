import mongoose from 'mongoose';

const performanceReportSchema = new mongoose.Schema({
  accountId: { type: mongoose.Schema.Types.ObjectId, ref: 'TradingAccount', required: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  reportType: { type: String, enum: ['daily','weekly','monthly','custom'], default: 'weekly' },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  metrics: { type: mongoose.Schema.Types.Mixed, required: true }
}, { timestamps: true });

export default mongoose.model('PerformanceReport', performanceReportSchema);
