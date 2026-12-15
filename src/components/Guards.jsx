import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext.jsx';
import { Character } from './Characters.jsx';

export function Spinner({ label = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center gap-2 py-16" role="status">
      <Character shape="blob" color="#FACC15" className="w-16 h-16 animate-bounce" />
      <p>{label}</p>
    </div>
  );
}

export function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname)}`} replace />;
  return children;
}

// Frontend guard is cosmetic: every /api/admin/* call is re-checked on the server.
export function RequireAdmin({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <Spinner />;
  if (!user?.isAdmin) return <Navigate to="/" replace state={{ forbidden: true }} />;
  return children;
}

export function AdSlot() {
  return (
    <div className="border-[3px] border-dashed border-black rounded-2xl bg-white/60 min-h-[90px] flex items-center justify-center text-sm text-gray-600" aria-label="Advertisement placeholder">
      Ad placeholder (Pro removes ads)
    </div>
  );
}
