import mongoose from 'mongoose';

const managerAssignmentSchema = new mongoose.Schema({
  managerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  traderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  accountId: { type: mongoose.Schema.Types.ObjectId, ref: 'TradingAccount', default: null },
  startDate: { type: Date, default: Date.now },
  endDate: { type: Date, default: null },
  status: { type: String, enum: ['active','ended'], default: 'active' },
  payoutRate: { type: Number, default: 0 }
}, { timestamps: true });

export default mongoose.model('ManagerAssignment', managerAssignmentSchema);
