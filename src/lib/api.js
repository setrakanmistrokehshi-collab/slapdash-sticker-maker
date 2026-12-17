// Same-origin fetch wrapper. Auth is an httpOnly cookie, so no token ever touches JavaScript.
const API_URL = import.meta.env.VITE_API_PROXY === 'true'
  ? ''
  : (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(message, status, fields) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

export async function api(path, { method = 'GET', body, form } = {}) {
  const opts = { method, credentials: 'include', headers: {} };
  if (form) opts.body = form;
  else if (body !== undefined) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  let res;
  try {
    res = await fetch(`${API_URL}/api/v1${path}`, opts);
  } catch {
    throw new ApiError('Network error. Check your connection.', 0);
  }
  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('application/json') ? await res.json().catch(() => ({})) : await res.text();
  if (!res.ok) {
    const message = data?.error || (
      res.status === 429
        ? 'Too many requests. Please wait and try again.'
        : res.status === 503
          ? 'The service is temporarily unavailable. Please try again shortly.'
          : 'Something went wrong. Please try again.'
    );
    throw new ApiError(message, res.status, data?.fields);
  }
  // A 200 that is not JSON means the API is not reachable (e.g. the SPA fallback answered). Never hand HTML to callers.
  if (!ct.includes('application/json')) throw new ApiError('Server unavailable. Please try again.', 503);
  return data;
}

export const money = (n) => `N${Number(n || 0).toLocaleString('en-NG', { maximumFractionDigits: 2 })}`;
export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '-');
export const fmtTime = (d) => (d ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-');
export const fmtBytes = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round((n || 0) / 1024))} KB`);
