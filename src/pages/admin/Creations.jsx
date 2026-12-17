import { useState } from 'react';
import { api, fmtBytes, fmtTime } from '../../lib/api.js';
import { useToast } from '../../lib/ToastContext.jsx';
import { useFetch, Kpi, Pager, Table, Td, Err } from './ui.jsx';

export default function Creations() {
  const { showSuccess } = useToast();
  const [type, setType] = useState('all');
  const [flagged, setFlagged] = useState(false);
  const [page, setPage] = useState(1);
  const [err, setErr] = useState('');
  const { data, error, loading, reload } = useFetch(`/admin/creations?type=${type}&flagged=${flagged}&page=${page}`);

  async function run(fn, message) {
    setErr('');
    try {
      await fn();
      reload();
      showSuccess(message);
    } catch (e) {
      setErr(e.message);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-4 max-w-xl">
        <Kpi label="Most used template" value={data?.stats.mostUsedTemplate || '-'} />
        <Kpi label="Most popular caption word" value={data?.stats.popularWord || '-'} />
      </div>
      <div className="flex flex-wrap gap-2 items-center" role="group" aria-label="Filters">
        {['all', 'sticker', 'gif', 'meme'].map((t) => (
          <button key={t} aria-pressed={type === t} className={`chip capitalize min-h-[44px] px-4 ${type === t ? 'bg-black text-white' : 'bg-white'}`} onClick={() => { setType(t); setPage(1); }}>{t}</button>
        ))}
        <label className="flex items-center gap-2 min-h-[44px]"><input type="checkbox" className="w-5 h-5" checked={flagged} onChange={(e) => { setFlagged(e.target.checked); setPage(1); }} /> Flagged only</label>
      </div>
      <Err>{err || error}</Err>
      {loading && !data ? <p role="status">Loading...</p> : (
        <Table head={['Thumbnail', 'Type', 'Caption', 'Creator', 'Created', 'Size', 'Actions']} empty="No creations match.">
          {data?.items.map((c) => (
            <tr key={c.id} className={c.flagged ? 'bg-pink/30' : ''}>
              <Td>{c.imageUrl ? <img src={c.imageUrl} alt="" className="w-14 h-14 object-contain checker rounded border-2 border-black" loading="lazy" /> : <span className="text-gray-600">no image</span>}</Td>
              <Td className="capitalize">{c.type}</Td>
              <Td className="max-w-[16rem] truncate">{c.caption || '-'}</Td>
              <Td>{c.creator}</Td><Td className="whitespace-nowrap">{fmtTime(c.createdAt)}</Td><Td>{fmtBytes(c.size)}</Td>
              <Td>
                <div className="flex flex-wrap gap-1">
                  {c.imageUrl && <a className="chip bg-white min-h-[36px]" href={c.imageUrl} target="_blank" rel="noopener noreferrer">View</a>}
                  <button className="chip bg-white min-h-[36px]" onClick={() => run(() => api(`/admin/creations/${c.id}/flag`, { method: 'PATCH' }), c.flagged ? 'Creation unflagged.' : 'Creation flagged.')}>{c.flagged ? 'Unflag' : 'Flag'}</button>
                  <button className="chip bg-pink min-h-[36px]" onClick={() => window.confirm('Delete this creation?') && run(() => api(`/admin/creations/${c.id}`, { method: 'DELETE' }), 'Creation deleted.')}>Delete</button>
                </div>
              </Td>
            </tr>
          ))}
        </Table>
      )}
      {data && <Pager page={data.page} pages={data.pages} onPage={setPage} />}
    </div>
  );
}
