import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  fullName: { type: String, default: '' },
  country: { type: String, default: '' },
  role: { type: String, enum: ['trader', 'manager', 'admin'], default: 'trader' },
  isVerified: { type: Boolean, default: true }, // demo-friendly; verification flow still represented
  verificationToken: { type: String, default: null },
  subscriptionPlan: { type: String, enum: ['free', 'paid', 'pro'], default: 'free' },
  timezone: { type: String, default: 'UTC' }
}, { timestamps: true });

export default mongoose.model('User', userSchema);
