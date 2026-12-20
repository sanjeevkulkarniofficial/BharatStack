import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canonicalJson,
  computeAuditBlockHash,
  generatePhoneVariants,
  generateProviderToken,
  generatePseudonym,
  hmacSha256Hex,
  maskPhone,
  redactPiiText,
} from '../../server/src/utils/crypto.js';
import { verifyAuditChainRecords } from '../../server/src/services/audit/auditEngine.js';
import { evaluateConsentDecision } from '../../server/src/services/consent/consentEngine.js';
import { calculateZScore } from '../../server/src/services/breach/breachEngine.js';
import { createOrderSchema, erasureRequestSchema, registerSchema } from '../../server/src/utils/validators.js';

test('canonicalJson sorts object keys deterministically', () => {
  const a = canonicalJson({ z: 1, a: { d: 4, b: 2 } });
  const b = canonicalJson({ a: { b: 2, d: 4 }, z: 1 });
  assert.equal(a, b);
});

test('phone variant normalizer matches all seed_app formats', () => {
  const variants = generatePhoneVariants('9999912402');
  assert.ok(variants.includes('9999912402'));
  assert.ok(variants.includes('+91 99999 12402'));
  assert.ok(variants.includes('099999-12402'));
  assert.ok(variants.includes('+91-9999912402'));
});

test('redactPiiText scrubs mixed-format phone, email, name, and address', () => {
  const line = 'INFO order_created user=user_402 name=Ananya Kulkarni phone=+91 99999 12402 email=ananya.kulkarni402@example.com address=12, 4th Cross, Hubballi';
  const res = redactPiiText(line, {
    userKey: 'user_402',
    name: 'Ananya Kulkarni',
    email: 'ananya.kulkarni402@example.com',
    phone: '9999912402',
    address: '12, 4th Cross, Hubballi',
  });
  assert.equal(res.changed, true);
  assert.ok(!res.text.includes('Ananya Kulkarni'));
  assert.ok(!res.text.includes('99999 12402'));
  assert.ok(!res.text.includes('ananya.kulkarni402@example.com'));
  assert.ok(!res.text.includes('12, 4th Cross, Hubballi'));
});

test('pseudonym & providerToken never leak original userKey', () => {
  const pseudo = generatePseudonym('user_402', 'test-salt-123');
  const ptok = generateProviderToken();
  assert.ok(pseudo.startsWith('anon_'));
  assert.ok(!pseudo.includes('user_402'));
  assert.ok(ptok.startsWith('ptok_'));
  assert.ok(!ptok.includes('user_402'));
  assert.equal(maskPhone('9999912402'), 'XXXXXX2402');
});

test('audit chain verifies valid blocks and detects tampering', () => {
  const secret = 'unit-test-audit-secret';
  const b0Fields = {
    index: 0,
    eventId: 'evt_0',
    timestamp: '2026-12-20T00:00:00.000Z',
    eventType: 'SYSTEM_GENESIS',
    actorId: 'system',
    actorRole: 'system',
    subjectRef: 'platform',
    purposeId: null,
    action: 'Genesis',
    payload: {},
    previousHash: '0'.repeat(64),
  };
  const b0Hash = computeAuditBlockHash(b0Fields);
  const b0 = { ...b0Fields, currentHash: b0Hash, signature: hmacSha256Hex(b0Hash, secret) };

  const b1Fields = {
    index: 1,
    eventId: 'evt_1',
    timestamp: '2026-12-20T00:01:00.000Z',
    eventType: 'CONSENT_WITHDRAWN',
    actorId: 'user_402',
    actorRole: 'customer',
    subjectRef: 'user_402',
    purposeId: 'marketing_sms',
    action: 'Withdrew marketing SMS',
    payload: { previousState: 'given', newState: 'withdrawn' },
    previousHash: b0Hash,
  };
  const b1Hash = computeAuditBlockHash(b1Fields);
  const b1 = { ...b1Fields, currentHash: b1Hash, signature: hmacSha256Hex(b1Hash, secret) };

  const ok = verifyAuditChainRecords([b0, b1], [{ blockIndex: 1, chainHead: b1Hash }], secret);
  assert.equal(ok.valid, true);
  assert.equal(ok.totalBlocks, 2);

  // Tamper payload in block 1
  const tampered = [{ ...b0 }, { ...b1, payload: { previousState: 'given', newState: 'given' } }];
  const bad = verifyAuditChainRecords(tampered, [], secret);
  assert.equal(bad.valid, false);
  assert.equal(bad.firstBrokenBlock, 1);

  // Anchor mismatch
  const badAnchor = verifyAuditChainRecords([b0, b1], [{ blockIndex: 1, chainHead: 'f'.repeat(64) }], secret);
  assert.equal(badAnchor.valid, false);
  assert.equal(badAnchor.status, 'anchor_mismatch');
});

test('consent engine blocks withdrawn and missing purposes', () => {
  assert.equal(evaluateConsentDecision(null, 'marketing_sms').allowed, false);
  assert.equal(evaluateConsentDecision({ state: 'not_given' }, 'marketing_sms').allowed, false);
  assert.equal(evaluateConsentDecision({ state: 'withdrawn' }, 'marketing_sms').allowed, false);
  assert.equal(evaluateConsentDecision({ state: 'given' }, 'marketing_sms').allowed, true);
  assert.equal(evaluateConsentDecision({ state: 'given' }, 'nonexistent_purpose').allowed, false);
});

test('breach Z-score detects statistically anomalous access spikes', () => {
  const baseline = [2, 3, 2, 4, 3, 2, 3, 3];
  const spikeZ = calculateZScore(25, baseline);
  assert.ok(spikeZ > 3);
  assert.ok(calculateZScore(3, baseline) < 1);
});

test('zod validators enforce registration, order, and erasure confirmation rules', () => {
  const regFail = registerSchema.safeParse({ name: 'A', email: 'bad', password: '123', confirmPassword: '456' });
  assert.equal(regFail.success, false);

  const ordOk = createOrderSchema.safeParse({
    productName: 'Cotton kurta',
    quantity: 2,
    shippingAddress: '12, 4th Cross, Hubballi',
    shippingPhone: '9999912402',
  });
  assert.equal(ordOk.success, true);

  const eraFail = erasureRequestSchema.safeParse({
    requestType: 'full_account',
    reason: 'Leaving service',
    confirmation: false,
    password: 'secret',
  });
  assert.equal(eraFail.success, false);
});
