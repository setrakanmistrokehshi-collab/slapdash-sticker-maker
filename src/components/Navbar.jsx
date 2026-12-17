import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Logo } from './Characters.jsx';
import { useAuth } from '../lib/AuthContext.jsx';
import { useGoPro } from './GoProModal.jsx';
import { useToast } from '../lib/ToastContext.jsx';

const LINKS = [
  ['Sticker', '/editor?mode=sticker'],
  ['GIF', '/editor?mode=gif'],
  ['Meme', '/editor?mode=meme'],
  ['Templates', '/templates'],
  ['Library', '/library'],
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const { user, isPro, isAdmin, logout } = useAuth();
  const { showSuccess } = useToast();
  const goPro = useGoPro();
  const link = 'min-h-[44px] inline-flex items-center px-3 rounded-full hover:bg-yellow';

  return (
    <header className="sticky top-0 z-30 bg-cream border-b-[3px] border-black">
      <div className="max-w-6xl mx-auto px-4 flex items-center justify-between gap-3 min-h-[68px]">
        <Link to="/" aria-label="Slapdash home"><Logo /></Link>

        <nav className="hidden lg:flex items-center gap-1" aria-label="Main">
          {LINKS.map(([t, to]) => (
            <NavLink key={t} to={to} className={link}>{t}</NavLink>
          ))}
        </nav>

        <div className="hidden lg:flex items-center gap-2">
          {isAdmin && <Link to="/admin" className={link}>Admin</Link>}
          {user ? (
            <button className={link} onClick={async () => { await logout(); showSuccess('Logged out successfully.'); }}>Log out</button>
          ) : (
            <Link to="/login" className={link}>Log in</Link>
          )}
          {!isPro && <button className="btn-yellow" onClick={() => goPro()}>Go Pro</button>}
          <Link to="/editor" className="btn-blue">Open Editor</Link>
        </div>

        <button className="lg:hidden btn-white !px-3" aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen(!open)}>
          {open ? 'Close' : 'Menu'}
        </button>
      </div>

      {open && (
        <nav id="mobile-nav" className="lg:hidden border-t-[3px] border-black bg-cream px-4 py-3 flex flex-col gap-1" aria-label="Mobile">
          {LINKS.map(([t, to]) => (
            <Link key={t} to={to} className={link} onClick={() => setOpen(false)}>{t}</Link>
          ))}
          {isAdmin && <Link to="/admin" className={link} onClick={() => setOpen(false)}>Admin</Link>}
          {user ? (
            <button className={`${link} justify-start`} onClick={async () => { setOpen(false); await logout(); showSuccess('Logged out successfully.'); }}>Log out</button>
          ) : (
            <Link to="/login" className={link} onClick={() => setOpen(false)}>Log in</Link>
          )}
          <div className="flex gap-2 pt-2">
            {!isPro && <button className="btn-yellow flex-1" onClick={() => { setOpen(false); goPro(); }}>Go Pro</button>}
            <Link to="/editor" className="btn-blue flex-1" onClick={() => setOpen(false)}>Open Editor</Link>
          </div>
        </nav>
      )}
    </header>
  );
}
