import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema({
  recipientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  accountId: { type: mongoose.Schema.Types.ObjectId, ref: 'TradingAccount', default: null },
  notificationType: { type: String, required: true },
  category: { type: String, enum: ['Discipline','Compliance','Risk','Journal','Performance','AI Coach','Manager','Subscription','System'], default: 'System' },
  title: { type: String, required: true },
  message: { type: String, required: true },
  priority: { type: String, enum: ['LOW','MEDIUM','HIGH','CRITICAL'], default: 'LOW' },
  deliveryChannel: { type: [String], default: ['in_app'] },
  status: { type: String, enum: ['pending','sent','delivered','read','failed'], default: 'sent' },
  scheduledFor: { type: Date, default: null },
  sentAt: { type: Date, default: Date.now },
  readAt: { type: Date, default: null },
  metadata: { type: mongoose.Schema.Types.Mixed, default: {} }
}, { timestamps: true });

export default mongoose.model('Notification', notificationSchema);
