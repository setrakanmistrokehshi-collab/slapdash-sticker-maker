import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/Characters.jsx';
import { AdSlot } from '../components/Guards.jsx';
import { useAuth } from '../lib/AuthContext.jsx';
import { useSettings } from '../lib/SettingsContext.jsx';
import { api, fmtDate } from '../lib/api.js';
import { readLocal, removeLocal } from '../lib/library.js';
import { useGoPro } from '../components/GoProModal.jsx';
import { useToast } from '../lib/ToastContext.jsx';

export default function Library() {
  const { user, isPro } = useAuth();
  const { adsEnabled } = useSettings();
  const goPro = useGoPro();
  const { showSuccess } = useToast();
  const [local, setLocal] = useState(readLocal());
  const [cloud, setCloud] = useState([]);
  const [err, setErr] = useState('');

  const load = useCallback(() => {
    if (isPro) api('/creations/mine').then((r) => setCloud(r.items)).catch((e) => setErr(e.message));
  }, [isPro]);
  useEffect(load, [load]);

  async function delCloud(id) {
    if (!window.confirm('Delete this creation?')) return;
    try {
      await api(`/creations/${id}`, { method: 'DELETE' });
      setCloud((c) => c.filter((i) => i.id !== id));
      showSuccess('Creation deleted.');
    } catch (e) {
      setErr(e.message);
    }
  }

  const items = isPro ? cloud.map((c) => ({ ...c, thumb: c.imageUrl, cloud: true })) : local;
  return (
    <main className="max-w-6xl mx-auto px-4 py-10 flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-5xl">My Creations</h1>
        <span className="chip bg-white">{isPro ? 'Cloud library (Pro)' : user ? 'Saved on this device' : 'Guest: saved on this device'}</span>
      </div>
      {!isPro && (
        <p className="card p-4 bg-yellow">
          Your library lives in this browser only.{' '}
          <button className="underline" onClick={() => goPro('Keep your library in the cloud, on every device.')}>Go Pro</button> to sync it to your account.
        </p>
      )}
      {err && <p role="alert" className="text-red-700">{err}</p>}
      {items.length === 0 ? (
        <EmptyState title="Nothing saved yet" text="Download a sticker, GIF or meme and it will show up here.">
          <Link to="/editor" className="btn-blue">Start making</Link>
        </EmptyState>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {items.map((i) => (
            <figure key={i.id} className="card overflow-hidden">
              <div className="checker aspect-square grid place-items-center">
                <img src={i.thumb} alt={`${i.type}: ${i.caption || 'untitled'}`} className="w-full h-full object-contain" loading="lazy" />
              </div>
              <figcaption className="p-3 flex items-center justify-between gap-2">
                <span className="min-w-0"><span className="chip bg-yellow !min-h-[26px] capitalize">{i.type}</span><span className="block text-xs text-gray-600 mt-1">{fmtDate(i.createdAt)}</span></span>
                <button className="chip bg-white min-h-[44px]" onClick={() => (i.cloud ? delCloud(i.id) : (removeLocal(i.id), setLocal(readLocal()), showSuccess('Creation deleted.')))} aria-label="Delete creation">Delete</button>
              </figcaption>
            </figure>
          ))}
        </div>
      )}
      {adsEnabled && !isPro && <AdSlot />}
    </main>
  );
}
