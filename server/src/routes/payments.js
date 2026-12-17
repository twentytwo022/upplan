import express from 'express';
import { asyncHandler } from '../utils/http.js';

const router = express.Router();

router.post('/checkout', asyncHandler(async (req, res) => {
  // Demo stub: real integration would create Stripe/Flutterwave session
  res.json({ message: 'Checkout session created (demo stub).', checkoutUrl: null, plan: req.body.plan || 'paid' });
}));

router.post('/webhook', asyncHandler(async (req, res) => {
  // Verify signature in production
  res.json({ received: true });
}));

export default router;
