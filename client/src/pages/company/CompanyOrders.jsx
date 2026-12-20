import { useEffect, useState } from 'react';
import { Check, Send, X } from 'lucide-react';
import { api, extractErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { ErrorBanner, GlassCard, LoadingState, PageHeader, StatusBadge } from '../../components/UI';

export function CompanyOrders() {
  const { showToast } = useAuth();
  const { lastEvent } = useSocket();
  const [orders, setOrders] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [providerPick, setProviderPick] = useState('prov_swiftship');
  const [busyOrder, setBusyOrder] = useState('');

  const load = async () => {
    try {
      const res = await api.get('/company/orders');
      setOrders(res.data.data.orders || []);
      setEvents(res.data.data.deliveryEvents || []);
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

  const updateStatus = async (orderId, status, reason) => {
    setBusyOrder(orderId);
    setError('');
    try {
      await api.patch(`/orders/${orderId}/status`, { status, reason });
      showToast(`Order ${orderId} updated to ${status}`, 'success');
      load();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusyOrder('');
    }
  };

  const dispatch = async (orderId, preferredProviderId) => {
    setBusyOrder(orderId);
    setError('');
    try {
      const targetProvider = preferredProviderId || providerPick;
      const res = await api.post(`/orders/${orderId}/dispatch`, { providerId: targetProvider });
      showToast(`Dispatched to ${targetProvider} via Log Gateway (token ${res.data.data.providerToken})`, 'success');
      load();
    } catch (err) {
      const msg = extractErrorMessage(err);
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setBusyOrder('');
    }
  };

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Order Management & Service Dispatch"
        subtitle="Confirm orders and dispatch minimized pseudonymous delivery requests through the Log Gateway."
        actions={
          <select
            value={providerPick}
            onChange={(e) => setProviderPick(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 outline-none focus:border-amber-400"
          >
            <option value="prov_swiftship">Default Provider: SwiftShip Logistics</option>
            <option value="prov_deccan_express">Default Provider: Deccan Express</option>
          </select>
        }
      />
      <ErrorBanner message={error} onRetry={load} />

      <GlassCard className="mb-6">
        {loading ? (
          <LoadingState />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="py-2.5 pr-4">Order ID</th>
                  <th className="py-2.5 pr-4">User Key</th>
                  <th className="py-2.5 pr-4">Amount</th>
                  <th className="py-2.5 pr-4">Provider</th>
                  <th className="py-2.5 pr-4">Order Status</th>
                  <th className="py-2.5 pr-4">Provider Ack</th>
                  <th className="py-2.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.slice(0, 60).map((o) => (
                  <tr key={o.orderId} className="hover:bg-slate-50/80">
                    <td className="py-3 pr-4 font-mono text-sky-700">{o.orderId}</td>
                    <td className="py-3 pr-4 font-mono text-slate-600">{o.userKey}</td>
                    <td className="py-3 pr-4 font-mono font-semibold text-slate-900 tabular-nums">₹{o.amount}</td>
                    <td className="py-3 pr-4 font-mono text-[11px] text-amber-700">{o.assignedProviderId || 'default'}</td>
                    <td className="py-3 pr-4"><StatusBadge status={o.status} /></td>
                    <td className="py-3 pr-4"><StatusBadge status={o.providerAckStatus || 'not_sent'} /></td>
                    <td className="py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {o.status === 'pending' && (
                          <>
                            <button
                              disabled={busyOrder === o.orderId}
                              onClick={() => updateStatus(o.orderId, 'confirmed')}
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                            >
                              <Check className="h-3 w-3" /> Confirm
                            </button>
                            <button
                              disabled={busyOrder === o.orderId}
                              onClick={() => updateStatus(o.orderId, 'rejected', 'Out of stock / unfulfilled by operations')}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                            >
                              <X className="h-3 w-3" /> Reject
                            </button>
                          </>
                        )}
                        {['confirmed', 'processing'].includes(o.status) && o.providerAckStatus !== 'accepted' && o.providerAckStatus !== 'delivered' && (
                          <button
                            disabled={busyOrder === o.orderId}
                            onClick={() => dispatch(o.orderId, o.assignedProviderId)}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                          >
                            <Send className="h-3 w-3" /> {o.providerAckStatus === 'comm_failed' ? 'Retry Dispatch' : 'Dispatch'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>

      <GlassCard>
        <h2 className="mb-4 font-display text-base font-bold text-slate-900">Recent Delivery Lifecycle Events</h2>
        <div className="max-h-64 space-y-2 overflow-y-auto">
          {events.slice(0, 25).map((ev, i) => (
            <div key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/50 px-3.5 py-2.5 text-xs">
              <div>
                <span className="font-mono font-medium text-sky-700">{ev.orderId}</span>
                <span className="mx-2 text-slate-300">|</span>
                <span className="text-slate-600">{ev.oldStatus || 'new'} → <strong className="text-slate-900">{ev.newStatus}</strong></span>
                <span className="ml-2 text-slate-400">({ev.note})</span>
              </div>
              <span className="font-mono text-[10.5px] text-slate-400">{new Date(ev.timestamp).toLocaleString()}</span>
            </div>
          ))}
        </div>
      </GlassCard>
    </div>
  );
}
