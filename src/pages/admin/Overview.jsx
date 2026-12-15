import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useFetch, Kpi, Panel, Table, Td, Err } from './ui.jsx';
import { fmtTime, money } from '../../lib/api.js';

const PIE = ['#FACC15', '#3B82F6', '#F472B6'];
const short = (d) => d.slice(5);

function Chart({ children, h = 240 }) {
  return <div style={{ width: '100%', height: h }}><ResponsiveContainer>{children}</ResponsiveContainer></div>;
}

export default function Overview() {
  const { data, error, loading } = useFetch('/admin/stats');
  if (loading) return <p role="status">Loading...</p>;
  if (error || !data) return <Err>{error || 'Could not load stats'}</Err>;
  const { kpis: k, charts: c, activity } = data;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
        <Kpi label="Total users" value={k.totalUsers.toLocaleString()} color="bg-blue/30" />
        <Kpi label="New users" value={`${k.newToday} / ${k.newWeek} / ${k.newMonth}`} hint="today / 7 days / this month" />
        <Kpi label="Total creations" value={k.totalCreations.toLocaleString()} color="bg-yellow/60" />
        <Kpi label="GIFs / Stickers / Memes" value={`${k.totalGifs} / ${k.totalStickers} / ${k.totalMemes}`} />
        <Kpi label="Total revenue" value={money(k.totalRevenue)} hint="from verified Bachs webhooks" color="bg-green/60" />
        <Kpi label="Active Pro users" value={k.activePro.toLocaleString()} />
        <Kpi label="Pro conversion" value={`${k.conversionRate}%`} hint="Pro / total users" color="bg-pink/40" />
      </div>

      <div className="grid xl:grid-cols-2 gap-6">
        <Panel title="User growth (30 days)">
          <Chart><LineChart data={c.usersGrowth}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="date" tickFormatter={short} interval={4} /><YAxis allowDecimals={false} /><Tooltip /><Line type="monotone" dataKey="value" name="New users" stroke="#3B82F6" strokeWidth={3} dot={false} /></LineChart></Chart>
        </Panel>
        <Panel title="Creations by type">
          <Chart><PieChart><Pie data={c.creationsByType} dataKey="value" nameKey="name" outerRadius={90} label>{c.creationsByType.map((_, i) => <Cell key={i} fill={PIE[i]} stroke="#000" strokeWidth={2} />)}</Pie><Legend /><Tooltip /></PieChart></Chart>
        </Panel>
        <Panel title="Revenue per day (NGN, 30 days)">
          <Chart><BarChart data={c.revenueDaily}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="date" tickFormatter={short} interval={4} /><YAxis /><Tooltip formatter={(v) => money(v)} /><Bar dataKey="value" name="Revenue" fill="#4ADE80" stroke="#000" strokeWidth={2} /></BarChart></Chart>
        </Panel>
        <Panel title="Signups vs Pro upgrades">
          <Chart><LineChart data={c.signupsVsUpgrades}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="date" tickFormatter={short} interval={4} /><YAxis allowDecimals={false} /><Tooltip /><Legend /><Line type="monotone" dataKey="signups" stroke="#3B82F6" strokeWidth={3} dot={false} /><Line type="monotone" dataKey="upgrades" stroke="#F472B6" strokeWidth={3} dot={false} /></LineChart></Chart>
        </Panel>
      </div>

      <Panel title="Recent activity">
        <Table head={['Event', 'When']} empty="No activity yet.">
          {activity.map((a, i) => <tr key={i}><Td>{a.text}</Td><Td className="whitespace-nowrap">{fmtTime(a.at)}</Td></tr>)}
        </Table>
      </Panel>
    </div>
  );
}
