import { useState } from 'react';
import { api } from '../../lib/api.js';
import { useFetch, Err, Panel, Table, Td } from './ui.jsx';
import { useToast } from '../../lib/ToastContext.jsx';

const EMPTY = { id: '', name: '', type: 'meme', category: 'General', isTrending: false, file: null };

export default function AdminTemplates() {
  const { data, error, loading, reload } = useFetch('/admin/templates');
  const { showSuccess } = useToast();
  const [f, setF] = useState(EMPTY);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function save(e) {
    e.preventDefault();
    setErr('');
    if (!f.id && !f.file) return setErr('Please choose an image.');
    if (f.file && f.file.size > 10 * 1024 * 1024) return setErr('Image too big, please pick smaller one');
    const form = new FormData();
    form.append('name', f.name);
    form.append('type', f.type);
    form.append('category', f.category);
    form.append('isTrending', String(f.isTrending));
    if (f.file) form.append('image', f.file);
    setBusy(true);
    try {
      await api(f.id ? `/admin/templates/${f.id}` : '/admin/templates', { method: f.id ? 'PUT' : 'POST', form });
      setF(EMPTY);
      e.target.reset();
      reload();
      showSuccess(f.id ? 'Template updated.' : 'Template added.');
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  }
  async function toggle(t) {
    const form = new FormData();
    form.append('name', t.name);
    form.append('type', t.type);
    form.append('category', t.category);
    form.append('isTrending', String(!t.isTrending));
    try {
      await api(`/admin/templates/${t.id}`, { method: 'PUT', form });
      reload();
      showSuccess(t.isTrending ? 'Template removed from trending.' : 'Template marked as trending.');
    } catch (e2) {
      setErr(e2.message);
    }
  }
  async function del(t) {
    if (!window.confirm(`Delete template "${t.name}"?`)) return;
    try {
      await api(`/admin/templates/${t.id}`, { method: 'DELETE' });
      reload();
      showSuccess('Template deleted.');
    } catch (e2) {
      setErr(e2.message);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <Panel title={f.id ? 'Edit template' : 'Add template'}>
        <form onSubmit={save} className="grid sm:grid-cols-2 gap-3 max-w-3xl">
          <div><label className="label" htmlFor="tn">Name</label><input id="tn" required maxLength={60} className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
          <div><label className="label" htmlFor="tt">Type</label>
            <select id="tt" className="input" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}><option value="meme">Meme</option><option value="sticker">Sticker</option><option value="gif">GIF</option></select>
          </div>
          <div><label className="label" htmlFor="tc">Category</label><input id="tc" maxLength={40} className="input" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} /></div>
          <div><label className="label" htmlFor="ti">Image (JPG, PNG, WEBP, GIF, max 10MB){f.id && ' - leave empty to keep'}</label><input id="ti" type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="input pt-2" onChange={(e) => setF({ ...f, file: e.target.files?.[0] || null })} /></div>
          <label className="flex items-center gap-3 min-h-[44px] sm:col-span-2"><input type="checkbox" className="w-6 h-6" checked={f.isTrending} onChange={(e) => setF({ ...f, isTrending: e.target.checked })} /> Trending (shows on the homepage)</label>
          <Err>{err}</Err>
          <div className="flex gap-2 sm:col-span-2">
            <button className="btn-blue" disabled={busy}>{busy ? 'Saving...' : f.id ? 'Save changes' : 'Add template'}</button>
            {f.id && <button type="button" className="btn-white" onClick={() => setF(EMPTY)}>Cancel</button>}
          </div>
        </form>
      </Panel>

      <Err>{error}</Err>
      {loading && !data ? <p role="status">Loading...</p> : (
        <Table head={['Image', 'Name', 'Type', 'Category', 'Trending', 'Actions']} empty="No templates yet. Add one above.">
          {data?.items.map((t) => (
            <tr key={t.id}>
              <Td><img src={t.imageUrl} alt="" className="w-14 h-14 object-cover rounded border-2 border-black" loading="lazy" /></Td>
              <Td>{t.name}</Td><Td className="capitalize">{t.type}</Td><Td>{t.category}</Td>
              <Td><button className={`chip min-h-[36px] ${t.isTrending ? 'bg-yellow' : 'bg-white'}`} aria-pressed={t.isTrending} onClick={() => toggle(t)}>{t.isTrending ? 'Trending' : 'Off'}</button></Td>
              <Td><div className="flex gap-1"><button className="chip bg-white min-h-[36px]" onClick={() => setF({ id: t.id, name: t.name, type: t.type, category: t.category, isTrending: t.isTrending, file: null })}>Edit</button><button className="chip bg-pink min-h-[36px]" onClick={() => del(t)}>Delete</button></div></Td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}
