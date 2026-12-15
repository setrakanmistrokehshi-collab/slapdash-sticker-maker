import { useState } from 'react';
import { fmtTime, money } from '../../lib/api.js';
import { PRODUCTS } from '../../lib/checkout.js';
import { useFetch, Kpi, Pager, Table, Td, Err } from './ui.jsx';

const chip = { succeeded: 'bg-green', pending: 'bg-yellow', failed: 'bg-pink', refunded: 'bg-white' };

export default function Payments() {
  const [product, setProduct] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const qs = `product=${product}&page=${page}${from ? `&from=${new Date(from).toISOString()}` : ''}${to ? `&to=${new Date(`${to}T23:59:59`).toISOString()}` : ''}`;
  const { data, error, loading } = useFetch(`/admin/payments?${qs}`);
  const k = data?.kpis;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Kpi label="Total revenue" value={money(k?.totalRevenue)} color="bg-green/60" />
        <Kpi label="This month" value={money(k?.monthRevenue)} />
        <Kpi label="Refunds" value={k?.refunds ?? 0} />
        <Kpi label="Top product" value={k?.topProduct ? PRODUCTS[k.topProduct]?.label || k.topProduct : '-'} />
      </div>
      <div className="flex flex-wrap gap-3 items-end">
        <div><label className="label" htmlFor="pp">Product</label>
          <select id="pp" className="input" value={product} onChange={(e) => { setProduct(e.target.value); setPage(1); }}>
            <option value="all">All products</option>
            {Object.entries(PRODUCTS).map(([id, p]) => <option key={id} value={id}>{p.label}</option>)}
          </select>
        </div>
        <div><label className="label" htmlFor="pf">From</label><input id="pf" type="date" className="input" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} /></div>
        <div><label className="label" htmlFor="pt">To</label><input id="pt" type="date" className="input" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} /></div>
      </div>
      <Err>{error}</Err>
      {loading && !data ? <p role="status">Loading...</p> : (
        <Table head={['Checkout ID', 'User', 'Product', 'Amount', 'Status', 'Date']} empty="No payments yet.">
          {data?.items.map((p) => (
            <tr key={p.id}>
              <Td className="font-mono text-xs">{p.checkoutId}</Td><Td>{p.email || '-'}</Td><Td>{PRODUCTS[p.productId]?.label || p.productId}</Td>
              <Td>{p.currency === 'NGN' ? money(p.amount) : `${p.amount} ${p.currency}`}</Td>
              <Td><span className={`chip !min-h-[26px] capitalize ${chip[p.status] || 'bg-white'}`}>{p.status}</span></Td>
              <Td className="whitespace-nowrap">{fmtTime(p.createdAt)}</Td>
            </tr>
          ))}
        </Table>
      )}
      {data && <Pager page={data.page} pages={data.pages} onPage={setPage} />}
    </div>
  );
}
