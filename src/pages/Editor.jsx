import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Character } from '../components/Characters.jsx';
import { AdSlot } from '../components/Guards.jsx';
import { useGoPro } from '../components/GoProModal.jsx';
import { useAuth } from '../lib/AuthContext.jsx';
import { useSettings } from '../lib/SettingsContext.jsx';
import { useToast } from '../lib/ToastContext.jsx';
import { api } from '../lib/api.js';
import { addLocal } from '../lib/library.js';
import { STARTERS } from '../lib/starters.js';
import { COLORS, CREAM, DEFAULTS, FONTS, SHAPES, loadFonts, loopSeconds, makeCanvas, renderFrame } from '../editor/render.js';
import { ALLOWED_TYPES, GIF_WARN_BYTES, MAX_AUDIO, MAX_UPLOAD, MAX_VIDEO, VIDEO_TYPES, exportGif, exportJpg, exportPng, exportVideo, gifLoopSeconds, isVideo, limits, loadImage, loadVideo, pickRecorderMime, saveBlob, seek, shareFile, startVoiceRecording, thumbnail } from '../editor/exporters.js';

const TABS = [['sticker', 'Sticker'], ['gif', 'GIF'], ['meme', 'Meme']];
const MOTIONS = [['bounce', 'Bounce'], ['wiggle', 'Wiggle'], ['spin', 'Spin'], ['none', 'None']];

function Seg({ children, on, ...p }) {
  return <button {...p} aria-pressed={on} className={`chip min-h-[44px] px-4 ${on ? 'bg-black text-white' : 'bg-white'} ${p.className || ''}`}>{children}</button>;
}

