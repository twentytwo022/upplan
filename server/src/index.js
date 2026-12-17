import { config } from './config.js';
import { connectDb } from './db.js';
import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { errorHandler } from './utils/http.js';

import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import accountRoutes from './routes/accounts.js';
import riskPlanRoutes from './routes/riskPlans.js';
import tradeRoutes from './routes/trades.js';
import violationRoutes from './routes/violations.js';
import disciplineRoutes from './routes/discipline.js';
import reportRoutes from './routes/reports.js';
import managerRoutes from './routes/managers.js';
import chatRoutes from './routes/chat.js';
import subscriptionRoutes from './routes/subscriptions.js';
import paymentRoutes from './routes/payments.js';
import notificationRoutes from './routes/notifications.js';
import adminRoutes from './routes/admin.js';
import dashboardRoutes from './routes/dashboard.js';
import { seedDemo } from './seed.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '../../');
const app = express();

app.use(cors({ origin: config.nodeEnv === 'production' ? true : config.clientUrl, credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));

app.use('/uploads', express.static(path.join(projectRoot, 'uploads')));

app.get('/health', (_req, res) => res.json({ status: 'ok', app: config.appName, env: config.nodeEnv, time: new Date().toISOString() }));
app.get('/api/health', (_req, res) => res.json({ status: 'ok', app: config.appName }));

const v1 = express.Router();
v1.use('/auth', authRoutes);
v1.use('/users', userRoutes);
v1.use('/accounts', accountRoutes);
v1.use('/risk-plans', riskPlanRoutes);
v1.use('/trades', tradeRoutes);
v1.use('/violations', violationRoutes);
v1.use('/discipline', disciplineRoutes);
v1.use('/reports', reportRoutes);
v1.use('/managers', managerRoutes);
v1.use('/chat', chatRoutes);
v1.use('/subscriptions', subscriptionRoutes);
v1.use('/payments', paymentRoutes);
v1.use('/notifications', notificationRoutes);
v1.use('/admin', adminRoutes);
v1.use('/dashboard', dashboardRoutes);
app.use('/api/v1', v1);

// Serve built React app in production
if (config.nodeEnv === 'production') {
  const clientDist = path.join(projectRoot, 'client', 'dist');
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('*', (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
  }
}

app.use(errorHandler);

const start = async () => {
  try {
    await connectDb();
    await seedDemo();
    app.listen(config.port, '0.0.0.0', () => {
      console.log(`${config.appName} server listening on port ${config.port}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
};

start();
