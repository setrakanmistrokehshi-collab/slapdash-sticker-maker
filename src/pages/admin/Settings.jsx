import { useEffect, useState } from 'react';
import { api } from '../../lib/api.js';
import { useFetch, Err, Panel } from './ui.jsx';
import { useToast } from '../../lib/ToastContext.jsx';

export default function Settings() {
  const { data, error } = useFetch('/admin/settings');
  const { showSuccess } = useToast();
  const [s, setS] = useState(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => {
    if (data) setS(data);
  }, [data]);

  async function save(patch) {
    setErr('');
    setMsg('');
    const next = { ...s, ...patch };
    setS(next);
    try {
      const r = await api('/admin/settings', { method: 'PUT', body: { maintenanceMode: next.maintenanceMode, adsEnabled: next.adsEnabled, watermarkEnabled: next.watermarkEnabled, proPriceDisplay: next.proPriceDisplay } });
      setS(r);
      setMsg('Saved');
      showSuccess('Settings saved.');
    } catch (e) {
      setErr(e.message);
    }
  }
  if (!s) return <Err>{error}</Err>;

  const Toggle = ({ k, label, help }) => (
    <label className="flex items-start gap-3 min-h-[44px]">
      <input type="checkbox" className="w-6 h-6 mt-1" checked={!!s[k]} onChange={(e) => save({ [k]: e.target.checked })} />
      <span><span className="block">{label}</span><span className="text-sm text-gray-700">{help}</span></span>
    </label>
  );

  return (
    <div className="flex flex-col gap-6 max-w-2xl">
      <Panel title="Site switches">
        <div className="flex flex-col gap-3">
          <Toggle k="maintenanceMode" label="Maintenance mode" help="Visitors see 'Slapdash is updating'. Admins can still log in. New saves and checkouts are paused." />
          <Toggle k="adsEnabled" label="Show ads (free users)" help="Placeholder ad slots appear for non-Pro users." />
          <Toggle k="watermarkEnabled" label="Watermark free exports" help="Draws 'Made with Slapdash' on free exports." />
        </div>
      </Panel>
      <Panel title="Pro price display">
        <form onSubmit={(e) => { e.preventDefault(); save({ proPriceDisplay: s.proPriceDisplay }); }} className="flex flex-wrap gap-2 items-end">
          <div><label className="label" htmlFor="pr">Shown on buttons</label><input id="pr" className="input" maxLength={30} value={s.proPriceDisplay} onChange={(e) => setS({ ...s, proPriceDisplay: e.target.value })} /></div>
          <button className="btn-blue">Save</button>
        </form>
        <p className="text-sm text-gray-700 mt-2">Display only. The real price is set on the product in your Bachs dashboard.</p>
      </Panel>
      <Err>{err}</Err>
      {msg && <p role="status" className="chip bg-green self-start">{msg}</p>}
    </div>
  );
}
