import mongoose from 'mongoose';

const subscriptionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  plan: { type: String, enum: ['free','paid','pro'], default: 'free' },
  amount: { type: Number, default: 0 },
  status: { type: String, enum: ['active','cancelled','past_due','trialing'], default: 'active' },
  startDate: { type: Date, default: Date.now },
  endDate: { type: Date, default: null }
}, { timestamps: true });

export default mongoose.model('Subscription', subscriptionSchema);
