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
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
          >
            <option value="prov_swiftship">Provider: SwiftShip Logistics</option>
            <option value="prov_deccan_express">Provider: Deccan Express</option>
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
              <thead className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="py-2 pr-3">Order ID</th>
                  <th className="py-2 pr-3">User Key</th>
                  <th className="py-2 pr-3">Amount</th>
                  <th className="py-2 pr-3">Provider</th>
                  <th className="py-2 pr-3">Order Status</th>
                  <th className="py-2 pr-3">Provider Ack</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {orders.slice(0, 60).map((o) => (
                  <tr key={o.orderId} className="hover:bg-slate-900/40">
                    <td className="py-2.5 pr-3 font-mono text-cyan-300">{o.orderId}</td>
                    <td className="py-2.5 pr-3 font-mono text-slate-300">{o.userKey}</td>
                    <td className="py-2.5 pr-3 font-mono text-white">₹{o.amount}</td>
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-amber-300">{o.assignedProviderId || 'default'}</td>
                    <td className="py-2.5 pr-3"><StatusBadge status={o.status} /></td>
                    <td className="py-2.5 pr-3"><StatusBadge status={o.providerAckStatus || 'not_sent'} /></td>
                    <td className="py-2.5">
                      <div className="flex flex-wrap gap-1.5">
                        {o.status === 'pending' && (
                          <>
                            <button
                              disabled={busyOrder === o.orderId}
                              onClick={() => updateStatus(o.orderId, 'confirmed')}
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/25"
                            >
                              <Check className="h-3 w-3" /> Confirm
                            </button>
                            <button
                              disabled={busyOrder === o.orderId}
                              onClick={() => updateStatus(o.orderId, 'rejected', 'Out of stock / unfulfilled by operations')}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/15 px-2.5 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/25"
                            >
                              <X className="h-3 w-3" /> Reject
                            </button>
                          </>
                        )}
                        {['confirmed', 'processing'].includes(o.status) && o.providerAckStatus !== 'accepted' && o.providerAckStatus !== 'delivered' && (
                          <button
                            disabled={busyOrder === o.orderId}
                            onClick={() => dispatch(o.orderId, o.assignedProviderId)}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25"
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
        <h2 className="mb-3 text-sm font-semibold text-white">Recent Delivery Lifecycle Events</h2>
        <div className="max-h-60 space-y-1.5 overflow-y-auto">
          {events.slice(0, 25).map((ev, i) => (
            <div key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs">
              <div>
                <span className="font-mono text-cyan-300">{ev.orderId}</span>
                <span className="mx-2 text-slate-500">|</span>
                <span className="text-slate-300">{ev.oldStatus || 'new'} → <strong className="text-white">{ev.newStatus}</strong></span>
                <span className="ml-2 text-slate-400">({ev.note})</span>
              </div>
              <span className="font-mono text-[10px] text-slate-500">{new Date(ev.timestamp).toLocaleString()}</span>
            </div>
          ))}
        </div>
      </GlassCard>
    </div>
  );
}
