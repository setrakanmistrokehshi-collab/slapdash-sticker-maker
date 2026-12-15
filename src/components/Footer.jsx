import { Link } from 'react-router-dom';
import { Logo } from './Characters.jsx';

export default function Footer() {
  return (
    <footer className="border-t-[3px] border-black bg-white mt-20">
      <div className="max-w-6xl mx-auto px-4 py-8 flex flex-wrap items-center justify-between gap-4">
        <Logo />
        <p className="text-gray-700">Made for chats, feeds and group threads.</p>
        <nav className="flex gap-4" aria-label="Footer">
          <Link to="/templates" className="underline min-h-[44px] inline-flex items-center">Templates</Link>
          <Link to="/library" className="underline min-h-[44px] inline-flex items-center">Library</Link>
        </nav>
      </div>
    </footer>
  );
}
