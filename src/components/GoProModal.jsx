import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Character } from './Characters.jsx';
import { useAuth } from '../lib/AuthContext.jsx';
import { useSettings } from '../lib/SettingsContext.jsx';
import { startCheckout } from '../lib/checkout.js';

const Ctx = createContext(() => {});
export const useGoPro = () => useContext(Ctx);

export function GoProProvider({ children }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const show = useCallback((why = '') => {
    setReason(why);
    setOpen(true);
  }, []);
  return (
    <Ctx.Provider value={show}>
      {children}
      {open && <Modal reason={reason} onClose={() => setOpen(false)} />}
    </Ctx.Provider>
  );
}

function Modal({ reason, onClose }) {
  const { user } = useAuth();
  const { proPriceDisplay } = useSettings();
  const nav = useNavigate();
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const ref = useRef(null);

  useEffect(() => {
    const prev = document.activeElement;
    ref.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
  }, [onClose]);

  async function buy(id) {
    if (!user) {
      onClose();
      return nav('/login?next=/editor');
    }
    setBusy(id);
    setErr('');
    try {
      await startCheckout(id);
      onClose();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="pro-title" tabIndex={-1} ref={ref} className="card max-w-md w-full p-6 flex flex-col gap-4 outline-none" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3">
          <Character shape="star" color="#FACC15" className="w-16 h-16" />
          <div>
            <h2 id="pro-title" className="text-3xl leading-none">Go Pro</h2>
            <p className="text-gray-700">{reason || 'Unlock the good stuff.'}</p>
          </div>
        </div>
        <ul className="grid gap-1 font-bold">
          <li>No watermark on exports</li>
          <li>HD 2048x2048 stickers and memes</li>
          <li>GIFs up to 10 seconds</li>
          <li>No ads, cloud library on every device</li>
        </ul>
        {err && <p role="alert" className="text-red-700">{err}</p>}
        <div className="grid gap-2">
          <button className="btn-yellow" disabled={!!busy} onClick={() => buy('slapdash_pro_monthly')}>
            {busy === 'slapdash_pro_monthly' ? 'Opening checkout...' : `Pro Monthly - ${proPriceDisplay}`}
          </button>
          <button className="btn-pink" disabled={!!busy} onClick={() => buy('slapdash_pro_yearly')}>
            {busy === 'slapdash_pro_yearly' ? 'Opening checkout...' : 'Pro Yearly - N8,000/yr'}
          </button>
          <button className="btn-white" onClick={onClose}>Maybe later</button>
        </div>
      </div>
    </div>
  );
}
