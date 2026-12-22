import http from 'http';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import { Server as SocketIOServer } from 'socket.io';
import { connectDB } from './config/db.js';
import { seedDatabaseIfEmpty } from './seed.js';
import { getJwtSecret } from './middleware/auth.js';
import { getHospitalRoomName } from './utils/queueHelpers.js';
import User from './models/User.js';
import authRoutes from './routes/auth.js';
import doctorsRoutes from './routes/doctors.js';
import appointmentsRoutes from './routes/appointments.js';
import queueRoutes from './routes/queue.js';
import receptionRoutes from './routes/reception.js';
import paymentsRoutes from './routes/payments.js';

dotenv.config();

const PORT = Number(process.env.PORT) || 5000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

const app = express();
const server = http.createServer(app);

const allowedOrigins = CLIENT_ORIGIN.split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin) || /^http:\/\/localhost:\d+$/.test(origin)) {
      callback(null, true);
    } else {
      callback(null, true);
    }
  },
  credentials: true,
};

const io = new SocketIOServer(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  },
});

app.set('io', io);

app.use(cors(corsOptions));
app.use(express.json({ limit: '5mb' }));

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'medifind-server', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/doctors', doctorsRoutes);
app.use('/api/appointments', appointmentsRoutes);
app.use('/api/queue', queueRoutes);
app.use('/api/reception', receptionRoutes);
app.use('/api/payments', paymentsRoutes);

io.on('connection', async (socket) => {
  try {
    const token = socket.handshake.auth?.token || '';
    if (token) {
      const decoded = jwt.verify(token, getJwtSecret());
      const user = await User.findById(decoded.id).select('role clinicName doctorId');
      if (user) {
        if (user.role === 'hospital' && user.clinicName) {
          socket.join(getHospitalRoomName(user.clinicName));
        } else if (user.role === 'patient') {
          socket.join('patients');
          socket.join(`patient:${user._id.toString()}`);
        } else if (user.role === 'doctor') {
          socket.join('doctors');
          if (user.doctorId) {
            socket.join(`doctor:${user.doctorId.toString()}`);
          }
        }
      }
    }
  } catch {
    // Ignore invalid socket token; unauthenticated sockets join no privileged rooms
  }

  socket.on('disconnect', () => {});
});

async function startServer() {
  await connectDB();
  await seedDatabaseIfEmpty();

  server.listen(PORT, () => {
    console.log(`MediFind API & Socket.io server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MediFind server:', err);
  process.exit(1);
});