export default function Editor() {
  const { isPro } = useAuth();
  const { watermarkEnabled, adsEnabled, proPriceDisplay } = useSettings();
  const { showSuccess } = useToast();
  const goPro = useGoPro();
  const [sp] = useSearchParams();
  const lim = limits(isPro);

  const [s, setS] = useState({ ...DEFAULTS, mode: TABS.some(([m]) => m === sp.get('mode')) ? sp.get('mode') : 'sticker' });
  const [templateName, setTemplateName] = useState('');
  const [msg, setMsg] = useState({ kind: '', text: '' });
  const [bgBusy, setBgBusy] = useState(false);
  const [bgPct, setBgPct] = useState(0);
  const [busy, setBusy] = useState('');
  const [gifPct, setGifPct] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [hd, setHd] = useState(false);
  const [drag, setDrag] = useState(false);
  const [clip, setClip] = useState({ start: 0, len: 3, duration: 0 });
  const [audio, setAudio] = useState({ kind: 'original', url: '', name: '' });
  const [recording, setRecording] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const voiceRef = useRef(null);
  const voiceTimer = useRef(null);
  const previewAudio = useRef(null);
  const videoUrl = useRef('');
  const clipRef = useRef(clip);
  clipRef.current = clip;
  const preCut = useRef(null);
  const canvasRef = useRef(null);
  const dirty = useRef(true);
  const sRef = useRef(s);
  sRef.current = s;
  const set = useCallback((patch) => setS((p) => ({ ...p, ...patch })), []);
  const note = (text, kind = 'info') => setMsg({ text, kind });

  const wm = !isPro && watermarkEnabled ? 'Made with Slapdash' : null;
  const wmRef = useRef(wm);
  wmRef.current = wm;
  const playRef = useRef(playing);
  playRef.current = playing;
  const maxLoopRef = useRef(lim.maxLoop);
  maxLoopRef.current = lim.maxLoop;
  const speedMin = lim.minSpeed;
  const hasVideo = isVideo(s.image);
  const loop = gifLoopSeconds(s, clip, isPro);
  const recMime = pickRecorderMime();

  // ---------- live preview loop (requestAnimationFrame) ----------
  useEffect(() => {
    dirty.current = true;
  }, [s, wm, playing]);

  useEffect(() => {
    const c = canvasRef.current;
    let raf;
    const tick = (now) => {
      const cur = sRef.current;
      const vid = isVideo(cur.image);
      const cl = clipRef.current;
      if (vid && cur.mode === 'gif' && playRef.current) {
        if (cur.image.currentTime >= cl.start + cl.len || cur.image.ended) cur.image.currentTime = cl.start;
        if (cur.image.paused) cur.image.play().catch(() => {});
      }
      const animate = cur.mode === 'gif' && playRef.current && (vid || cur.motion !== 'none');
      if (animate || dirty.current) {
        const sec = loopSeconds(cur.speed, maxLoopRef.current);
        const phase = vid ? Math.min(0.999, Math.max(0, (cur.image.currentTime - cl.start) / cl.len)) : animate ? (now / 1000 / sec) % 1 : 0;
        renderFrame(c, cur, phase, {
          watermark: wmRef.current,
          bg: cur.mode === 'gif' ? CREAM : null,
        });
        dirty.current = false;
      }
      raf = requestAnimationFrame(tick);
    };
    loadFonts().then(() => (dirty.current = true));
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  // ---------- keep a video source in sync with mode / clip / speed ----------
  useEffect(() => {
    const v = s.image;
    if (!isVideo(v)) return;
    v.playbackRate = s.speed;
    v.muted = !(soundOn && audio.kind === 'original' && s.mode === 'gif');
    if (s.mode !== 'gif' || !playing) {
      v.pause();
      seek(v, clip.start).then(() => (dirty.current = true));
    }
  }, [s.image, s.mode, s.speed, playing, clip.start, soundOn, audio.kind]);

  useEffect(
    () => () => {
      if (videoUrl.current) URL.revokeObjectURL(videoUrl.current);
    },
    []
  );

  // ---------- load template / starter from the URL ----------
  useEffect(() => {
    const starter = sp.get('starter');
    const tpl = sp.get('template');
    if (starter) {
      const t = STARTERS.find((x) => x.id === starter);
      if (t) {
        setTemplateName(t.name);
        setS((p) => ({ ...p, mode: t.type, shape: t.shape, color: t.color, caption: t.caption || p.caption, top: t.top || '', bottom: t.bottom || '', motion: t.motion || p.motion, font: t.type === 'meme' ? 'meme' : 'rounded' }));
      }
    } else if (tpl) {
      api('/templates')
        .then(async ({ items }) => {
          const t = items.find((x) => x.id === tpl);
          if (!t) return;
          const img = await loadImage(t.imageUrl, true);
          setTemplateName(t.name);
          setS((p) => ({ ...p, image: img, cutout: false, mode: t.type, font: t.type === 'meme' ? 'meme' : p.font }));
        })
        .catch(() => note('Could not load that template.', 'error'));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------- mode switching keeps photo + captions ----------
  function setMode(mode) {
    setS((p) => ({ ...p, mode, font: mode === 'meme' ? (p.font === 'rounded' ? 'meme' : p.font) : p.font === 'meme' ? 'rounded' : p.font }));
  }

  // ---------- upload ----------
  async function handleVideo(file) {
    if (file.size > MAX_VIDEO) return note('Video too big, please pick one under 50MB', 'error');
    note('Loading video...');
    try {
      const { video, url, duration } = await loadVideo(file);
      if (videoUrl.current) URL.revokeObjectURL(videoUrl.current);
      videoUrl.current = url;
      preCut.current = null;
      setTemplateName('');
      const len = Math.min(duration, lim.maxLoop);
      setClip({ start: 0, len, duration });
      setAudio((a) => (a.kind === 'none' ? { ...a, kind: 'original' } : a));
      setS((p) => ({ ...p, image: video, cutout: false, zoom: 1, pan: { x: 0, y: 0 }, mode: 'gif', motion: 'none', font: p.font === 'meme' ? 'rounded' : p.font }));
      setPlaying(true);
      const long = duration > lim.maxLoop && !isPro;
      note(long ? `Free clips are up to ${lim.maxLoop}s. Pick the part you want below, or go Pro for 10s.` : 'Video ready. Trim it, add sound, then export.', long ? 'warn' : 'ok');
    } catch {
      note('This browser cannot open that video. Try an MP4 (H.264) or WebM file.', 'error');
    }
  }

  async function handleFile(file) {
    if (!file) return;
    if (VIDEO_TYPES.includes(file.type)) return handleVideo(file);
    if (!ALLOWED_TYPES.includes(file.type)) return note('Please pick a JPG, PNG, WEBP or GIF image.', 'error');
    if (file.size > MAX_UPLOAD) return note('Image too big, please pick smaller one', 'error');
    try {
      const url = URL.createObjectURL(file);
      const img = await loadImage(url);
      URL.revokeObjectURL(url);
      preCut.current = null;
      setTemplateName('');
      set({ image: img, cutout: false, zoom: 1, pan: { x: 0, y: 0 } });
      note('');
    } catch {
      note('That image could not be opened.', 'error');
    }
  }

  // ---------- background removal (in the browser only) ----------
  async function removeBg() {
    if (!s.image) return note('Upload a photo first.', 'error');
    if (isVideo(s.image)) return note('Background removal works on photos, not videos.', 'error');
    setBgBusy(true);
    setBgPct(0);
    note('');
    try {
      const max = 1600;
      const k = Math.min(1, max / Math.max(s.image.width, s.image.height));
      const c = makeCanvas(1);
      c.width = Math.round(s.image.width * k);
      c.height = Math.round(s.image.height * k);
      c.getContext('2d').drawImage(s.image, 0, 0, c.width, c.height);
      const src = await new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('blob'))), 'image/png'));
      const { removeBackground } = await import('@imgly/background-removal');
      const out = await removeBackground(src, { output: { format: 'image/png' }, progress: (_k, cur, total) => total && setBgPct(Math.round((cur / total) * 100)) });
      const url = URL.createObjectURL(out);
      const img = await loadImage(url);
      URL.revokeObjectURL(url);
      preCut.current = s.image;
      set({ image: img, cutout: true, zoom: 1, pan: { x: 0, y: 0 } });
    } catch {
      note('Could not remove the background. Try a different photo.', 'error');
    } finally {
      setBgBusy(false);
    }
  }
  function undoCutout() {
    if (preCut.current) set({ image: preCut.current, cutout: false });
    preCut.current = null;
  }

  // ---------- pan by dragging the canvas ----------
  const dragRef = useRef(null);
  const onDown = (e) => {
    if (!s.image) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { x: e.clientX, y: e.clientY, pan: s.pan };
  };
  const onMove = (e) => {
    const d = dragRef.current;
    if (!d) return;
    const k = 1080 / e.currentTarget.getBoundingClientRect().width;
    set({ pan: { x: d.pan.x + (e.clientX - d.x) * k, y: d.pan.y + (e.clientY - d.y) * k } });
  };
  const onUp = () => (dragRef.current = null);

  // ---------- export ----------
  async function record(type, blob) {
    try {
      const thumb = await thumbnail(s, type === 'gif' ? 'gif' : s.mode === 'meme' ? 'meme' : 'sticker');
      const body = { type, caption: s.mode === 'meme' ? [s.top, s.bottom].filter(Boolean).join(' / ') : s.caption, templateName, size: blob.size };
      if (isPro) {
        const tb = await (await fetch(thumb)).blob();
        const form = new FormData();
        form.append('file', tb, tb.type === 'image/webp' ? 'thumb.webp' : 'thumb.png');
        const up = await api('/upload', { method: 'POST', form });
        body.imageUrl = up.url;
        body.publicId = up.publicId;
      } else {
        addLocal({ type, caption: body.caption, thumb });
      }
      await api('/creations', { method: 'POST', body });
    } catch {
      /* saving to the library must never block a download */
    }
  }

  async function doExport(kind) {
    setBusy(kind);
    note('');
    try {
      await loadFonts();
      const size = hd && isPro ? lim.hd : 1080;
      let blob;
      let name;
      let type;
      if (kind === 'gif') {
        const r = await exportGif(s, { isPro, watermark: wm, clip, onProgress: setGifPct });
        blob = r.blob;
        name = 'slapdash.gif';
        type = 'gif';
        if (blob.size > GIF_WARN_BYTES) note('Heads up: this GIF is over 15MB. X and Facebook may reject it. Try a shorter loop or a smaller image.', 'warn');
      } else if (kind === 'video') {
        const r = await exportVideo(s, { isPro, watermark: wm, clip, audio, onProgress: setGifPct });
        blob = r.blob;
        name = `slapdash.${r.ext}`;
        type = 'gif';
        if (!r.hasSound) note('Exported without sound (no audio source selected).', 'warn');
      } else if (kind === 'jpg') {
        blob = await exportJpg(s, { size, watermark: wm });
        name = 'slapdash.jpg';
        type = s.mode === 'meme' ? 'meme' : s.mode === 'gif' ? 'gif' : 'sticker';
      } else {
        blob = await exportPng(s, { size: kind === 'wa' ? 512 : size, watermark: wm });
        name = kind === 'wa' ? 'slapdash-whatsapp-512.png' : 'slapdash.png';
        type = s.mode === 'meme' ? 'meme' : 'sticker';
      }
      await saveBlob(blob, name);
      showSuccess(`${name} saved.`);
      if (kind === 'gif' ? blob.size <= GIF_WARN_BYTES : kind !== 'video') note(`Saved ${name}`, 'ok');
      record(type, blob);
    } catch (e) {
      note(`Export failed: ${e.message || 'try again'}`, 'error');
    } finally {
      setBusy('');
      setGifPct(0);
    }
  }

  // ---------- sound ----------
  function onAudioFile(file) {
    if (!file) return;
    if (!file.type.startsWith('audio/')) return note('Please pick an audio file (MP3, M4A, WAV, OGG).', 'error');
    if (file.size > MAX_AUDIO) return note('Audio too big, please pick one under 10MB', 'error');
    if (audio.url) URL.revokeObjectURL(audio.url);
    setAudio({ kind: 'file', url: URL.createObjectURL(file), name: file.name });
    note('');
  }
  async function toggleRecord() {
    if (recording) {
      clearTimeout(voiceTimer.current);
      const blob = await voiceRef.current.stop();
      setRecording(false);
      if (audio.url) URL.revokeObjectURL(audio.url);
      setAudio({ kind: 'voice', url: URL.createObjectURL(blob), name: 'Voice note' });
      return;
    }
    try {
      voiceRef.current = await startVoiceRecording();
      setRecording(true);
      voiceTimer.current = setTimeout(toggleRecord, lim.maxLoop * 1000); // auto-stops at the clip limit
    } catch {
      note('Microphone permission was blocked. Allow it in your browser settings to record.', 'error');
    }
  }
  function previewSound() {
    const a = previewAudio.current;
    if (audio.kind === 'original') return setSoundOn((v) => !v);
    if (!a || !audio.url) return;
    if (a.paused) a.play().catch(() => {});
    else a.pause();
  }
  const pickSound = (kind) => {
    setSoundOn(false);
    previewAudio.current?.pause();
    if (kind === 'none' || kind === 'original') setAudio((a) => ({ ...a, kind }));
  };

  // ---------- share ----------
  const site = typeof window !== 'undefined' ? window.location.origin : '';
  const shareText = 'Made with Slapdash. Make it. Stick it. Send it.';
  const open = (url) => window.open(url, '_blank', 'noopener,noreferrer');
  async function shareWhatsApp() {
    try {
      await loadFonts();
      const blob = await exportPng(s, { size: 1080, watermark: wm });
      if (await shareFile(blob, 'slapdash.png', shareText)) return;
    } catch {
      /* fall through to link */
    }
    open(`https://wa.me/?text=${encodeURIComponent(`${shareText} ${site}`)}`);
  }
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(site);
      note('Link copied', 'ok');
    } catch {
      note('Could not copy. Long-press the address bar instead.', 'error');
    }
  }

  const exportLabel = s.mode === 'gif' ? 'Download GIF' : s.mode === 'meme' ? 'Download JPG' : 'Download PNG';
  const primary = () => doExport(s.mode === 'gif' ? 'gif' : s.mode === 'meme' ? 'jpg' : 'png');
  const label = s.mode === 'sticker' ? '1080x1080 • Transparent' : s.mode === 'gif' ? `1080x1080 • Looping • ${loop.toFixed(1)}s` : '1080x1080 • JPG';
  const msgColor = useMemo(() => ({ ok: 'bg-green', warn: 'bg-yellow', error: 'bg-pink', info: 'bg-white' }[msg.kind || 'info']), [msg.kind]);

  return (
    <main className="max-w-6xl mx-auto px-4 py-6 pb-28 lg:pb-10">
      {/* top bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex gap-2" role="group" aria-label="What are you making">
          {TABS.map(([m, t]) => <Seg key={m} on={s.mode === m} onClick={() => setMode(m)}>{t}</Seg>)}
        </div>
        {!isPro && <button className="btn-yellow" onClick={() => goPro('Remove the watermark, export in HD and make longer GIFs.')}>Go Pro - {proPriceDisplay}</button>}
      </div>

      <div className="grid lg:grid-cols-[3fr_2fr] gap-6 items-start">
        {/* ---------------- canvas ---------------- */}
        <section className="flex flex-col gap-3" aria-label="Canvas">
          <div
            className={`card overflow-hidden relative ${s.mode === 'sticker' ? 'checker' : ''} ${drag ? 'ring-4 ring-blue' : ''}`}
            style={s.mode === 'gif' ? { background: CREAM } : undefined}
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); handleFile(e.dataTransfer.files?.[0]); }}
          >
            <canvas
              ref={canvasRef}
              width={540}
              height={540}
              className="block w-full h-auto"
              style={{ touchAction: s.image ? 'none' : 'auto', cursor: s.image ? 'grab' : 'default' }}
              role="img"
              aria-label={`${s.mode} preview`}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
            />
          </div>
          <p className="text-sm text-gray-700">{label}{!s.image && ' • Drop a photo or video on the canvas, or tap Upload'}</p>

          <div className="flex flex-wrap gap-2 items-center">
            <label className="btn-blue cursor-pointer focus-within:outline focus-within:outline-[3px]">
              Upload photo or video
              <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime" className="sr-only" onChange={(e) => { handleFile(e.target.files?.[0]); e.target.value = ''; }} />
            </label>
            <button className="btn-white" aria-label="Zoom out" onClick={() => set({ zoom: Math.max(0.3, s.zoom - 0.1) })}>-</button>
            <span className="chip bg-white min-w-[64px] justify-center" aria-live="polite">{Math.round(s.zoom * 100)}%</span>
            <button className="btn-white" aria-label="Zoom in" onClick={() => set({ zoom: Math.min(4, s.zoom + 0.1) })}>+</button>
            <button className="btn-white" onClick={() => set({ zoom: 1, pan: { x: 0, y: 0 } })}>Recenter</button>
          </div>

          <div role="group" aria-label="Shape" className="flex flex-wrap gap-2 items-center">
            <span className="label !mb-0 mr-1">Shape</span>
            {Object.entries(SHAPES).map(([k, v]) => (
              <Seg key={k} on={s.shape === k} disabled={s.cutout} onClick={() => set({ shape: k })}>
                <Character shape={k} color={s.color} className="w-5 h-5 mr-1" />{v.label}
              </Seg>
            ))}
            {s.cutout && <span className="text-sm">Cutout active (shape ignored)</span>}
          </div>
        </section>

        {/* ---------------- panel ---------------- */}
        <section className="card p-5 flex flex-col gap-5" aria-label="Edit">
          {s.mode === 'meme' ? (
            <>
              <div><label className="label" htmlFor="top">Top text</label><input id="top" className="input" maxLength={100} value={s.top} onChange={(e) => set({ top: e.target.value })} placeholder="WHEN THE WIFI IS BACK" /></div>
              <div><label className="label" htmlFor="bottom">Bottom text</label><input id="bottom" className="input" maxLength={100} value={s.bottom} onChange={(e) => set({ bottom: e.target.value })} placeholder="NOT READY" /></div>
            </>
          ) : (
            <div><label className="label" htmlFor="cap">Caption</label><input id="cap" className="input" maxLength={100} value={s.caption} onChange={(e) => set({ caption: e.target.value })} /></div>
          )}

          <div>
            <label className="label" htmlFor="size">Text size: {s.textSize}px</label>
            <input id="size" type="range" min={20} max={120} value={s.textSize} onChange={(e) => set({ textSize: +e.target.value })} className="w-full min-h-[44px] accent-black" />
          </div>

          <div role="group" aria-label="Character colour">
            <span className="label">Character colour</span>
            <div className="flex flex-wrap gap-2">
              {COLORS.map((c) => (
                <button key={c.hex} aria-label={c.name} aria-pressed={s.color === c.hex} onClick={() => set({ color: c.hex })} className="w-11 h-11 rounded-full border-[3px] border-black" style={{ background: c.hex, boxShadow: s.color === c.hex ? '0 0 0 3px #fff, 0 0 0 6px #000' : undefined }} />
              ))}
            </div>
          </div>

          <div role="group" aria-label="Font">
            <span className="label">Font</span>
            <div className="flex flex-wrap gap-2">
              {Object.entries(FONTS).map(([k, f]) => <Seg key={k} on={s.font === k} onClick={() => set({ font: k })}>{f.label}</Seg>)}
            </div>
          </div>

          {s.mode !== 'meme' && (
            <div className="flex flex-col gap-2">
              <label className="flex items-center gap-3 min-h-[44px] font-extrabold">
                <input type="checkbox" className="w-6 h-6 accent-black" checked={s.outline} onChange={(e) => set({ outline: e.target.checked })} />
                White cut-out outline
              </label>
              {s.outline && (
                <div>
                  <label className="label" htmlFor="thick">Outline thickness: {s.thickness}px</label>
                  <input id="thick" type="range" min={4} max={40} value={s.thickness} onChange={(e) => set({ thickness: +e.target.value })} className="w-full min-h-[44px] accent-black" />
                </div>
              )}
            </div>
          )}

          <div>
            <button className="btn-pink w-full" disabled={bgBusy || !s.image || hasVideo} onClick={removeBg}>
              {bgBusy ? `Removing background... ${bgPct}%` : 'Remove Background'}
            </button>
            {s.cutout && preCut.current && <button className="underline mt-2 min-h-[44px]" onClick={undoCutout}>Undo cutout</button>}
            {bgBusy && <p className="text-sm mt-1" role="status">First run downloads the AI model (a few MB). It runs on your device; your photo is never uploaded.</p>}
          </div>

          {s.mode === 'gif' && (
            <div className="flex flex-col gap-3 border-t-[3px] border-black pt-4">
              <div role="group" aria-label="Motion">
                <span className="label">Motion</span>
                <div className="flex flex-wrap gap-2">{MOTIONS.map(([k, t]) => <Seg key={k} on={s.motion === k} onClick={() => set({ motion: k })}>{t}</Seg>)}</div>
              </div>
              <div>
                <label className="label" htmlFor="speed">Speed: {s.speed.toFixed(1)}x</label>
                <input id="speed" type="range" min={speedMin} max={2} step={0.1} value={Math.max(speedMin, s.speed)} onChange={(e) => set({ speed: +e.target.value })} className="w-full min-h-[44px] accent-black" />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="chip bg-white">Looping {'•'} {loop.toFixed(1)}s</span>
                <button className="btn-white" onClick={() => setPlaying((p) => !p)}>{playing ? 'Pause' : 'Play'}</button>
              </div>
              {!isPro && <p className="text-sm">Free GIFs loop up to 3s. <button className="underline" onClick={() => goPro('GIFs up to 10 seconds.')}>Go Pro</button> for 10s.</p>}

              {hasVideo && (
                <div className="flex flex-col gap-2" role="group" aria-label="Trim video">
                  <span className="label !mb-0">Trim your clip ({clip.duration.toFixed(1)}s video)</span>
                  <label className="text-sm" htmlFor="cstart">Start: {clip.start.toFixed(1)}s</label>
                  <input id="cstart" type="range" min={0} max={Math.max(0, clip.duration - 0.5)} step={0.1} value={clip.start} className="w-full min-h-[44px] accent-black"
                    onChange={(e) => { const st = +e.target.value; setClip((c) => ({ ...c, start: st, len: Math.min(c.len, Math.max(0.5, c.duration - st), lim.maxLoop) })); if (isVideo(s.image)) s.image.currentTime = st; }} />
                  <label className="text-sm" htmlFor="clen">Length: {clip.len.toFixed(1)}s (max {Math.min(lim.maxLoop, clip.duration - clip.start).toFixed(1)}s)</label>
                  <input id="clen" type="range" min={0.5} max={Math.max(0.5, Math.min(lim.maxLoop, clip.duration - clip.start))} step={0.1} value={Math.min(clip.len, Math.max(0.5, Math.min(lim.maxLoop, clip.duration - clip.start)))} className="w-full min-h-[44px] accent-black"
                    onChange={(e) => setClip((c) => ({ ...c, len: +e.target.value }))} />
                </div>
              )}

              <div role="group" aria-label="Sound" className="flex flex-col gap-2 border-t-[3px] border-black pt-3">
                <span className="label !mb-0">Sound</span>
                <div className="flex flex-wrap gap-2">
                  <Seg on={audio.kind === 'original'} disabled={!hasVideo} onClick={() => pickSound('original')}>Original</Seg>
                  <label className={`chip min-h-[44px] px-4 cursor-pointer ${audio.kind === 'file' ? 'bg-black text-white' : 'bg-white'}`}>
                    Upload audio
                    <input type="file" accept="audio/*" className="sr-only" onChange={(e) => { onAudioFile(e.target.files?.[0]); e.target.value = ''; }} />
                  </label>
                  <Seg on={recording || audio.kind === 'voice'} onClick={toggleRecord}>{recording ? 'Stop recording' : 'Record voice'}</Seg>
                  <Seg on={audio.kind === 'none'} onClick={() => pickSound('none')}>No sound</Seg>
                </div>
                {audio.name && (audio.kind === 'file' || audio.kind === 'voice') && <p className="text-sm truncate">Using: {audio.name}</p>}
                {audio.kind !== 'none' && (audio.kind === 'original' ? hasVideo : !!audio.url) && (
                  <button className="btn-white self-start" onClick={previewSound}>{soundOn ? 'Mute preview' : 'Play sound preview'}</button>
                )}
                {audio.url && <audio ref={previewAudio} src={audio.url} className="sr-only" />}
                <p className="text-sm text-gray-700">GIFs cannot carry sound. Export the video to keep it. WhatsApp sound stickers play on tap and loop three times.</p>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-3 border-t-[3px] border-black pt-4">
            <div className="flex flex-wrap gap-2">
              <button className={`chip min-h-[44px] px-4 ${hd && isPro ? 'bg-black text-white' : 'bg-white'}`} aria-pressed={hd && isPro} onClick={() => (isPro ? setHd(!hd) : goPro('HD 2048x2048 exports.'))}>HD 2048 {!isPro && '(Pro)'}</button>
              {wm && <button className="chip min-h-[44px] px-4 bg-yellow" onClick={() => goPro('Export with no watermark.')}>Remove watermark (Pro)</button>}
            </div>
            {s.mode === 'gif' && (
              <div className="flex flex-col gap-1">
                <button className="btn-pink" disabled={!!busy || !recMime} onClick={() => doExport('video')}>
                  {busy === 'video' ? `Recording... ${Math.round(gifPct * 100)}%` : 'Video with sound (WhatsApp sticker)'}
                </button>
                <p className="text-sm text-gray-700">
                  {recMime ? 'In WhatsApp: sticker keyboard, Create sticker, pick this video, then choose Original audio.' : 'This browser cannot record video. Use Chrome, Edge or Safari 17+.'}
                </p>
              </div>
            )}
            <div className="grid grid-cols-3 gap-2">
              <button className="btn-blue !px-2" disabled={!!busy} onClick={() => doExport('png')}>{busy === 'png' ? '...' : 'PNG'}</button>
              <button className="btn-yellow !px-2" disabled={!!busy} onClick={() => doExport('gif')}>{busy === 'gif' ? `${Math.round(gifPct * 100)}%` : 'GIF'}</button>
              <button className="btn-orange !px-2" disabled={!!busy} onClick={() => doExport('jpg')}>{busy === 'jpg' ? '...' : 'JPG'}</button>
            </div>
            <div className="sr-only">Download PNG, Download GIF, Download JPG</div>
            {s.mode === 'sticker' && <button className="btn-green" disabled={!!busy} onClick={() => doExport('wa')}>WhatsApp sticker 512x512 PNG</button>}
            <p className="text-sm text-gray-700">Keep GIF under 15MB for X/Facebook. GIFs export at {lim.gifSize}px.</p>

            <div role="group" aria-label="Share" className="flex flex-wrap gap-2">
              <button className="btn-green !px-4" onClick={shareWhatsApp}>WhatsApp</button>
              <button className="btn-white !px-4" onClick={() => open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(site)}`)}>X</button>
              <button className="btn-white !px-4" onClick={() => open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(site)}`)}>Facebook</button>
              <button className="btn-white !px-4" onClick={copyLink}>Copy Link</button>
            </div>
            {msg.text && <p role="status" className={`card ${msgColor} !shadow-none px-3 py-2 text-sm`}>{msg.text}</p>}
          </div>
          {adsEnabled && !isPro && <AdSlot />}
        </section>
      </div>

      {/* sticky mobile bar */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-20 bg-cream border-t-[3px] border-black p-3 flex gap-2">
        {!isPro && <button className="btn-yellow flex-1" onClick={() => goPro()}>Go Pro</button>}
        <button className="btn-blue flex-[2]" disabled={!!busy} onClick={primary}>{busy ? 'Working...' : exportLabel}</button>
      </div>
    </main>
  );
}
