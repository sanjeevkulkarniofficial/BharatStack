import { z } from 'zod';
import { ORDER_STATUSES } from '../config/constants.js';

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Full name is required').max(120),
    email: z.string().trim().email('Valid email address is required').toLowerCase(),
    phone: z.string().trim().regex(/^[+\d\s-]{10,18}$/, 'Valid phone number is required'),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    confirmPassword: z.string(),
    address: z.string().trim().min(4, 'Delivery address is required').max(240),
    city: z.string().trim().min(2, 'City is required').max(80),
    pincode: z.string().trim().regex(/^\d{5,10}$/, 'Valid pincode is required'),
    dateOfBirth: z.string().optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const createOrderSchema = z.object({
  productName: z.string().trim().min(1, 'Product selection is required').max(120),
  quantity: z.coerce.number().int().min(1).max(50),
  shippingAddress: z.string().trim().min(4, 'Shipping address is required').max(240),
  shippingPhone: z.string().trim().regex(/^[+\d\s-]{10,18}$/, 'Valid contact number is required'),
  providerId: z.string().trim().max(80).optional(),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES),
  reason: z.string().trim().max(300).optional(),
  providerId: z.string().trim().max(80).optional(),
});

export const consentActionSchema = z.object({
  reason: z.string().trim().max(240).optional(),
});

export const erasureRequestSchema = z.object({
  requestType: z.enum(['full_account', 'provider_only']),
  reason: z.string().trim().min(3, 'Please provide a reason for this request').max(500),
  confirmation: z.literal(true, {
    errorMap: () => ({ message: 'Authenticated confirmation checkbox is required.' }),
  }),
  password: z.string().min(1, 'Confirm with your current password'),
});

export const providerRejectSchema = z.object({
  reason: z.string().trim().min(3, 'Rejection reason is required').max(300),
});

export const providerStatusSchema = z.object({
  status: z.enum(['picked_up', 'out_for_delivery', 'delivered']),
  note: z.string().trim().max(240).optional(),
});

export const containIncidentSchema = z.object({
  action: z.enum(['revoke_session', 'block_actor', 'mark_investigating', 'resolve']).default('revoke_session'),
  notes: z.string().trim().max(500).optional(),
});

export const retentionPolicyUpdateSchema = z.object({
  durationDays: z.coerce.number().min(0).max(3650).optional(),
  durationHours: z.coerce.number().min(1).max(87600).optional(),
  description: z.string().trim().max(400).optional(),
});

export const advanceClockSchema = z.object({
  days: z.coerce.number().min(0).max(3650).default(0),
  hours: z.coerce.number().min(0).max(720).default(0),
});

export const breachThresholdsSchema = z.object({
  R1_distinctUsersIn60s: z.coerce.number().int().min(2).max(500).optional(),
  R2_exportRecordThreshold: z.coerce.number().int().min(2).max(5000).optional(),
  R3_zScoreThreshold: z.coerce.number().min(1).max(10).optional(),
  R3_minRecordsPerMinute: z.coerce.number().int().min(2).max(500).optional(),
  R4_offHoursThreshold: z.coerce.number().int().min(1).max(500).optional(),
  R4_businessHourStart: z.coerce.number().int().min(0).max(23).optional(),
  R4_businessHourEnd: z.coerce.number().int().min(1).max(24).optional(),
  R5_unknownCredDistinctUsers: z.coerce.number().int().min(2).max(500).optional(),
});

export function validate(schema) {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return next(parsed.error);
    }
    req.validated = parsed.data;
    return next();
  };
}
