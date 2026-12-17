import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Character } from '../components/Characters.jsx';
import { useAuth } from '../lib/AuthContext.jsx';
import { useToast } from '../lib/ToastContext.jsx';

// Only allow same-site relative redirects (prevents open redirects).
const safeNext = (n) => (typeof n === 'string' && /^\/(?![/\\])[A-Za-z0-9/_\-?=&.]*$/.test(n) ? n : '/');

export default function Login({ mode }) {
  const isReg = mode === 'register';
  const { login, register } = useAuth();
  const { showSuccess } = useToast();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setErr('');
    if (isReg && !/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(f.password)) return setErr('Password needs 8+ characters with a letter and a number.');
    setBusy(true);
    try {
      if (isReg) {
        await register(f.name, f.email, f.password);
        showSuccess('Account created. Please log in.');
        nav('/login', { replace: true });
      } else {
        await login(f.email, f.password);
        showSuccess('Logged in successfully.');
        nav(safeNext(sp.get('next')), { replace: true });
      }
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="max-w-md mx-auto px-4 py-12">
      <div className="card p-6 flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <Character shape="blob" color="#F472B6" className="w-16 h-16" />
          <div>
            <h1 className="text-3xl leading-none">{isReg ? 'Create account' : 'Welcome back'}</h1>
            <p className="text-sm text-gray-700">Optional - you can skip and create for free.</p>
          </div>
        </div>
        <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
          {isReg && (
            <div><label className="label" htmlFor="name">Name</label><input id="name" className="input" autoComplete="name" maxLength={60} required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
          )}
          <div><label className="label" htmlFor="email">Email</label><input id="email" type="email" className="input" autoComplete="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
          <div>
            <label className="label" htmlFor="pw">Password</label>
            <div className="relative">
              <input id="pw" type={showPassword ? 'text' : 'password'} className="input pr-20" autoComplete={isReg ? 'new-password' : 'current-password'} required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-sm underline"
                aria-controls="pw"
                aria-pressed={showPassword}
                onClick={() => setShowPassword((visible) => !visible)}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
            {isReg && <p className="text-xs mt-1 text-gray-700">At least 8 characters, with a letter and a number.</p>}
          </div>
          {err && <p role="alert" className="text-red-700">{err}</p>}
          <button className="btn-blue" disabled={busy}>{busy ? 'Please wait...' : isReg ? 'Create account' : 'Log in'}</button>
        </form>
        <p className="text-center">
          {isReg ? 'Have an account? ' : 'New here? '}
          <Link className="underline" to={isReg ? '/login' : '/register'}>{isReg ? 'Log in' : 'Create one'}</Link>
        </p>
        <Link to="/editor" className="btn-white">Skip and start making</Link>
      </div>
    </main>
  );
}
