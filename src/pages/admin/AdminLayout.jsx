import { useEffect, useState } from 'react';
import { NavLink, Outlet, Link, useNavigate } from 'react-router-dom';
import { Logo } from '../../components/Characters.jsx';
import { useAuth } from '../../lib/AuthContext.jsx';

const NAV = [['Overview', '/admin', true], ['Users', '/admin/users'], ['Creations', '/admin/creations'], ['Templates', '/admin/templates'], ['Payments', '/admin/payments'], ['Settings', '/admin/settings']];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    document.title = 'Slapdash Admin';
  }, []);
  const item = ({ isActive }) => `min-h-[44px] flex items-center px-4 rounded-xl border-[3px] ${isActive ? 'bg-yellow border-black shadow-hard-sm' : 'border-transparent hover:bg-yellow/50'}`;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      <aside className="lg:w-60 lg:min-h-screen bg-white border-b-[3px] lg:border-b-0 lg:border-r-[3px] border-black p-4 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <Link to="/" aria-label="Back to site"><Logo /></Link>
          <button className="lg:hidden btn-white !px-3" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Close' : 'Menu'}</button>
        </div>
        <nav aria-label="Admin" className={`${open ? 'flex' : 'hidden'} lg:flex flex-col gap-1`}>
          {NAV.map(([t, to, end]) => <NavLink key={t} to={to} end={!!end} className={item} onClick={() => setOpen(false)}>{t}</NavLink>)}
        </nav>
      </aside>
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-cream border-b-[3px] border-black px-4 min-h-[64px] flex items-center justify-between gap-3">
          <h1 className="text-2xl">Admin</h1>
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline">{user?.name}</span>
            <button className="btn-white" onClick={async () => { await logout(); nav('/'); }}>Logout</button>
          </div>
        </header>
        <main className="p-4 sm:p-6 flex-1"><Outlet /></main>
      </div>
    </div>
  );
}
