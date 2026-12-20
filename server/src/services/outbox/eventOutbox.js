import { getLogModels } from '../../models/logModels.js';

let ioInstance = null;
let flushTimer = null;

export function attachSocketIO(io) {
  ioInstance = io;
  if (!flushTimer) {
    flushTimer = setInterval(() => {
      flushPendingOutbox().catch(() => {});
    }, 5000);
  }
}

/**
 * Transactional outbox writer: persists event in bharatstack_logs.eventOutbox FIRST,
 * then immediately dispatches through authenticated Socket.IO rooms.
 * Prevents silent inconsistency between DB updates and real-time notifications.
 */
export async function publishEvent({ eventType, rooms = [], payload = {} }) {
  const { EventOutbox } = getLogModels();
  const outboxDoc = await EventOutbox.create({
    eventType,
    rooms: Array.from(new Set(rooms.filter(Boolean))),
    payload: {
      ...payload,
      eventType,
      emittedAt: new Date().toISOString(),
    },
    status: 'pending',
    attempts: 0,
  });

  await dispatchOutboxDoc(outboxDoc);
  return outboxDoc;
}

async function dispatchOutboxDoc(doc) {
  if (!ioInstance) return false;
  try {
    for (const room of doc.rooms) {
      ioInstance.to(room).emit(doc.eventType, doc.payload);
      ioInstance.to(room).emit('platform:event', { eventType: doc.eventType, ...doc.payload });
    }
    doc.status = 'published';
    doc.attempts += 1;
    doc.processedAt = new Date();
    await doc.save();
    return true;
  } catch (err) {
    doc.attempts += 1;
    doc.lastError = err.message;
    doc.status = doc.attempts >= 5 ? 'failed' : 'pending';
    await doc.save();
    return false;
  }
}

export async function flushPendingOutbox() {
  if (!ioInstance) return;
  const { EventOutbox } = getLogModels();
  const pending = await EventOutbox.find({ status: 'pending' }).sort({ createdAt: 1 }).limit(50);
  for (const doc of pending) {
    await dispatchOutboxDoc(doc);
  }
}
