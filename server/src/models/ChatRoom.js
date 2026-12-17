import mongoose from 'mongoose';

const chatRoomSchema = new mongoose.Schema({
  traderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  managerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }, // null = AI/support room
  type: { type: String, enum: ['ai', 'manager'], default: 'ai' }
}, { timestamps: true });

export default mongoose.model('ChatRoom', chatRoomSchema);
