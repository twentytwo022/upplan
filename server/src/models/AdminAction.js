import mongoose from 'mongoose';

const adminActionSchema = new mongoose.Schema({
  adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  action: { type: String, required: true },
  targetType: { type: String, required: true },
  targetId: { type: mongoose.Schema.Types.ObjectId, required: true },
  reason: { type: String, default: '' }
}, { timestamps: true });

export default mongoose.model('AdminAction', adminActionSchema);
