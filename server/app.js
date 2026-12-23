import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { connectDB } from './config/db.js';
import { seedDatabaseIfEmpty } from './seed.js';
import authRoutes from './routes/auth.js';
import doctorsRoutes from './routes/doctors.js';
import appointmentsRoutes from './routes/appointments.js';
import queueRoutes from './routes/queue.js';
import receptionRoutes from './routes/reception.js';
import paymentsRoutes from './routes/payments.js';
import reviewsRoutes from './routes/reviews.js';

dotenv.config();

let dbReadyPromise = null;

export async function ensureDbReady() {
  if (dbReadyPromise) {
    return dbReadyPromise;
  }
  dbReadyPromise = (async () => {
    await connectDB();
    await seedDatabaseIfEmpty();
  })().catch((err) => {
    dbReadyPromise = null;
    throw err;
  });
  return dbReadyPromise;
}

export function createApp({ io = null, autoConnectDb = false } = {}) {
  const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
  const allowedOrigins = CLIENT_ORIGIN.split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  const corsOptions = {
    origin: (origin, callback) => {
      if (
        !origin ||
        allowedOrigins.includes('*') ||
        allowedOrigins.includes(origin) ||
        /^http:\/\/localhost:\d+$/.test(origin)
      ) {
        callback(null, true);
      } else {
        callback(null, true);
      }
    },
    credentials: true,
  };

  const app = express();
  app.set('io', io);
  app.use(cors(corsOptions));
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', async (req, res) => {
    try {
      if (autoConnectDb) {
        await ensureDbReady();
      }
      return res.json({
        ok: true,
        service: 'medifind-server',
        serverless: Boolean(process.env.VERCEL),
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      return res.status(500).json({
        ok: false,
        service: 'medifind-server',
        error: err?.message || 'Database connection unavailable',
      });
    }
  });

  if (autoConnectDb) {
    app.use('/api', async (req, res, next) => {
      try {
        await ensureDbReady();
        return next();
      } catch (err) {
        console.error('Database initialization error:', err);
        return res.status(500).json({
          error: err?.message || 'Failed to connect to database.',
        });
      }
    });
  }

  app.use('/api/auth', authRoutes);
  app.use('/api/doctors', doctorsRoutes);
  app.use('/api/appointments', appointmentsRoutes);
  app.use('/api/queue', queueRoutes);
  app.use('/api/reception', receptionRoutes);
  app.use('/api/payments', paymentsRoutes);
  app.use('/api/reviews', reviewsRoutes);

  return app;
}
