import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema({
  roomId: { type: mongoose.Schema.Types.ObjectId, ref: 'ChatRoom', required: true, index: true },
  senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }, // null for AI/system
  senderRole: { type: String, enum: ['trader','manager','admin','ai','system'], default: 'trader' },
  text: { type: String, default: '' },
  attachments: { type: [String], default: [] },
  meta: { type: mongoose.Schema.Types.Mixed, default: {} },
  isRead: { type: Boolean, default: false }
}, { timestamps: true });

export default mongoose.model('Message', messageSchema);
