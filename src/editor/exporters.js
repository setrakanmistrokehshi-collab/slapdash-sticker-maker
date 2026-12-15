import GIF from 'gif.js';
import gifWorkerUrl from 'gif.js/dist/gif.worker.js?url';
import { renderFrame, makeCanvas, toBlob, flatten, loopSeconds, CREAM } from './render.js';

export const GIF_WARN_BYTES = 15 * 1024 * 1024;
export const MAX_UPLOAD = 10 * 1024 * 1024;
export const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export function limits(isPro) {
  return { maxLoop: isPro ? 10 : 3, gifSize: isPro ? 720 : 480, hd: isPro ? 2048 : 1080, minSpeed: isPro ? 0.2 : 0.5 };
}

export async function exportPng(s, { size, watermark }) {
  const c = makeCanvas(size);
  renderFrame(c, { ...s, mode: s.mode === 'meme' ? 'meme' : 'sticker' }, 0, { watermark });
  return toBlob(c, 'image/png');
}

export async function exportJpg(s, { size, watermark }) {
  const c = makeCanvas(size);
  renderFrame(c, s, 0, { watermark, bg: s.mode === 'meme' ? null : CREAM });
  return toBlob(flatten(c, '#fff'), 'image/jpeg', 0.92);
}

export const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];
export const MAX_VIDEO = 50 * 1024 * 1024;
export const MAX_AUDIO = 10 * 1024 * 1024;
export const isVideo = (x) => typeof HTMLVideoElement !== 'undefined' && x instanceof HTMLVideoElement;

// Videos are decoded and processed on the device only; nothing is uploaded.
export function loadVideo(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    const fail = () => {
      URL.revokeObjectURL(url);
      reject(new Error('VIDEO_UNSUPPORTED'));
    };
    const timer = setTimeout(fail, 20000);
    v.onerror = () => {
      clearTimeout(timer);
      fail();
    };
    v.onloadeddata = () => {
      clearTimeout(timer);
      if (!v.videoWidth) return fail();
      resolve({ video: v, url, duration: Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 10 });
    };
    v.src = url;
  });
}

