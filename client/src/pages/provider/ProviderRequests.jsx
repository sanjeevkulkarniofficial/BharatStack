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

      <div className="mb-6 grid gap-5 sm:grid-cols-3">
        <StatCard label="Assigned Requests" value={requests.length} icon={Truck} accent="amber" />
        <StatCard label="Active Deliveries" value={requests.filter((r) => !['delivered', 'rejected', 'erased'].includes(r.deliveryStatus)).length} icon={PackageCheck} accent="cyan" />
        <StatCard label="Erasure Acknowledgements" value={acks.length} icon={ShieldCheck} accent="emerald" />
      </div>

      {loading ? (
        <LoadingState />
      ) : requests.length === 0 ? (
        <EmptyState icon={Truck} title="No assigned delivery requests" message="When the company confirms and dispatches an order through the Log Gateway, it appears here with minimal delivery fields only." />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {requests.map((r) => (
            <GlassCard key={r.requestId} hover className="border-amber-200/80">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-sm font-bold text-slate-900">{r.orderReference}</p>
                  <p className="mt-0.5 font-mono text-[11px] text-amber-700">Token: {r.providerToken}</p>
                </div>
                <StatusBadge status={r.deliveryStatus} />
              </div>

              <div className="mt-4 space-y-1.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-xs">
                <p><span className="text-slate-500">Package:</span> <span className="font-medium text-slate-900">{r.minimumRequiredDeliveryData?.packageSummary}</span></p>
                <p><span className="text-slate-500">Area / City:</span> <span className="font-medium text-slate-900">{r.minimumRequiredDeliveryData?.deliveryArea}, {r.minimumRequiredDeliveryData?.city} {r.minimumRequiredDeliveryData?.pincode}</span></p>
                <p><span className="text-slate-500">Masked Phone:</span> <span className="font-mono font-medium text-sky-700">{r.minimumRequiredDeliveryData?.maskedPhone}</span></p>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {r.deliveryStatus === 'pending' && (
                  <>
                    <button
                      disabled={busyId === r.requestId}
                      onClick={() => act(r.requestId, 'accept')}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <Check className="h-3.5 w-3.5" /> Accept
                    </button>
                    <button
                      disabled={busyId === r.requestId}
                      onClick={() => {
                        const reason = window.prompt('Enter rejection reason:');
                        if (reason && reason.trim().length >= 3) act(r.requestId, 'reject', { reason });
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      <X className="h-3.5 w-3.5" /> Reject
                    </button>
                  </>
                )}
                {r.deliveryStatus === 'accepted' && (
                  <button
                    disabled={busyId === r.requestId}
                    onClick={() => act(r.requestId, 'status', { status: 'picked_up' })}
                    className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    Mark Picked Up
                  </button>
                )}
                {r.deliveryStatus === 'picked_up' && (
                  <button
                    disabled={busyId === r.requestId}
                    onClick={() => act(r.requestId, 'status', { status: 'out_for_delivery' })}
                    className="rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700"
                  >
                    Mark Out for Delivery
                  </button>
                )}
                {r.deliveryStatus === 'out_for_delivery' && (
                  <button
                    disabled={busyId === r.requestId}
                    onClick={() => act(r.requestId, 'status', { status: 'delivered' })}
                    className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Confirm Delivered
                  </button>
                )}
                <button
                  disabled={busyId === r.requestId}
                  onClick={() => act(r.requestId, 'erasure', { providerToken: r.providerToken })}
                  className="ml-auto inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] font-medium text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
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
