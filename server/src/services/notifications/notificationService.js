import { getLogModels } from '../../models/logModels.js';
import { generateId } from '../../utils/crypto.js';
import { publishEvent } from '../outbox/eventOutbox.js';

export async function createNotification({
  recipient,
  category = 'system',
  title,
  message,
  metadata = {},
  rooms = null,
}) {
  const { Notification } = getLogModels();
  const doc = await Notification.create({
    notificationId: generateId('ntf'),
    recipient,
    category,
    title,
    message,
    metadata,
    status: 'unread',
    createdAt: new Date(),
  });

  const targetRooms = rooms || (recipient === 'company_admin' ? ['role:company_admin', 'role:support'] : [`user:${recipient}`]);
  await publishEvent({
    eventType: 'notification.created',
    rooms: targetRooms,
    payload: {
      notification: doc.toObject(),
      recipient,
      category,
    },
  });

  return doc.toObject();
}
