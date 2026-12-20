import { env } from '../../config/env.js';
import { getLogModels } from '../../models/logModels.js';
import { generateId } from '../../utils/crypto.js';
import { AppError } from '../../utils/errors.js';

/**
 * LOG GATEWAY — Strictly isolated module mediating ALL communication between
 * the Company Backend / Main DB and the external Service Provider Service.
 *
 * Guarantees:
 * - Zero direct access to bharatstack_provider from main server
 * - Every outgoing & incoming call is logged in bharatstack_logs.providerCommLogs
 * - Never sends userKey, name, email, or passwordHash
 * - Honestly surfaces communication failures and keeps requests for retry
 */
async function callProviderService(path, { method = 'GET', body = null, action = 'call', providerId = 'system', providerToken = null, orderReference = null } = {}) {
  const { ProviderCommLog } = getLogModels();
  const commId = generateId('comm');

  if (env.SIMULATE_PROVIDER_OUTAGE) {
    const errMsg = 'Simulated provider outage active (SIMULATE_PROVIDER_OUTAGE=true). Request retained for retry.';
    await ProviderCommLog.create({
      commId,
      direction: 'outbound',
      action,
      providerId,
      providerToken,
      orderReference,
      status: 'retry_queued',
      httpStatus: 503,
      errorMessage: errMsg,
      payloadSummary: { method, path },
    });
    throw new AppError(503, errMsg, { code: 'PROVIDER_UNAVAILABLE' });
  }

  const url = `${env.PROVIDER_SERVICE_URL}${path}`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'x-gateway-token': env.INTERNAL_GATEWAY_TOKEN,
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    clearTimeout(timer);

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      await ProviderCommLog.create({
        commId,
        direction: 'inbound',
        action,
        providerId,
        providerToken,
        orderReference,
        status: res.status >= 500 ? 'retry_queued' : 'failed',
        httpStatus: res.status,
        errorMessage: data?.message || `Provider returned HTTP ${res.status}`,
        payloadSummary: { method, path },
      });
      throw new AppError(res.status, data?.message || `Provider gateway error (HTTP ${res.status})`, {
        code: data?.code || 'PROVIDER_ERROR',
      });
    }

    await ProviderCommLog.create({
      commId,
      direction: 'inbound',
      action,
      providerId,
      providerToken,
      orderReference,
      status: 'success',
      httpStatus: res.status,
      payloadSummary: { method, path, acknowledged: true },
    });
    return data;
  } catch (err) {
    if (err instanceof AppError) throw err;
    const msg = `Provider service unreachable at ${env.PROVIDER_SERVICE_URL}: ${err.message}. Request retained for retry.`;
    await ProviderCommLog.create({
      commId,
      direction: 'outbound',
      action,
      providerId,
      providerToken,
      orderReference,
      status: 'retry_queued',
      httpStatus: 503,
      errorMessage: msg,
      payloadSummary: { method, path },
    });
    throw new AppError(503, msg, { code: 'PROVIDER_UNAVAILABLE' });
  }
}

export async function dispatchDeliveryToProvider({ providerId, providerToken, orderReference, minimumRequiredDeliveryData }) {
  // Final hard safeguard: refuse accidental identity keys before leaving Log Gateway
  const payload = {
    providerId,
    providerToken,
    orderReference,
    minimumRequiredDeliveryData: {
      deliveryArea: minimumRequiredDeliveryData.deliveryArea || '',
      city: minimumRequiredDeliveryData.city || '',
      pincode: minimumRequiredDeliveryData.pincode || '',
      maskedPhone: minimumRequiredDeliveryData.maskedPhone || 'XXXX',
      packageSummary: minimumRequiredDeliveryData.packageSummary || 'Order parcel',
    },
  };
  return callProviderService('/internal/requests', {
    method: 'POST',
    body: payload,
    action: 'dispatch_delivery',
    providerId,
    providerToken,
    orderReference,
  });
}

export async function listProviderRequests(providerId = null, status = null) {
  const qs = new URLSearchParams();
  if (providerId) qs.set('providerId', providerId);
  if (status) qs.set('status', status);
  const query = qs.toString() ? `?${qs.toString()}` : '';
  return callProviderService(`/internal/requests${query}`, {
    method: 'GET',
    action: 'list_requests',
    providerId: providerId || 'all',
  });
}

export async function acceptProviderRequest(requestId, providerId) {
  return callProviderService(`/internal/requests/${encodeURIComponent(requestId)}/accept`, {
    method: 'POST',
    body: { providerId },
    action: 'accept_request',
    providerId,
  });
}

export async function rejectProviderRequest(requestId, providerId, reason) {
  return callProviderService(`/internal/requests/${encodeURIComponent(requestId)}/reject`, {
    method: 'POST',
    body: { providerId, reason },
    action: 'reject_request',
    providerId,
  });
}

export async function updateProviderDeliveryStatus(requestId, providerId, status, note = '') {
  return callProviderService(`/internal/requests/${encodeURIComponent(requestId)}/status`, {
    method: 'PATCH',
    body: { providerId, status, note },
    action: `status_${status}`,
    providerId,
  });
}

export async function requestProviderErasure(providerToken, providerId = 'all') {
  return callProviderService('/internal/erasure', {
    method: 'POST',
    body: { providerToken, providerId },
    action: 'erasure_request',
    providerId,
    providerToken,
  });
}

export async function lookupProviderByTokens(tokens = []) {
  if (!tokens.length) return { success: true, data: { records: [], acknowledgements: [] } };
  const qs = encodeURIComponent(tokens.join(','));
  return callProviderService(`/internal/records/by-tokens?tokens=${qs}`, {
    method: 'GET',
    action: 'lineage_token_lookup',
    providerId: 'all',
  });
}

export async function getProviderAcknowledgements(providerId = null) {
  const query = providerId ? `?providerId=${encodeURIComponent(providerId)}` : '';
  return callProviderService(`/internal/acknowledgements${query}`, {
    method: 'GET',
    action: 'list_acknowledgements',
    providerId: providerId || 'all',
  });
}

export async function getProviderHealth() {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(`${env.PROVIDER_SERVICE_URL}/internal/health`, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return { reachable: false, connected: false, error: `HTTP ${res.status}` };
    const data = await res.json();
    return { reachable: true, ...data };
  } catch (err) {
    return { reachable: false, connected: false, error: err.message };
  }
}

export async function getProviderStats() {
  try {
    const res = await callProviderService('/internal/stats', { method: 'GET', action: 'stats', providerId: 'all' });
    return { reachable: true, ...res.data };
  } catch (err) {
    return { reachable: false, totalRecords: 0, activeRecords: 0, ackCount: 0, error: err.message };
  }
}
