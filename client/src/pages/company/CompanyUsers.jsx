import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Eye, Search, Users } from 'lucide-react';
import { api, extractErrorMessage } from '../../services/api';
import { ErrorBanner, GlassCard, LoadingState, PageHeader, StatusBadge } from '../../components/UI';

export function CompanyUsers() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('search') || '');
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, pages: 1 });
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async (q = search, page = 1) => {
    setLoading(true);
    try {
      const res = await api.get(`/users?search=${encodeURIComponent(q)}&page=${page}&limit=25`);
      setUsers(res.data.data || []);
      setPagination(res.data.pagination || { total: 0, page: 1, pages: 1 });
      setError('');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(params.get('search') || '', 1);
  }, [params]);

  const inspectUser = async (userKey) => {
    try {
      const res = await api.get(`/users/${userKey}`);
      setSelected(res.data.data);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const onSearch = (e) => {
    e.preventDefault();
    setParams(search ? { search } : {});
  };

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="User Management & Audit View"
        subtitle="Admins can inspect consent, orders, and lineage — granting consent on behalf of a user is strictly forbidden."
        actions={
          <form onSubmit={onSearch} className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-500" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="user_402, Ananya, email..."
                className="w-60 rounded-xl border border-slate-700 bg-slate-950/70 py-1.5 pl-9 pr-3 text-xs text-white outline-none focus:border-indigo-400"
              />
            </div>
            <button type="submit" className="rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500">
              Search
            </button>
          </form>
        }
      />
      <ErrorBanner message={error} onRetry={() => load()} />

      <div className="grid gap-6 lg:grid-cols-12">
        <GlassCard className={selected ? 'lg:col-span-7' : 'lg:col-span-12'}>
          <div className="mb-3 flex items-center justify-between text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5"><Users className="h-4 w-4 text-indigo-400" /> {pagination.total} customers</span>
            <span>Page {pagination.page} / {pagination.pages || 1}</span>
          </div>
          {loading ? (
            <LoadingState />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="py-2 pr-3">User Key</th>
                    <th className="py-2 pr-3">Name</th>
                    <th className="py-2 pr-3">Email</th>
                    <th className="py-2 pr-3">City</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {users.map((u) => (
                    <tr key={u.userKey} className="hover:bg-slate-900/40">
                      <td className="py-2.5 pr-3 font-mono text-cyan-300">{u.userKey}</td>
                      <td className="py-2.5 pr-3 font-medium text-white">{u.name}</td>
                      <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-400">{u.email}</td>
                      <td className="py-2.5 pr-3 text-slate-300">{u.city}</td>
                      <td className="py-2.5 pr-3"><StatusBadge status={u.accountStatus} /></td>
                      <td className="py-2.5">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => inspectUser(u.userKey)}
                            className="inline-flex items-center gap-1 rounded-lg border border-indigo-400/35 bg-indigo-500/10 px-2.5 py-1 text-[11px] font-semibold text-indigo-200 hover:bg-indigo-500/20"
                          >
                            <Eye className="h-3 w-3" /> Inspect
                          </button>
                          <Link
                            to={`/company/lineage?userKey=${u.userKey}`}
                            className="rounded-lg border border-cyan-400/30 px-2.5 py-1 text-[11px] text-cyan-300 hover:bg-cyan-500/10"
                          >
                            Lineage
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="mt-4 flex justify-end gap-2">
            <button
              disabled={pagination.page <= 1}
              onClick={() => load(search, pagination.page - 1)}
              className="rounded-lg border border-slate-700 px-3 py-1 text-xs text-slate-300 disabled:opacity-40"
            >
              Prev
            </button>
            <button
              disabled={pagination.page >= pagination.pages}
              onClick={() => load(search, pagination.page + 1)}
              className="rounded-lg border border-slate-700 px-3 py-1 text-xs text-slate-300 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </GlassCard>

        {selected && (
          <GlassCard className="lg:col-span-5">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-white">{selected.user.name}</h2>
                <p className="font-mono text-xs text-cyan-300">{selected.user.userKey}</p>
              </div>
              <button onClick={() => setSelected(null)} className="text-xs text-slate-400 hover:text-white">Close</button>
            </div>
            <div className="space-y-4 text-xs">
              <div>
                <p className="mb-1.5 font-semibold uppercase tracking-wider text-slate-400">Consents (Read-Only)</p>
                <div className="space-y-1.5">
                  {selected.consents.map((c) => (
                    <div key={c.purposeId} className="flex items-center justify-between rounded-lg bg-slate-950/60 px-2.5 py-1.5">
                      <span className="font-mono text-slate-300">{c.purposeId}</span>
                      <StatusBadge status={c.state} />
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-1.5 font-semibold uppercase tracking-wider text-slate-400">Orders ({selected.orders.length})</p>
                <div className="max-h-40 space-y-1.5 overflow-y-auto">
                  {selected.orders.map((o) => (
                    <div key={o.orderId} className="flex items-center justify-between rounded-lg bg-slate-950/60 px-2.5 py-1.5">
                      <span className="font-mono text-cyan-300">{o.orderId}</span>
                      <span className="text-slate-300">₹{o.amount}</span>
                      <StatusBadge status={o.status} />
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-1.5 font-semibold uppercase tracking-wider text-slate-400">Erasure Requests ({selected.erasureRequests.length})</p>
                {selected.erasureRequests.length === 0 ? (
                  <p className="text-slate-500">None submitted.</p>
                ) : (
                  selected.erasureRequests.map((er) => (
                    <div key={er.requestId} className="flex items-center justify-between rounded-lg bg-slate-950/60 px-2.5 py-1.5">
                      <span className="font-mono text-slate-300">{er.requestId}</span>
                      <StatusBadge status={er.status} />
                    </div>
                  ))
                )}
              </div>
            </div>
          </GlassCard>
        )}
      </div>
    </div>
  );
}
