import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';
import { env } from '../config/env.js';
import { attachSocketIO } from '../services/outbox/eventOutbox.js';

/**
 * Initializes authenticated Socket.IO server with strict room-level isolation:
 * - customer       -> joins ONLY `user:<userKey>`
 * - provider       -> joins ONLY `provider:<providerId>`
 * - company_admin  -> joins `role:company_admin`
 * - support        -> joins `role:support`
 *
 * A user can NEVER receive another user's events.
 * A provider can NEVER receive another provider's events.
 */
export function initSocketServer(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: [env.CLIENT_URL, 'http://localhost:5173', 'http://127.0.0.1:5173'],
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  io.use((socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization || '').replace(/^Bearer\s+/i, '');
      if (!token) {
        return next(new Error('Authentication required for real-time socket connection.'));
      }
      const decoded = jwt.verify(token, env.JWT_SECRET);
      socket.user = decoded;
      return next();
    } catch (_err) {
      return next(new Error('Invalid or expired socket authentication token.'));
    }
  });

  io.on('connection', (socket) => {
    const { userKey, role, providerId } = socket.user;

    if (role === 'customer') {
      socket.join(`user:${userKey}`);
    } else if (role === 'provider' && providerId) {
      socket.join(`provider:${providerId}`);
    } else if (role === 'company_admin') {
      socket.join('role:company_admin');
    } else if (role === 'support') {
      socket.join('role:support');
    }

    socket.emit('connected', {
      userKey,
      role,
      providerId: providerId || null,
      rooms: Array.from(socket.rooms).filter((r) => r !== socket.id),
      serverTime: new Date().toISOString(),
    });
  });

  attachSocketIO(io);
  return io;
}
