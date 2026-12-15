import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Character } from '../components/Characters.jsx';
import { TemplateCard } from './Templates.jsx';
import { api } from '../lib/api.js';
import { STARTERS } from '../lib/starters.js';
import { useAuth } from '../lib/AuthContext.jsx';
import { startCheckout } from '../lib/checkout.js';

function Tag({ children, className = '', style }) {
  return <div className={`card px-5 py-3 font-display font-extrabold text-2xl ${className}`} style={style}>{children}</div>;
}

export default function Home() {
  const { user } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [trending, setTrending] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    api('/templates?trending=true').then((r) => setTrending(r.items)).catch(() => {});
  }, []);

  // Up to 8: admin-picked trending first, then built-in starters.
  const cards = [
    ...trending.map((t) => ({ key: t.id, to: `/editor?template=${t.id}`, name: t.name, type: t.type, imageUrl: t.imageUrl })),
    ...STARTERS.map((t) => ({ key: t.id, to: `/editor?starter=${t.id}`, name: t.name, type: t.type, starter: t })),
  ].slice(0, 8);

  async function buyPack() {
    if (!user) return nav('/login?next=/');
    setBusy(true);
    setErr('');
    try {
      await startCheckout('naija_pack');
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main>
      {loc.state?.forbidden && (
        <p role="alert" className="bg-pink border-b-[3px] border-black text-center py-2">403 - that area is for admins only.</p>
      )}

      {/* HERO */}
      <section className="max-w-6xl mx-auto px-4 pt-10 pb-16 grid lg:grid-cols-2 gap-10 items-center">
        <div className="flex flex-col items-start gap-6">
          <span className="chip bg-yellow uppercase tracking-wider">Sticker, GIF and meme maker</span>
          <h1 className="text-5xl sm:text-7xl leading-[0.95]">
            Make it. <span className="text-blue [text-shadow:2px_2px_0_#000]">Stick it.</span> Send it.
          </h1>
          <p className="text-lg sm:text-xl max-w-lg font-semibold text-gray-800">
            Drop in a photo or pick a template, add your words, and export a die-cut sticker, a looping GIF or a classic meme before the chat moves on.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link to="/editor" className="btn-blue text-lg min-h-[52px]">Start making</Link>
            <a href="#things" className="btn-white text-lg min-h-[52px]">See what you can make</a>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[520px] aspect-square" aria-hidden="true">
          <Character shape="blob" color="#3B82F6" className="absolute left-[2%] top-[4%] w-[46%] -rotate-6" />
          <Character shape="star" color="#FACC15" className="absolute right-0 top-0 w-[36%] rotate-12" />
          <Character shape="cloud" color="#FB923C" className="absolute left-[30%] bottom-[4%] w-[44%] rotate-3" />
          <Tag className="absolute right-[2%] top-[40%] -rotate-6 bg-blue">LOL</Tag>
          <Tag className="absolute left-0 top-[48%] -rotate-12 bg-yellow text-xl">NO THANKS</Tag>
          <Tag className="absolute left-[2%] bottom-[2%] rotate-3 bg-pink text-base max-w-[40%] leading-tight">WHEN THE WIFI IS BACK</Tag>
          <Tag className="absolute right-0 bottom-[10%] -rotate-3 bg-green">NOT READY</Tag>
        </div>
      </section>

      {/* THREE THINGS */}
      <section id="things" className="max-w-6xl mx-auto px-4 py-12 scroll-mt-24">
        <h2 className="text-4xl sm:text-5xl mb-2">Three things, one editor.</h2>
        <p className="mb-8 text-gray-700">Switch between them with a tab. Your photo and your words come along.</p>
        <div className="grid md:grid-cols-3 gap-6">
          {[
            ['Die-cut stickers', 'Cut out your subject and get the white outline automatically. Export a transparent PNG for WhatsApp.', 'blob', '#FACC15', '#3B82F6', 'Make a sticker', 'sticker', 'btn-blue'],
            ['Looping GIFs', 'Turn a photo or a short video clip into a GIF. Trim it, pick a motion, and export a video with sound for WhatsApp.', 'star', '#FB923C', '#FACC15', 'Make a GIF', 'gif', 'btn-yellow'],
            ['Classic memes', 'Top and bottom captions in a heavy meme face, on your own photo or a starter template.', 'cloud', '#DDE1FF', '#FB923C', 'Make a meme', 'meme', 'btn-pink'],
          ].map(([t, d, shape, bg, color, cta, mode, btn]) => (
            <article key={t} className="card p-5 flex flex-col gap-3">
              <div className="rounded-2xl border-[3px] border-black h-44 flex items-center justify-center" style={{ background: bg }}>
                <Character shape={shape} color={color} className="w-32 h-32" />
              </div>
              <h3 className="text-2xl">{t}</h3>
              <p className="text-gray-700 flex-1">{d}</p>
              <Link to={`/editor?mode=${mode}`} className={btn}>{cta}</Link>
            </article>
          ))}
        </div>
      </section>

      {/* THREE STEPS */}
      <section className="bg-white border-y-[3px] border-black mt-8">
        <div className="max-w-6xl mx-auto px-4 py-16">
          <h2 className="text-4xl sm:text-5xl mb-10">Three steps, no sign-up wall.</h2>
          <div className="grid md:grid-cols-3 gap-8">
            {[['1', 'Pick a base', 'Upload a photo or a video clip, or start from a template. For stickers, the background comes off in one click.'], ['2', 'Add your words', 'Type a caption, choose a colour and a size. The canvas updates as you type.'], ['3', 'Export and send', 'Download a PNG, GIF or JPG, or share straight to WhatsApp, X or Facebook.']].map(([n, t, d]) => (
              <div key={n} className="flex gap-4">
                <span className="shrink-0 w-14 h-14 rounded-full border-[3px] border-black bg-yellow shadow-hard grid place-items-center font-display text-3xl">{n}</span>
                <div><h3 className="text-2xl">{t}</h3><p className="text-gray-700">{d}</p></div>
              </div>
            ))}
          </div>
          <p className="mt-8 font-extrabold">Guests create and download for free. An account is only for Pro, packs and your cloud library.</p>
        </div>
      </section>

      {/* TRENDING TEMPLATES */}
      <section className="max-w-6xl mx-auto px-4 py-16">
        <div className="flex items-end justify-between gap-3 mb-6 flex-wrap">
          <h2 className="text-4xl sm:text-5xl">Trending Templates</h2>
          <Link to="/templates" className="btn-white">See all</Link>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {cards.map((c) => <TemplateCard key={c.key} item={c} />)}
        </div>
      </section>

      {/* NAIJA PACK */}
      <section className="max-w-6xl mx-auto px-4">
        <div className="card bg-green p-6 sm:p-10 flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <Character shape="star" color="#FACC15" className="w-24 h-24 hidden sm:block" />
            <div>
              <h2 className="text-3xl sm:text-4xl">Naija Pack - N500</h2>
              <p className="font-extrabold">50 stickers for every group chat moment.</p>
              {err && <p role="alert" className="text-red-800">{err}</p>}
            </div>
          </div>
          <button className="btn-white min-h-[52px] text-lg" disabled={busy} onClick={buyPack}>{busy ? 'Opening...' : 'Buy Pack'}</button>
        </div>
      </section>
    </main>
  );
}
