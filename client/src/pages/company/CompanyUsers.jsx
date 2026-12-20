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
              <Search className="pointer-events-none absolute left-3.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="user_402, Ananya, email..."
                className="w-60 rounded-full border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-4 text-xs text-slate-900 outline-none focus:border-slate-400 focus:bg-white"
              />
            </div>
            <button type="submit" className="rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800">
              Search
            </button>
          </form>
        }
      />
      <ErrorBanner message={error} onRetry={() => load()} />

      <div className="grid gap-6 lg:grid-cols-12">
        <GlassCard className={selected ? 'lg:col-span-7' : 'lg:col-span-12'}>
          <div className="mb-4 flex items-center justify-between text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5 font-medium"><Users className="h-4 w-4 text-indigo-600" /> {pagination.total} customers</span>
            <span className="font-mono">Page {pagination.page} / {pagination.pages || 1}</span>
          </div>
          {loading ? (
            <LoadingState />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="py-2.5 pr-4">User Key</th>
                    <th className="py-2.5 pr-4">Name</th>
                    <th className="py-2.5 pr-4">Email</th>
                    <th className="py-2.5 pr-4">City</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u.userKey} className="hover:bg-slate-50/80">
                      <td className="py-3 pr-4 font-mono text-sky-700">{u.userKey}</td>
                      <td className="py-3 pr-4 font-semibold text-slate-900">{u.name}</td>
                      <td className="py-3 pr-4 font-mono text-[11px] text-slate-500">{u.email}</td>
                      <td className="py-3 pr-4 text-slate-600">{u.city}</td>
                      <td className="py-3 pr-4"><StatusBadge status={u.accountStatus} /></td>
                      <td className="py-3">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => inspectUser(u.userKey)}
                            className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                          >
                            <Eye className="h-3 w-3" /> Inspect
                          </button>
                          <Link
                            to={`/company/lineage?userKey=${u.userKey}`}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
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
          <div className="mt-5 flex justify-end gap-2">
            <button
              disabled={pagination.page <= 1}
              onClick={() => load(search, pagination.page - 1)}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Prev
            </button>
            <button
              disabled={pagination.page >= pagination.pages}
              onClick={() => load(search, pagination.page + 1)}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </GlassCard>

        {selected && (
          <GlassCard className="lg:col-span-5">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">{selected.user.name}</h2>
                <p className="font-mono text-xs text-sky-700">{selected.user.userKey}</p>
              </div>
              <button onClick={() => setSelected(null)} className="rounded-lg px-2.5 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900">Close</button>
            </div>
            <div className="space-y-5 text-xs">
              <div>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Consents (Read-Only)</p>
                <div className="space-y-1.5">
                  {selected.consents.map((c) => (
                    <div key={c.purposeId} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2">
                      <span className="font-mono text-slate-700">{c.purposeId}</span>
                      <StatusBadge status={c.state} />
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Orders ({selected.orders.length})</p>
                <div className="max-h-40 space-y-1.5 overflow-y-auto">
                  {selected.orders.map((o) => (
                    <div key={o.orderId} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2">
                      <span className="font-mono text-sky-700">{o.orderId}</span>
                      <span className="font-mono text-slate-700 tabular-nums">₹{o.amount}</span>
                      <StatusBadge status={o.status} />
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Erasure Requests ({selected.erasureRequests.length})</p>
                {selected.erasureRequests.length === 0 ? (
                  <p className="text-slate-400">None submitted.</p>
                ) : (
                  selected.erasureRequests.map((er) => (
                    <div key={er.requestId} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2">
                      <span className="font-mono text-slate-700">{er.requestId}</span>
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
