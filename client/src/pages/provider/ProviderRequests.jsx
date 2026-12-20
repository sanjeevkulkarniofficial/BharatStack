import { useEffect, useState } from 'react';
import { Check, PackageCheck, ShieldCheck, Trash2, Truck, X } from 'lucide-react';
import { api, extractErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { EmptyState, ErrorBanner, GlassCard, LoadingState, PageHeader, StatCard, StatusBadge } from '../../components/UI';

export function ProviderRequests() {
  const { user, showToast } = useAuth();
  const { lastEvent } = useSocket();
  const [requests, setRequests] = useState([]);
  const [acks, setAcks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const [rRes, aRes] = await Promise.all([api.get('/provider/requests'), api.get('/provider/acknowledgements')]);
      setRequests(rRes.data.data || []);
      setAcks(aRes.data.data || []);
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

  const act = async (requestId, type, payload = {}) => {
    setBusyId(requestId);
    setError('');
    try {
      if (type === 'accept') await api.post(`/provider/requests/${requestId}/accept`);
      else if (type === 'reject') await api.post(`/provider/requests/${requestId}/reject`, payload);
      else if (type === 'status') await api.patch(`/provider/requests/${requestId}/status`, payload);
      else if (type === 'erasure') await api.post('/provider/erasure', { providerToken: payload.providerToken });
      showToast(`Provider action '${type}' completed via Log Gateway.`, 'success');
      load();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Isolated Delivery Dispatch Board"
        subtitle={`Provider: ${user?.providerId || 'assigned'} · Pseudonymous tokens only — zero customer userKey, name, or email exposed.`}
      />
      <ErrorBanner message={error} onRetry={load} />

      <div className="grid gap-4 sm:grid-cols-3 mb-6">
        <StatCard label="Assigned Requests" value={requests.length} icon={Truck} accent="amber" />
        <StatCard label="Active Deliveries" value={requests.filter((r) => !['delivered', 'rejected', 'erased'].includes(r.deliveryStatus)).length} icon={PackageCheck} accent="cyan" />
        <StatCard label="Erasure Acknowledgements" value={acks.length} icon={ShieldCheck} accent="emerald" />
      </div>

      {loading ? (
        <LoadingState />
      ) : requests.length === 0 ? (
        <EmptyState icon={Truck} title="No assigned delivery requests" message="When the company confirms and dispatches an order through the Log Gateway, it appears here with minimal delivery fields only." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {requests.map((r) => (
            <GlassCard key={r.requestId} className="border-amber-500/25">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-sm font-bold text-amber-300">{r.orderReference}</p>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-400">Token: {r.providerToken}</p>
                </div>
                <StatusBadge status={r.deliveryStatus} />
              </div>

              <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs space-y-1">
                <p><span className="text-slate-400">Package:</span> <span className="text-white">{r.minimumRequiredDeliveryData?.packageSummary}</span></p>
                <p><span className="text-slate-400">Area / City:</span> <span className="text-white">{r.minimumRequiredDeliveryData?.deliveryArea}, {r.minimumRequiredDeliveryData?.city} {r.minimumRequiredDeliveryData?.pincode}</span></p>
                <p><span className="text-slate-400">Masked Phone:</span> <span className="font-mono text-cyan-300">{r.minimumRequiredDeliveryData?.maskedPhone}</span></p>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {r.deliveryStatus === 'pending' && (
                  <>
                    <button
                      disabled={busyId === r.requestId}
                      onClick={() => act(r.requestId, 'accept')}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                    >
                      <Check className="h-3.5 w-3.5" /> Accept
                    </button>
                    <button
                      disabled={busyId === r.requestId}
                      onClick={() => {
                        const reason = window.prompt('Enter rejection reason:');
                        if (reason && reason.trim().length >= 3) act(r.requestId, 'reject', { reason });
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
                    >
                      <X className="h-3.5 w-3.5" /> Reject
                    </button>
                  </>
                )}
                {r.deliveryStatus === 'accepted' && (
                  <button
                    disabled={busyId === r.requestId}
                    onClick={() => act(r.requestId, 'status', { status: 'picked_up' })}
                    className="rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                  >
                    Mark Picked Up
                  </button>
                )}
                {r.deliveryStatus === 'picked_up' && (
                  <button
                    disabled={busyId === r.requestId}
                    onClick={() => act(r.requestId, 'status', { status: 'out_for_delivery' })}
                    className="rounded-xl bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500"
                  >
                    Mark Out for Delivery
                  </button>
                )}
                {r.deliveryStatus === 'out_for_delivery' && (
                  <button
                    disabled={busyId === r.requestId}
                    onClick={() => act(r.requestId, 'status', { status: 'delivered' })}
                    className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    Confirm Delivered
                  </button>
                )}
                <button
                  disabled={busyId === r.requestId}
                  onClick={() => act(r.requestId, 'erasure', { providerToken: r.providerToken })}
                  className="ml-auto inline-flex items-center gap-1 rounded-xl border border-slate-700 px-3 py-1.5 text-[11px] text-slate-300 hover:border-rose-400 hover:text-rose-200"
                >
                  <Trash2 className="h-3 w-3" /> Acknowledge Erasure
                </button>
              </div>
            </GlassCard>
          ))}
        </div>
      )}
    </div>
  );
}
