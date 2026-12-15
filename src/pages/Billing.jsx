import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Character } from '../components/Characters.jsx';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/AuthContext.jsx';

// The redirect/checkout.completed event proves nothing. We poll the server, which only changes after the verified webhook.
export function BillingSuccess() {
  const { refresh } = useAuth();
  const [state, setState] = useState('waiting');
  const base = useRef(null);

  useEffect(() => {
    let stop = false;
    let tries = 0;
    const sig = (s) => `${s.isPro}|${s.proExpiresAt}|${(s.purchasedPacks || []).join(',')}`;
    async function tick() {
      if (stop) return;
      try {
        const s = await api('/billing/status');
        if (base.current === null) base.current = sig(s);
        else if (sig(s) !== base.current) {
          await refresh();
          return setState('done');
        }
      } catch {
        /* keep trying */
      }
      tries += 1;
      if (tries > 30) return setState('slow');
      setTimeout(tick, 2000);
    }
    tick();
    return () => {
      stop = true;
    };
  }, [refresh]);

  return (
    <main className="max-w-lg mx-auto px-4 py-16">
      <div className="card p-8 text-center flex flex-col items-center gap-4">
        <Character shape="star" color={state === 'done' ? '#4ADE80' : '#FACC15'} className={`w-28 h-28 ${state === 'waiting' ? 'animate-bounce' : ''}`} />
        {state === 'waiting' && (<><h1 className="text-3xl" role="status">Payment successful, activating...</h1><p>This usually takes a few seconds. Do not close this page.</p></>)}
        {state === 'done' && (<><h1 className="text-3xl">You are all set!</h1><p>Your purchase is active.</p><Link to="/editor" className="btn-blue">Back to the editor</Link></>)}
        {state === 'slow' && (<><h1 className="text-3xl">Still confirming</h1><p>Your payment is being confirmed. It will appear in your account shortly. You can keep creating meanwhile.</p><Link to="/editor" className="btn-blue">Open editor</Link></>)}
      </div>
    </main>
  );
}

export function BillingCancel() {
  return (
    <main className="max-w-lg mx-auto px-4 py-16">
      <div className="card p-8 text-center flex flex-col items-center gap-4">
        <Character shape="cloud" color="#FB923C" className="w-28 h-28" />
        <h1 className="text-3xl">Checkout cancelled</h1>
        <p>No charge was made. You can still create for free.</p>
        <Link to="/editor" className="btn-blue">Back to the editor</Link>
      </div>
    </main>
  );
}
