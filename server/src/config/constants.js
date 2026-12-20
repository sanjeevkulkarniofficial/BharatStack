export const GUIDANCE_DISCLAIMER =
  'Guidance only. This output helps your team act on privacy duties. It is not legal advice and does not state that any organisation is legally compliant.';

export const REGULATOR_DRAFT_BANNER = 'GUIDANCE ONLY – HUMAN REVIEW REQUIRED';

export const CERTIFICATE_WORDING =
  'Erasure operation verification record. This certificate describes the operations performed by this system against the configured storage locations. It does not establish that every external or inaccessible copy has been erased.';

export const ERASURE_MARKER = 'X';

export const ROLES = Object.freeze({
  CUSTOMER: 'customer',
  COMPANY_ADMIN: 'company_admin',
  SUPPORT: 'support',
  PROVIDER: 'provider',
});

export const ORDER_STATUSES = Object.freeze([
  'pending',
  'confirmed',
  'processing',
  'dispatched',
  'out_for_delivery',
  'delivered',
  'cancelled',
  'rejected',
]);

export const CONSENT_STATES = Object.freeze({
  GIVEN: 'given',
  WITHDRAWN: 'withdrawn',
  NOT_GIVEN: 'not_given',
});

/**
 * Six independent, non-bundled consent purposes matching the Phase 2 Master Build Prompt.
 * Optional purposes ALWAYS start as "not_given".
 */
export const CONSENT_PURPOSES = Object.freeze([
  {
    purposeId: 'order_processing',
    purposeName: 'Order Processing',
    explanation:
      'Required to accept, verify, fulfill, and maintain transactional records for your orders. Withdrawing blocks new orders until re-granted; existing orders are not silently cancelled.',
    dataFields: ['name', 'phone', 'address'],
    classification: 'required',
    enabledActions: ['POST /api/orders'],
    defaultOnSignup: 'given',
  },
  {
    purposeId: 'order_updates',
    purposeName: 'Order Updates & Receipts',
    explanation:
      'Used to send transactional order status updates and digital email receipts for purchases you place.',
    dataFields: ['phone', 'email', 'orderId'],
    classification: 'required',
    enabledActions: ['POST /api/receipts/email'],
    defaultOnSignup: 'given',
  },
  {
    purposeId: 'marketing_sms',
    purposeName: 'Marketing SMS',
    explanation:
      'Promotional festive offers, coupons, and campaign SMS sent to your mobile number. Strictly optional and never bundled.',
    dataFields: ['phone'],
    classification: 'optional',
    enabledActions: ['POST /api/marketing/send/:id'],
    defaultOnSignup: 'not_given',
  },
  {
    purposeId: 'marketing_email',
    purposeName: 'Marketing Email',
    explanation:
      'Newsletter announcements, product recommendations, and promotional emails. Strictly optional.',
    dataFields: ['email'],
    classification: 'optional',
    enabledActions: ['POST /api/marketing/email/:id'],
    defaultOnSignup: 'not_given',
  },
  {
    purposeId: 'analytics',
    purposeName: 'Usage Analytics',
    explanation:
      'Collection of device type, IP address, and browsing activity to improve store usability and conversion metrics.',
    dataFields: ['device', 'ip', 'activity'],
    classification: 'optional',
    enabledActions: ['POST /api/analytics/events'],
    defaultOnSignup: 'not_given',
  },
  {
    purposeId: 'service_provider_sharing',
    purposeName: 'Service-Provider Delivery Sharing',
    explanation:
      'Shares only minimum required delivery details via a pseudonymous token with the assigned logistics provider through the Log Gateway. Withdrawing immediately stops future sharing and triggers provider-side record removal.',
    dataFields: ['minimumRequiredDeliveryData', 'providerToken'],
    classification: 'optional',
    enabledActions: ['POST /api/provider/share'],
    defaultOnSignup: 'not_given',
  },
]);

export const PURPOSE_MAP = new Map(CONSENT_PURPOSES.map((p) => [p.purposeId, p]));

/**
 * Product catalog synchronized with ps6_seed_app/seed.py ITEMS
 */
export const PRODUCT_CATALOG = Object.freeze([
  { sku: 'BS-KURTA-01', name: 'Cotton kurta', price: 899, category: 'Apparel' },
  { sku: 'BS-NOTE-02', name: 'Notebook set', price: 249, category: 'Stationery' },
  { sku: 'BS-MOUSE-03', name: 'Wireless mouse', price: 599, category: 'Electronics' },
  { sku: 'BS-LAMP-04', name: 'Study lamp', price: 1149, category: 'Home' },
  { sku: 'BS-BOTTLE-05', name: 'Water bottle', price: 349, category: 'Essentials' },
  { sku: 'BS-PACK-06', name: 'Backpack', price: 1299, category: 'Accessories' },
  { sku: 'BS-AUDIO-07', name: 'Headphones', price: 1899, category: 'Electronics' },
  { sku: 'BS-TIFFIN-08', name: 'Tiffin box', price: 449, category: 'Kitchen' },
  { sku: 'BS-DESK-09', name: 'Desk organiser', price: 399, category: 'Stationery' },
  { sku: 'BS-YOGA-10', name: 'Yoga mat', price: 799, category: 'Fitness' },
]);

