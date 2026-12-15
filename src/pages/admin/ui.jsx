import { useCallback, useEffect, useState } from 'react';
import { api } from '../../lib/api.js';

export function useFetch(path) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const reload = useCallback(() => {
    setLoading(true);
    api(path).then((d) => { setData(d); setError(''); }).catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, [path]);
  useEffect(reload, [reload]);
  return { data, error, loading, reload };
}

export const Kpi = ({ label, value, hint, color = 'bg-white' }) => (
  <div className={`card p-4 ${color}`}>
    <p className="text-sm text-gray-800">{label}</p>
    <p className="font-display font-extrabold text-3xl leading-tight break-words">{value}</p>
    {hint && <p className="text-xs text-gray-700">{hint}</p>}
  </div>
);

export const Panel = ({ title, children, className = '' }) => (
  <section className={`card p-4 ${className}`}>
    {title && <h2 className="text-xl mb-3">{title}</h2>}
    {children}
  </section>
);

export function Table({ head, children, empty = 'Nothing here yet.' }) {
  const rows = Array.isArray(children) ? children.flat().filter(Boolean) : children;
  return (
    <div className="overflow-x-auto border-[3px] border-black rounded-2xl bg-white">
      <table className="w-full text-left text-sm">
        <thead className="bg-yellow"><tr>{head.map((h) => <th key={h} scope="col" className="px-3 py-2 whitespace-nowrap">{h}</th>)}</tr></thead>
        <tbody className="[&>tr]:border-t-2 [&>tr]:border-black/20 font-semibold">
          {rows && rows.length !== 0 ? rows : <tr><td colSpan={head.length} className="px-3 py-6 text-center">{empty}</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

export const Td = ({ children, className = '' }) => <td className={`px-3 py-2 align-middle ${className}`}>{children}</td>;

export function Pager({ page, pages, onPage }) {
  return (
    <div className="flex items-center justify-end gap-2 mt-3">
      <button className="btn-white" disabled={page <= 1} onClick={() => onPage(page - 1)}>Prev</button>
      <span>Page {page} / {pages}</span>
      <button className="btn-white" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
    </div>
  );
}

export const Err = ({ children }) => (children ? <p role="alert" className="card bg-pink !shadow-none px-3 py-2 mb-3">{children}</p> : null);
