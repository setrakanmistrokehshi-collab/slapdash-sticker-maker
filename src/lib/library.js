// Guest / free library lives in localStorage (thumbnails only, newest first, capped).
const KEY = 'slapdash_library_v1';
const MAX = 30;

export function readLocal() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
function write(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // quota full: drop the oldest half and retry once
    try {
      localStorage.setItem(KEY, JSON.stringify(list.slice(0, Math.floor(list.length / 2))));
    } catch {
      /* give up silently */
    }
  }
}
export function addLocal(item) {
  const list = [{ ...item, id: `l_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, createdAt: new Date().toISOString() }, ...readLocal()].slice(0, MAX);
  write(list);
}
export function removeLocal(id) {
  write(readLocal().filter((i) => i.id !== id));
}
