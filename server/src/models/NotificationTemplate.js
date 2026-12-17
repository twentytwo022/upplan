import mongoose from 'mongoose';

const notificationTemplateSchema = new mongoose.Schema({
  templateName: { type: String, required: true, unique: true },
  category: { type: String, required: true },
  title: { type: String, required: true },
  body: { type: String, required: true },
  variables: { type: [String], default: [] },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

export default mongoose.model('NotificationTemplate', notificationTemplateSchema);
