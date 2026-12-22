import http from 'http';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import { Server as SocketIOServer } from 'socket.io';
import { createApp, ensureDbReady } from './app.js';
import { getJwtSecret } from './middleware/auth.js';
import { getHospitalRoomName } from './utils/queueHelpers.js';
import User from './models/User.js';

dotenv.config();

const PORT = Number(process.env.PORT) || 5000;

const app = createApp({ autoConnectDb: false });
const server = http.createServer(app);

const io = new SocketIOServer(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  },
});

app.set('io', io);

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
  await ensureDbReady();

  server.listen(PORT, () => {
    console.log(`MediFind API & Socket.io server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MediFind server:', err);
  process.exit(1);
});