export const DEFAULT_RETENTION_POLICIES = Object.freeze([
  {
    policyId: 'inactive_account',
    label: 'Inactive Account Retention',
    durationDays: 1095,
    durationHours: 1095 * 24,
    targetStore: 'bharatstack_main.users',
    description: 'Example inactivity threshold before sending advance erasure notice. An authorised human must determine actual retention requirements.',
  },
  {
    policyId: 'support_tickets',
    label: 'Support Ticket Retention',
    durationDays: 365,
    durationHours: 365 * 24,
    targetStore: 'bharatstack_main.tickets',
    description: 'Example support message retention window before anonymisation. Guidance only.',
  },
  {
    policyId: 'analytics_events',
    label: 'Analytics Event Retention',
    durationDays: 180,
    durationHours: 180 * 24,
    targetStore: 'bharatstack_logs.seedAnalyticsEvents',
    description: 'Example monthly analytics retention window before scrubbing identifiable references. Guidance only.',
  },
  {
    policyId: 'advance_notice',
    label: 'Pre-Erasure Advance Notice',
    durationDays: 2,
    durationHours: 48,
    targetStore: 'bharatstack_logs.retentionNotices',
    description: 'Example advance warning window sent to the user before executing scheduled retention erasure.',
  },
]);

export const DEFAULT_BREACH_RULES = Object.freeze({
  R1_distinctUsersIn60s: 25,
  R2_exportRecordThreshold: 50,
  R3_zScoreThreshold: 3,
  R3_minRecordsPerMinute: 15,
  R4_offHoursThreshold: 12,
  R4_businessHourStart: 8,
  R4_businessHourEnd: 20,
  R5_unknownCredDistinctUsers: 10,
});

export const DEFAULT_PROVIDERS = Object.freeze([
  {
    providerId: 'prov_swiftship',
    name: 'SwiftShip Logistics Hubballi',
    serviceType: 'last_mile_delivery',
    status: 'active',
  },
  {
    providerId: 'prov_deccan_express',
    name: 'Deccan Express Couriers',
    serviceType: 'regional_delivery',
    status: 'active',
  },
]);

export const PROVIDER_TRANSPARENCY_MAP = Object.freeze({
  prov_swiftship: {
    region: 'Hubballi–Dharwad Local Hub, Karnataka',
    serviceLabel: 'Last-Mile Delivery Partner',
    storageLocation: 'bharatstack_provider (isolated DB, port 5100)',
    gatewayPath: 'Main Gateway → bharatstack_main → Log Gateway → SwiftShip Service → bharatstack_provider',
    sharedFields: ['Delivery area / street', 'City & pincode', 'Masked phone (last 4 digits)', 'Package summary', 'Random pseudonymous token (ptok_...)'],
    neverSharedFields: ['userKey', 'Full name', 'Email', 'Date of birth', 'Password hash', 'Full unmasked phone'],
    retentionWindow: 'Temporary operational record (auto-expiry default: 7 days, or deleted immediately on revocation)',
  },
  prov_deccan_express: {
    region: 'North Karnataka Regional Hub, Dharwad',
    serviceLabel: 'Regional Express Courier',
    storageLocation: 'bharatstack_provider (isolated DB, port 5100)',
    gatewayPath: 'Main Gateway → bharatstack_main → Log Gateway → Deccan Express Service → bharatstack_provider',
    sharedFields: ['Delivery area / street', 'City & pincode', 'Masked phone (last 4 digits)', 'Package summary', 'Random pseudonymous token (ptok_...)'],
    neverSharedFields: ['userKey', 'Full name', 'Email', 'Date of birth', 'Password hash', 'Full unmasked phone'],
    retentionWindow: 'Temporary operational record (auto-expiry default: 7 days, or deleted immediately on revocation)',
  },
});

export function enrichProviderDetails(providerDoc) {
  if (!providerDoc) return null;
  const meta = PROVIDER_TRANSPARENCY_MAP[providerDoc.providerId] || {
    region: 'Configured external logistics hub',
    serviceLabel: providerDoc.serviceType?.replace(/_/g, ' ') || 'Delivery Partner',
    storageLocation: 'bharatstack_provider (isolated DB)',
    gatewayPath: 'Main Gateway → Log Gateway → Provider Service → bharatstack_provider',
    sharedFields: ['Delivery area / street', 'City & pincode', 'Masked phone', 'Package summary', 'Pseudonymous providerToken'],
    neverSharedFields: ['userKey', 'Full name', 'Email', 'Date of birth', 'Password hash'],
    retentionWindow: 'Temporary operational record (deleted on revocation)',
  };
  return { ...providerDoc, ...meta };
}

export const KNOWN_LIMITATIONS = Object.freeze([
  'Third-party copies outside the configured provider cannot be automatically verified.',
  'Offline backups cannot be erased without direct access to their storage.',
  'A SHA-256 hash chain is tamper-evident, not impossible to tamper with.',
  'Provider acknowledgement is not independent proof of every physical backup deletion.',
  'Legal retention obligations require human assessment by an authorised officer.',
  'Generated regulator reports and notices are guidance drafts for human review.',
]);
