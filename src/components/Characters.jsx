import { SHAPES } from '../editor/render.js';

// Cartoon characters (blob, star, cloud, circle) used on the homepage, empty states and template cards.
export function Character({ shape = 'blob', color = '#3B82F6', className = '', title }) {
  const sh = SHAPES[shape] || SHAPES.blob;
  const ink = color.toUpperCase() === '#111827' ? '#fff' : '#111827';
  return (
    <svg viewBox="0 0 200 200" className={className} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <path d={sh.path} fill={color} stroke="#111827" strokeWidth="6" strokeLinejoin="round" />
      {sh.eyes.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r={sh.er} fill="#fff" stroke="#111827" strokeWidth="4" />
          <circle cx={x + 3} cy={y + 3} r={sh.er * 0.4} fill="#111827" />
        </g>
      ))}
      <path d={sh.mouth} fill={ink} stroke={ink} strokeWidth="4" strokeLinejoin="round" />
    </svg>
  );
}

export function EmptyState({ title, text, shape = 'cloud', color = '#FB923C', children }) {
  return (
    <div className="card p-8 flex flex-col items-center text-center gap-3">
      <Character shape={shape} color={color} className="w-28 h-28" />
      <h3 className="text-2xl">{title}</h3>
      <p className="max-w-sm text-gray-700">{text}</p>
      {children}
    </div>
  );
}

export function Logo({ className = '' }) {
  return (
    <span className={`inline-flex items-center gap-2 font-display font-extrabold text-2xl ${className}`}>
      <Character shape="star" color="#3B82F6" className="w-9 h-9" />
      Slapdash
    </span>
  );
}
