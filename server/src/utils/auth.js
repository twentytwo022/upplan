import jwt from 'jsonwebtoken';
import { config } from '../config.js';

export function signAccessToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, config.jwtSecret, { expiresIn: '7d' });
}
export function signRefreshToken(user) {
  return jwt.sign({ sub: user._id.toString(), type: 'refresh' }, config.jwtRefreshSecret, { expiresIn: '30d' });
}
export function publicUser(user) {
  return {
    id: user._id,
    username: user.username,
    email: user.email,
    fullName: user.fullName,
    country: user.country,
    role: user.role,
    subscriptionPlan: user.subscriptionPlan,
    isVerified: user.isVerified,
    timezone: user.timezone,
    createdAt: user.createdAt
  };
}
