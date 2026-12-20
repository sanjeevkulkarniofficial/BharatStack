import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  History,
  MapPin,
  PackagePlus,
  Route,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Truck,
  X,
} from 'lucide-react';
import { api, extractErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { EmptyState, ErrorBanner, GlassCard, LoadingState, PageHeader, StatusBadge } from '../../components/UI';

function maskPhonePreview(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  const core = digits.length >= 10 ? digits.slice(-10) : digits;
  return core.length >= 4 ? `XXXXXX${core.slice(-4)}` : 'XXXX';
}

export function UserOrders() {
  const { user, showToast } = useAuth();
  const { lastEvent } = useSocket();
  const [catalog, setCatalog] = useState([]);
  const [providers, setProviders] = useState([]);
  const [orders, setOrders] = useState([]);
  const [providerSharingConsent, setProviderSharingConsent] = useState('not_given');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [timelineOrder, setTimelineOrder] = useState(null);
  const [timelineLoading, setTimelineLoading] = useState(false);
  const [form, setForm] = useState({
    productName: '',
    quantity: 1,
    shippingAddress: user?.address || '',
    shippingPhone: user?.phone || '',
    providerId: '',
  });

  const load = async () => {
    try {
      const [cRes, pRes, oRes, conRes] = await Promise.all([
        api.get('/users/catalog'),
        api.get('/users/providers'),
        api.get('/orders'),
        api.get('/consent/me'),
      ]);
      const items = cRes.data.data || [];
      const provs = pRes.data.data || [];
      setCatalog(items);
      setProviders(provs);
      setForm((p) => ({
        ...p,
        productName: p.productName || items[0]?.name || '',
        providerId: p.providerId || provs[0]?.providerId || '',
      }));
      setOrders(oRes.data.data || []);
      const shareDoc = (conRes.data.data || []).find((c) => c.purposeId === 'service_provider_sharing');
      setProviderSharingConsent(shareDoc?.state || 'not_given');
      setError('');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [lastEvent?._ts]);

  const placeOrder = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.post('/orders', form);
      showToast(
        `Order ${res.data.data.orderId} placed! Preferred provider: ${res.data.data.providerDetails?.name || 'pending assignment'}.`,
        'success'
      );
      await load();
    } catch (err) {
      const msg = extractErrorMessage(err);
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const openTimeline = async (orderId) => {
    setTimelineLoading(true);
    setTimelineOrder({ orderId, history: [] });
    try {
      const res = await api.get(`/orders/${orderId}`);
      setTimelineOrder({ orderId, order: res.data.data?.order, history: res.data.data?.history || [] });
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
      setTimelineOrder(null);
    } finally {
      setTimelineLoading(false);
    }
  };

  const selectedProduct = catalog.find((p) => p.name === form.productName);
  const selectedProvider = providers.find((p) => p.providerId === form.providerId);
  const sharingAllowed = providerSharingConsent === 'given';

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Orders & Service Provider Transparency"
        subtitle="Review exactly where your order goes, which delivery partner receives data, and which fields are shared before placing an order."
      />
      <ErrorBanner message={error} onRetry={load} />

      <div className="grid gap-6 lg:grid-cols-12">
        <GlassCard className="lg:col-span-5">
          <h2 className="mb-1 flex items-center gap-2 font-display text-base font-bold text-slate-900">
            <PackagePlus className="h-4 w-4 text-sky-600" /> Place New Order
          </h2>
          <p className="mb-5 text-xs text-slate-500">
            Order creation requires active consent: <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] text-sky-700">order_processing</span>
          </p>

          <form onSubmit={placeOrder} className="space-y-4">
            <div>
              <label htmlFor="ord-product" className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-600">Product</label>
              <select
                id="ord-product"
                value={form.productName}
                onChange={(e) => setForm((p) => ({ ...p, productName: e.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-400 focus:bg-white"
              >
                {catalog.map((p) => (
                  <option key={p.sku} value={p.name}>
                    {p.name} — ₹{p.price}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <div>
                <label htmlFor="ord-qty" className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-600">Quantity</label>
                <input
                  id="ord-qty"
                  type="number"
                  min={1}
                  max={20}
                  value={form.quantity}
                  onChange={(e) => setForm((p) => ({ ...p, quantity: Number(e.target.value) }))}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-400 focus:bg-white tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="ord-phone" className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-600">Contact Number</label>
                <input
                  id="ord-phone"
                  required
                  value={form.shippingPhone}
                  onChange={(e) => setForm((p) => ({ ...p, shippingPhone: e.target.value }))}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-400 focus:bg-white"
                />
              </div>
            </div>

            <div>
              <label htmlFor="ord-addr" className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-600">Shipping Address</label>
              <input
                id="ord-addr"
                required
                value={form.shippingAddress}
                onChange={(e) => setForm((p) => ({ ...p, shippingAddress: e.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-400 focus:bg-white"
              />
            </div>

            <div>
              <label htmlFor="ord-provider" className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-600">
                Delivery Service Provider
              </label>
              <select
                id="ord-provider"
                value={form.providerId}
                onChange={(e) => setForm((p) => ({ ...p, providerId: e.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-amber-400 focus:bg-white"
              >
                {providers.map((prov) => (
                  <option key={prov.providerId} value={prov.providerId}>
                    {prov.name} ({prov.serviceLabel})
                  </option>
                ))}
              </select>
            </div>

            {/* Live Pre-Order Data-Sharing Transparency Bento Card */}
            {selectedProvider && (
              <div className="space-y-3 rounded-2xl border border-amber-200/90 bg-amber-50/45 p-4 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="flex items-center gap-1.5 font-display text-xs font-bold text-slate-900">
                      <Truck className="h-4 w-4 text-amber-600" />
                      {selectedProvider.name}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-600">
                      <MapPin className="h-3 w-3 text-slate-400" />
                      {selectedProvider.region}
                    </p>
                  </div>
                  <span className="rounded-lg border border-amber-200 bg-white px-2 py-0.5 font-mono text-[10px] font-medium text-amber-800">
                    {selectedProvider.providerId}
                  </span>
                </div>

                <div className="rounded-xl border border-slate-200/80 bg-white p-3">
                  <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                    <Route className="h-3 w-3 text-indigo-600" /> Data Routing Path
                  </p>
                  <p className="mt-1 font-mono text-[10.5px] leading-relaxed text-slate-700">
                    {selectedProvider.gatewayPath}
                  </p>
                  <p className="mt-1 text-[10.5px] text-slate-500">
                    Storage: <span className="font-mono">{selectedProvider.storageLocation}</span>
                  </p>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-2.5">
                    <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-800">
                      <CheckCircle2 className="h-3 w-3" /> Shared on Dispatch
                    </p>
                    <ul className="mt-1.5 space-y-0.5 text-[10.5px] text-slate-700">
                      <li>• Area: {form.shippingAddress || '—'}</li>
                      <li>• Phone: <span className="font-mono">{maskPhonePreview(form.shippingPhone)}</span></li>
                      <li>• Item: {selectedProduct?.name || '—'} ×{form.quantity || 1}</li>
                      <li>• Token: <span className="font-mono">ptok_...</span></li>
                    </ul>
                  </div>
                  <div className="rounded-xl border border-rose-200/80 bg-rose-50/60 p-2.5">
                    <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-rose-800">
                      <ShieldOff className="h-3 w-3" /> Never Shared
                    </p>
                    <ul className="mt-1.5 space-y-0.5 text-[10.5px] text-slate-700">
                      {(selectedProvider.neverSharedFields || []).slice(0, 5).map((f) => (
                        <li key={f}>• {f}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <p className="text-[10.5px] leading-relaxed text-slate-600">
                  <strong className="text-slate-800">Retention:</strong> {selectedProvider.retentionWindow}
                </p>

                <div
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[11px] ${
                    sharingAllowed
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-amber-200 bg-white text-amber-800'
                  }`}
                >
                  <span className="flex items-center gap-1.5 font-medium">
                    {sharingAllowed ? (
                      <>
                        <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                        Provider sharing consent is <strong>GIVEN</strong>
                      </>
                    ) : (
                      <>
                        <ShieldAlert className="h-3.5 w-3.5 text-amber-600" />
                        Consent is <strong>{providerSharingConsent}</strong> (dispatch blocked)
                      </>
                    )}
                  </span>
                  {!sharingAllowed && (
                    <Link to="/user/consent" className="font-semibold text-sky-700 underline hover:text-sky-900">
                      Grant in My Consent →
                    </Link>
                  )}
                </div>
              </div>
            )}

            {selectedProduct && (
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
                <span className="font-medium text-slate-600">Total Amount</span>
                <span className="font-display text-lg font-bold text-slate-900 tabular-nums">
                  ₹{selectedProduct.price * (form.quantity || 1)}
                </span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-slate-800 disabled:opacity-50"
            >
              {submitting ? 'Submitting via Main Gateway...' : 'Place Order'}
            </button>
          </form>
        </GlassCard>

        <GlassCard className="lg:col-span-7">
          <h2 className="mb-5 flex items-center gap-2 font-display text-base font-bold text-slate-900">
            <Truck className="h-4 w-4 text-indigo-600" /> Live Order History ({orders.length})
          </h2>
          {loading ? (
            <LoadingState />
          ) : orders.length === 0 ? (
            <EmptyState icon={ShieldAlert} title="No orders found" message="Place your first order on the left to observe real-time confirmation and provider dispatch." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="py-2.5 pr-4">Order ID</th>
                    <th className="py-2.5 pr-4">Item &amp; Amount</th>
                    <th className="py-2.5 pr-4">Service Provider &amp; Destination</th>
                    <th className="py-2.5 pr-4">Order Status</th>
                    <th className="py-2.5">Provider Ack</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.map((o) => (
                    <tr key={o.orderId} className="hover:bg-slate-50/80">
                      <td className="py-3.5 pr-4 align-top font-mono text-sky-700">{o.orderId}</td>
                      <td className="py-3.5 pr-4 align-top">
                        <p className="font-medium text-slate-900">
                          {o.items?.map((i) => `${i.name} ×${i.quantity}`).join(', ')}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">₹{o.amount}</p>
                      </td>
                      <td className="py-3.5 pr-4 align-top">
                        {o.providerDetails ? (
                          <div>
                            <p className="font-semibold text-slate-900">{o.providerDetails.name}</p>
                            <p className="text-[11px] text-slate-500">{o.providerDetails.region}</p>
                            {o.providerToken ? (
                              <p className="mt-0.5 font-mono text-[10px] text-amber-700">Token: {o.providerToken}</p>
                            ) : (
                              <p className="mt-0.5 text-[10px] text-slate-400">Not dispatched yet</p>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">Unassigned</span>
                        )}
                      </td>
                      <td className="py-3.5 pr-4 align-top"><StatusBadge status={o.status} /></td>
                      <td className="py-3.5 align-top">
                        <div className="flex flex-col items-start gap-1.5">
                          <StatusBadge status={o.providerAckStatus || 'not_sent'} />
                          <button
                            type="button"
                            onClick={() => openTimeline(o.orderId)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[10.5px] font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                          >
                            <History className="h-3 w-3" /> Timeline
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </GlassCard>
      </div>

      {/* Live Order Delivery Event Timeline Modal (from GET /api/orders/:orderId) */}
      {timelineOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4 backdrop-blur-sm">
          <div className="bento-card w-full max-w-lg animate-fade-in rounded-3xl p-6 shadow-popover">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">Delivery Timeline</h3>
                <p className="font-mono text-xs text-sky-700">{timelineOrder.orderId}</p>
              </div>
              <button onClick={() => setTimelineOrder(null)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            </div>
            {timelineLoading ? (
              <p className="py-8 text-center text-xs text-slate-400">Loading delivery events...</p>
            ) : (timelineOrder.history || []).length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">No delivery transitions logged yet for this order.</p>
            ) : (
              <ol className="max-h-80 space-y-2.5 overflow-y-auto">
                {timelineOrder.history.map((ev, i) => (
                  <li key={i} className="rounded-xl border border-slate-200/80 bg-slate-50/60 px-3.5 py-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        {ev.oldStatus ? `${ev.oldStatus} → ${ev.newStatus}` : ev.newStatus}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">{new Date(ev.timestamp).toLocaleString()}</span>
                    </div>
                    <p className="mt-1 text-slate-600">{ev.note}</p>
                    <p className="mt-0.5 font-mono text-[10px] text-slate-400">Actor: {ev.updatedBy} ({ev.actorRole})</p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
