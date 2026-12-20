import mongoose from 'mongoose';

const { Schema } = mongoose;

/**
 * Isolated Service Provider DB schema (bharatstack_provider).
 * Intentionally stores NO userKey, NO name, NO email, NO passwordHash.
 * Only pseudonymous providerToken + minimum required delivery fields.
 */
const providerRecordSchema = new Schema(
  {
    requestId: { type: String, required: true, unique: true, index: true },
    providerId: { type: String, required: true, index: true },
    providerToken: { type: String, required: true, index: true },
    orderReference: { type: String, required: true, index: true },
    minimumRequiredDeliveryData: {
      deliveryArea: { type: String, default: '' },
      city: { type: String, default: '' },
      pincode: { type: String, default: '' },
      maskedPhone: { type: String, default: '' },
      packageSummary: { type: String, default: '' },
    },
    deliveryStatus: {
      type: String,
      enum: ['pending', 'accepted', 'rejected', 'picked_up', 'out_for_delivery', 'delivered', 'erased'],
      default: 'pending',
      index: true,
    },
    rejectionReason: { type: String, default: null },
    statusHistory: [
      {
        oldStatus: String,
        newStatus: String,
        note: String,
        timestamp: { type: Date, default: Date.now },
      },
    ],
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

const erasureAckSchema = new Schema(
  {
    acknowledgementId: { type: String, required: true, unique: true, index: true },
    providerToken: { type: String, required: true, index: true },
    providerId: { type: String, default: 'all' },
    deletionStatus: { type: String, enum: ['deleted', 'not_found'], required: true },
    recordsDeleted: { type: Number, default: 0 },
    deletedAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

export function createProviderModels(conn) {
  return {
    ProviderRecord: conn.models.ProviderRecord || conn.model('ProviderRecord', providerRecordSchema, 'providerRecords'),
    ProviderErasureAck:
      conn.models.ProviderErasureAck || conn.model('ProviderErasureAck', erasureAckSchema, 'providerErasureAcknowledgements'),
  };
}
