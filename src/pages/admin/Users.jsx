import { useState } from 'react';
import { api, fmtDate, money } from '../../lib/api.js';
import { useAuth } from '../../lib/AuthContext.jsx';
import { useFetch, Pager, Table, Td, Err, Panel } from './ui.jsx';
import { useToast } from '../../lib/ToastContext.jsx';

const FILTERS = ['all', 'free', 'pro', 'admin', 'banned'];

export default function Users() {
  const { user: me } = useAuth();
  const { showSuccess } = useToast();
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('joined');
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState(null);
  const [err, setErr] = useState('');
  const qs = `search=${encodeURIComponent(q)}&filter=${filter}&sort=${sort}&page=${page}`;
  const { data, error, loading, reload } = useFetch(`/admin/users?${qs}`);

  async function act(fn) {
    setErr('');
    try {
      await fn();
      reload();
      if (detail) setDetail(null);
      showSuccess('User updated.');
    } catch (e) {
      setErr(e.message);
    }
  }
  const patch = (id, part, body) => act(() => api(`/admin/users/${id}/${part}`, { method: 'PATCH', body }));

  async function grant(u) {
    const d = window.prompt('Pro expires on (YYYY-MM-DD). Leave blank for no expiry:', '');
    if (d === null) return;
    if (d && Number.isNaN(Date.parse(d))) return setErr('That date is not valid.');
    patch(u.id, 'pro', { isPro: true, proExpiresAt: d ? new Date(d).toISOString() : null });
  }
  async function view(u) {
    try {
      setDetail(await api(`/admin/users/${u.id}`));
    } catch (e) {
      setErr(e.message);
    }
  }
  async function remove(u) {
    if (!window.confirm(`Delete ${u.email} and all their creations? This cannot be undone.`)) return;
    act(() => api(`/admin/users/${u.id}`, { method: 'DELETE' }));
  }

  return (
    <div className="flex flex-col gap-4">
      <form className="flex flex-wrap gap-2 items-end" onSubmit={(e) => { e.preventDefault(); setPage(1); setQ(search); }}>
        <div className="grow max-w-sm"><label className="label" htmlFor="us">Search email or name</label><input id="us" className="input" value={search} maxLength={60} onChange={(e) => setSearch(e.target.value)} /></div>
        <button className="btn-blue">Search</button>
        <div><label className="label" htmlFor="sortu">Sort by</label>
          <select id="sortu" className="input" value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }}>
            <option value="joined">Joined</option><option value="creations">Creations</option><option value="revenue">Revenue</option>
          </select>
        </div>
        <a className="btn-yellow" href={`/api/admin/users/export?search=${encodeURIComponent(q)}&filter=${filter}&sort=${sort}`}>Export CSV</a>
      </form>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter users">
        {FILTERS.map((f) => (
          <button key={f} aria-pressed={filter === f} className={`chip capitalize min-h-[44px] px-4 ${filter === f ? 'bg-black text-white' : 'bg-white'}`} onClick={() => { setFilter(f); setPage(1); }}>{f}</button>
        ))}
      </div>

      <Err>{err || error}</Err>
      {loading && !data ? <p role="status">Loading...</p> : (
        <Table head={['Name', 'Email', 'Joined', 'Role', 'Creations', 'Packs', 'Pro expires', 'Spent', 'Status', 'Actions']}>
          {data?.items.map((u) => (
            <tr key={u.id}>
              <Td>{u.name}</Td><Td>{u.email}</Td><Td className="whitespace-nowrap">{fmtDate(u.createdAt)}</Td>
              <Td><span className={`chip !min-h-[26px] ${u.role === 'admin' ? 'bg-pink' : u.role === 'pro' ? 'bg-yellow' : 'bg-white'}`}>{u.role}</span></Td>
              <Td>{u.creationsCount}</Td><Td>{(u.purchasedPacks || []).join(', ') || '-'}</Td>
              <Td className="whitespace-nowrap">{u.isPro ? (u.proExpiresAt ? fmtDate(u.proExpiresAt) : 'Never') : '-'}</Td>
              <Td>{money(u.totalSpent)}</Td>
              <Td><span className={`chip !min-h-[26px] ${u.status === 'banned' ? 'bg-red-300' : 'bg-green'}`}>{u.status}</span></Td>
              <Td>
                <div className="flex flex-wrap gap-1">
                  <button className="chip bg-white min-h-[36px]" onClick={() => view(u)}>View</button>
                  {u.id !== me.id && <button className="chip bg-white min-h-[36px]" onClick={() => patch(u.id, 'role', { role: u.isAdmin && u.role === 'admin' ? 'user' : 'admin' })}>{u.role === 'admin' ? 'Remove Admin' : 'Make Admin'}</button>}
                  <button className="chip bg-white min-h-[36px]" onClick={() => grant(u)}>Grant Pro</button>
                  {u.isPro && <button className="chip bg-white min-h-[36px]" onClick={() => patch(u.id, 'pro', { isPro: false })}>Revoke Pro</button>}
                  {u.id !== me.id && <button className="chip bg-white min-h-[36px]" onClick={() => patch(u.id, 'ban', { isBanned: u.status !== 'banned' })}>{u.status === 'banned' ? 'Unban' : 'Ban'}</button>}
                  {u.id !== me.id && <button className="chip bg-pink min-h-[36px]" onClick={() => remove(u)}>Delete</button>}
                </div>
              </Td>
            </tr>
          ))}
        </Table>
      )}
      {data && <Pager page={data.page} pages={data.pages} onPage={setPage} />}

      {detail && (
        <Panel title={`${detail.user.name} (${detail.user.email})`}>
          <button className="btn-white mb-3" onClick={() => setDetail(null)}>Close</button>
          <p>Role: {detail.user.role} | Creations: {detail.user.creationsCount} | Spent: {money(detail.user.totalSpent)}</p>
          <h3 className="text-lg mt-3">Recent creations</h3>
          <ul className="list-disc ml-6">{detail.recent.map((c) => <li key={c._id}>{c.type}: {c.caption || '(no caption)'} ({fmtDate(c.createdAt)})</li>)}{detail.recent.length === 0 && <li>None</li>}</ul>
          <h3 className="text-lg mt-3">Payments</h3>
          <ul className="list-disc ml-6">{detail.payments.map((p) => <li key={p._id}>{p.productId} - {money(p.amount)} - {p.status}</li>)}{detail.payments.length === 0 && <li>None</li>}</ul>
        </Panel>
      )}
    </div>
  );
}
