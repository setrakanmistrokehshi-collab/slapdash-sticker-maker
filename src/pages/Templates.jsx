import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Character, EmptyState } from '../components/Characters.jsx';
import { api } from '../lib/api.js';
import { STARTERS } from '../lib/starters.js';

export function TemplateCard({ item }) {
  return (
    <Link to={item.to} className="card overflow-hidden flex flex-col hover:-translate-y-1 transition-transform">
      <div className="aspect-square bg-cream border-b-[3px] border-black grid place-items-center overflow-hidden">
        {item.imageUrl ? (
          <img src={item.imageUrl} alt="" loading="lazy" className="w-full h-full object-cover" />
        ) : (
          <Character shape={item.starter.shape} color={item.starter.color} className="w-3/4 h-3/4" />
        )}
      </div>
      <div className="p-3 flex items-center justify-between gap-2">
        <span className="truncate">{item.name}</span>
        <span className="chip bg-yellow !min-h-[28px] capitalize">{item.type}</span>
      </div>
    </Link>
  );
}

const FILTERS = ['all', 'meme', 'sticker', 'gif'];

export default function Templates() {
  const [filter, setFilter] = useState('all');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api('/templates').then((r) => setItems(r.items)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const all = [
    ...items.map((t) => ({ key: t.id, to: `/editor?template=${t.id}`, name: t.name, type: t.type, imageUrl: t.imageUrl })),
    ...STARTERS.map((t) => ({ key: `s-${t.id}`, to: `/editor?starter=${t.id}`, name: t.name, type: t.type, starter: t })),
  ];
  const shown = all.filter((t) => filter === 'all' || t.type === filter);

  return (
    <main className="max-w-6xl mx-auto px-4 py-10">
      <h1 className="text-5xl mb-6">Templates</h1>
      <div className="flex flex-wrap gap-2 mb-6" role="group" aria-label="Filter templates">
        {FILTERS.map((f) => (
          <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)} className={`chip capitalize min-h-[44px] px-5 ${filter === f ? 'bg-black text-white' : 'bg-white'}`}>
            {f === 'all' ? 'All' : f === 'gif' ? 'GIF' : f}
          </button>
        ))}
      </div>
      {loading && <p role="status">Loading...</p>}
      {!loading && shown.length === 0 && <EmptyState title="Nothing here yet" text="No templates match this filter." />}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {shown.map((c) => <TemplateCard key={c.key} item={c} />)}
      </div>
    </main>
  );
}