export function seek(v, t) {
  return new Promise((resolve) => {
    if (Math.abs(v.currentTime - t) < 0.001) return resolve();
    const done = () => {
      v.removeEventListener('seeked', done);
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(done, 2000);
    v.addEventListener('seeked', done);
    v.currentTime = t;
  });
}

export const gifLoopSeconds = (s, clip, isPro) => {
  const lim = limits(isPro);
  return isVideo(s.image) ? Math.min(clip.len / s.speed, lim.maxLoop) : loopSeconds(s.speed, lim.maxLoop);
};

// GIF is encoded in the browser (gif.js web workers). 20 frames free; more on Pro for long loops.
// GIF has no sound and no partial transparency, so frames sit on the cream background.
// A video source is sampled by seeking through the chosen clip.
export async function exportGif(s, { isPro, watermark, clip, onProgress }) {
  const lim = limits(isPro);
  const loop = gifLoopSeconds(s, clip, isPro);
  const frames = isPro ? Math.min(100, Math.max(20, Math.round(loop * 10))) : 20;
  const delay = Math.max(20, Math.round((loop * 1000) / frames));
  const gifState = { ...s, mode: s.mode === 'meme' ? 'meme' : 'gif' };
  const vid = isVideo(s.image);
  const wasPlaying = vid && !s.image.paused;
  if (vid) s.image.pause();
  const gif = new GIF({ workers: 2, quality: 10, width: lim.gifSize, height: lim.gifSize, workerScript: gifWorkerUrl, background: CREAM });
  const c = makeCanvas(lim.gifSize);
  for (let i = 0; i < frames; i++) {
    if (vid) await seek(s.image, clip.start + (i / frames) * clip.len);
    renderFrame(c, gifState, i / frames, { watermark, bg: CREAM });
    gif.addFrame(c, { copy: true, delay });
    onProgress?.((i + 1) / frames / 2);
  }
  if (wasPlaying) s.image.play().catch(() => {});
  return new Promise((resolve, reject) => {
    gif.on('progress', (p) => onProgress?.(0.5 + p / 2));
    gif.on('finished', (blob) => resolve({ blob, loop, frames }));
    gif.on('abort', () => reject(new Error('GIF cancelled')));
    gif.render();
  });
}

export function pickRecorderMime() {
  if (typeof MediaRecorder === 'undefined') return '';
  // MP4 only when it is real H.264 + AAC (what WhatsApp and iPhones play); otherwise WebM.
  const list = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  return list.find((m) => MediaRecorder.isTypeSupported(m)) || '';
}

// Video WITH sound (real time recording of the canvas + chosen audio). This is the file to feed into
// WhatsApp's own "Create sticker" flow, which turns a video into a sound sticker.
// audio = { kind: 'original' | 'file' | 'voice' | 'none', url }
export async function exportVideo(s, { isPro, watermark, clip, audio, onProgress }) {
  const mime = pickRecorderMime();
  if (!mime) throw new Error('This browser cannot record video. Try Chrome, Edge or Safari 17+.');
  const lim = limits(isPro);
  const vid = isVideo(s.image);
  const duration = gifLoopSeconds(s, clip, isPro);
  const c = makeCanvas(lim.gifSize);
  const state = { ...s, mode: s.mode === 'meme' ? 'meme' : 'gif' };
  const useOriginal = audio.kind === 'original' && vid;
  const useExtra = (audio.kind === 'file' || audio.kind === 'voice') && !!audio.url;

  const AC = window.AudioContext || window.webkitAudioContext;
  const ac = new AC();
  await ac.resume();
  const dest = ac.createMediaStreamDestination();

  // A private, unmuted copy of the clip feeds frames AND audio. Routing through WebAudio keeps the speakers silent while recording.
  let ev = null;
  if (vid) {
    ev = document.createElement('video');
    ev.playsInline = true;
    ev.preload = 'auto';
    ev.src = s.image.src;
    await new Promise((r) => {
      ev.onloadeddata = r;
      ev.onerror = r;
    });
    await seek(ev, clip.start);
    ev.playbackRate = s.speed;
    if (useOriginal) ac.createMediaElementSource(ev).connect(dest);
    else ev.muted = true;
    state.image = ev;
  }
  let aud = null;
  if (useExtra) {
    aud = new Audio(audio.url);
    ac.createMediaElementSource(aud).connect(dest);
  }

  const stream = c.captureStream(30);
  if (useOriginal || useExtra) dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2500000 });
  const chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const stopped = new Promise((r) => (rec.onstop = r));

  rec.start(250);
  const t0 = performance.now();
  if (ev) await ev.play();
  if (aud) await aud.play();
  await new Promise((resolve) => {
    const tick = (now) => {
      const el = (now - t0) / 1000;
      const phase = ev ? Math.min(0.999, Math.max(0, (ev.currentTime - clip.start) / clip.len)) : (el / duration) % 1;
      renderFrame(c, state, phase, { watermark, bg: CREAM });
      onProgress?.(Math.min(1, el / duration));
      if (el >= duration) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  rec.stop();
  ev?.pause();
  aud?.pause();
  await stopped;
  stream.getTracks().forEach((t) => t.stop());
  ac.close().catch(() => {});
  const type = mime.split(';')[0];
  return { blob: new Blob(chunks, { type }), ext: type === 'video/mp4' ? 'mp4' : 'webm', duration, hasSound: useOriginal || useExtra };
}

// Voice note recorder (needs microphone permission; audio never leaves the device).
export async function startVoiceRecording() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const mime = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'].find((m) => MediaRecorder.isTypeSupported(m)) || '';
  const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
  const chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const stopped = new Promise((r) => (rec.onstop = r));
  rec.start();
  return {
    stop: async () => {
      if (rec.state !== 'inactive') rec.stop();
      stream.getTracks().forEach((t) => t.stop());
      await stopped;
      return new Blob(chunks, { type: rec.mimeType || mime || 'audio/webm' });
    },
  };
}

export async function thumbnail(s, mode) {
  const c = makeCanvas(256);
  renderFrame(c, { ...s, mode }, 0, { bg: mode === 'gif' ? CREAM : null });
  const url = c.toDataURL('image/webp', 0.8);
  return url.startsWith('data:image/webp') ? url : c.toDataURL('image/png');
}

// Save to device. Mobile-friendly: Web Share (files) when it is the only way, else a normal download.
export async function saveBlob(blob, filename) {
  const ua = navigator.userAgent || '';
  const isiOS = /iPad|iPhone|iPod/.test(ua) || (ua.includes('Mac') && 'ontouchend' in document);
  if (isiOS && navigator.canShare) {
    const file = new File([blob], filename, { type: blob.type });
    if (navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'Slapdash' });
        return;
      } catch (e) {
        if (e?.name === 'AbortError') return;
      }
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export async function shareFile(blob, filename, text) {
  if (navigator.canShare) {
    const file = new File([blob], filename, { type: blob.type });
    if (navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], text });
      return true;
    }
  }
  return false;
}

export function loadImage(src, cross = false) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (cross) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load image'));
    img.src = src;
  });
}
