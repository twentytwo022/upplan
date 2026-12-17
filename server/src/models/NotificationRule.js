import mongoose from 'mongoose';

const notificationRuleSchema = new mongoose.Schema({
  triggerEvent: { type: String, required: true, unique: true },
  delayMinutes: { type: Number, default: 0 },
  notificationTemplateId: { type: mongoose.Schema.Types.ObjectId, ref: 'NotificationTemplate', default: null },
  priority: { type: String, enum: ['LOW','MEDIUM','HIGH','CRITICAL'], default: 'MEDIUM' },
  channel: { type: [String], default: ['in_app'] },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

export default mongoose.model('NotificationRule', notificationRuleSchema);
