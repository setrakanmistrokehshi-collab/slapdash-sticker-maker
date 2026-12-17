import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Character } from '../components/Characters.jsx';
import { useAuth } from '../lib/AuthContext.jsx';
import { useToast } from '../lib/ToastContext.jsx';

export default function AdminLogin() {
  const { adminLogin, isAdmin, loading } = useAuth();
  const { showSuccess } = useToast();
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && isAdmin) nav('/admin', { replace: true });
  }, [isAdmin, loading, nav]);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await adminLogin(email, password);
      showSuccess('Admin login successful.');
      nav('/admin', { replace: true });
    } catch (e2) {
      setError(e2.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-4 py-12">
      <div className="card p-6 w-full max-w-md flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <Character shape="star" color="#FACC15" className="w-16 h-16" />
          <div>
            <h1 className="text-3xl leading-none">Admin access</h1>
            <p className="text-sm text-gray-700">Authorized personnel only.</p>
          </div>
        </div>
        <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
          <div>
            <label className="label" htmlFor="admin-email">Email</label>
            <input id="admin-email" type="email" className="input" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="admin-password">Password</label>
            <div className="relative">
              <input id="admin-password" type={showPassword ? 'text' : 'password'} className="input pr-20" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
              <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-sm underline" aria-controls="admin-password" aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)}>
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>
          {error && <p role="alert" className="text-red-700">{error}</p>}
          <button className="btn-blue" disabled={busy}>{busy ? 'Please wait...' : 'Log in'}</button>
        </form>
      </div>
    </main>
  );
}
