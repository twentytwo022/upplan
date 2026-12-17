import { useEffect, useState } from 'react';
import api from '../api.js';
import { useToast } from '../components/Toast.jsx';
import { PageHeader, Spinner, EmptyState, StatCard, Badge, StatusBadge, formatMoney, formatDate } from '../components/UI.jsx';
import { ChartNoAxesCombined, Play, CalendarDays, TrendingUp, Target, Activity, Download, Sparkles } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, BarChart, Bar, Cell, PieChart, Pie } from 'recharts';

function todayISO(offsetDays = 0) { const d = new Date(Date.now() + offsetDays * 86400000); return d.toISOString().slice(0, 10); }

export default function Reports() {
  const { toast } = useToast();
  const [accounts, setAccounts] = useState([]);
  const [accountId, setAccountId] = useState('');
  const [reports, setReports] = useState([]);
  const [active, setActive] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [range, setRange] = useState({ type: 'monthly', from: todayISO(-30), to: todayISO(0) });

  useEffect(() => {
    api.get('/accounts').then((r) => {
      const activeAcc = r.data.accounts
        .filter((a) => a.isActive)
        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      setAccounts(activeAcc);
      if (activeAcc.length) setAccountId(activeAcc[0]._id);
    }).catch((e) => toast(e.message, 'error'));
  }, []);

  const loadReports = () => {
    if (!accountId) { setReports([]); setLoading(false); return; }
    setLoading(true);
    api.get(`/reports/${accountId}`).then((r) => {
      setReports(r.data.reports);
      setActive(r.data.reports[0] || null);
    }).catch((e) => toast(e.message, 'error')).finally(() => setLoading(false));
  };
  useEffect(loadReports, [accountId]);

  const generate = async () => {
    if (!accountId) return toast('Register an account first.', 'error');
    setGenerating(true);
    try {
      const { data } = await api.post(`/reports/${accountId}/generate`, { startDate: range.from, endDate: range.to, reportType: range.type });
      setActive(data.report);
      setReports((r) => [data.report, ...r]);
      toast('Report generated and persisted.', 'success');
      if (data.report.metrics.tierNote) toast(data.report.metrics.tierNote, 'info');
    } catch (e) { toast(e.message, 'error'); }
    setGenerating(false);
  };

  const exportJson = () => {
    if (!active) return;
    const blob = new Blob([JSON.stringify(active, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `upplan-report-${active._id}.json`; a.click();
    URL.revokeObjectURL(url);
  };

  const m = active?.metrics;
  const equity = m?.charts?.equityCurve || [];
  const daily = m?.charts?.dailyPnl || [];
  const bySymbol = m?.charts?.bySymbol || [];
  const violationData = Object.entries(m?.behavioral?.violationsByType || {}).map(([name, value]) => ({ name: name.replace(/_/g, ' '), value }));

  return (
    <div className="page">
      <PageHeader eyebrow="Supporting Module" title="Trade Performance" subtitle="Generate on-demand reports across profitability, risk, behavior, and consistency." actions={<button className="btn btn-primary" onClick={generate} disabled={generating}><Play size={16}/> {generating ? 'Generating…' : 'Generate report'}</button>}/>

      {!accounts.length ? <EmptyState title="No accounts" description="Register an account to generate reports." icon={ChartNoAxesCombined}/> : (
        <>
          <div className="card report-controls">
            <div className="toolbar-field"><label>Account</label><select value={accountId} onChange={(e) => setAccountId(e.target.value)}>{accounts.map((a) => <option key={a._id} value={a._id}>{a.accountName}</option>)}</select></div>
            <div className="toolbar-field"><label>Report type</label><select value={range.type} onChange={(e) => setRange((r) => ({ ...r, type: e.target.value }))}><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="custom">Custom range</option></select></div>
            <div className="toolbar-field"><label>From</label><input type="date" value={range.from} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))}/></div>
            <div className="toolbar-field"><label>To</label><input type="date" value={range.to} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))}/></div>
            <button className="btn btn-ghost" onClick={exportJson} disabled={!active}><Download size={16}/> Export JSON</button>
          </div>

          {reports.length > 0 && (
            <div className="report-tabs">
              {reports.slice(0, 8).map((r) => (
                <button key={r._id} className={active?._id === r._id ? 'active' : ''} onClick={() => setActive(r)}>
                  <CalendarDays size={14}/> {r.reportType} · {formatDate(r.createdAt)}
                </button>
              ))}
            </div>
          )}

          {loading ? <Spinner label="Loading reports…"/> : !active ? (
            <EmptyState title="No reports yet" description="Choose a range and generate your first report." icon={ChartNoAxesCombined} action={<button className="btn btn-primary" onClick={generate}>Generate report</button>}/>
          ) : (
            <div className="report-view">
              <div className="report-banner">
                <div><Badge tone="good">{active.reportType.toUpperCase()}</Badge><h2>Performance Report</h2><p>{formatDate(active.startDate)} — {formatDate(active.endDate)}</p></div>
                <StatusBadge status={m?.behavioral?.status || 'Elite'}/>
              </div>

              <div className="stat-grid">
                <StatCard label="Total P&L" value={formatMoney(m?.profitability?.totalPnl)} icon={TrendingUp} tone={(m?.profitability?.totalPnl || 0) >= 0 ? 'good' : 'bad'}/>
                <StatCard label="Win Rate" value={`${m?.profitability?.winRate || 0}%`} sub={`${m?.consistency?.wins || 0}W / ${m?.consistency?.losses || 0}L`} icon={Target}/>
                <StatCard label="Profit Factor" value={m?.profitability?.profitFactor || 0} icon={Activity} tone={(m?.profitability?.profitFactor || 0) >= 1.5 ? 'good' : 'warning'}/>
                <StatCard label="Discipline" value={m?.behavioral?.disciplineScore ?? 100} sub={m?.behavioral?.status} icon={Sparkles} tone="score"/>
              </div>

              <div className="grid-2">
                <section className="card">
                  <div className="card-head"><div><h3>Equity Curve</h3><p>Cumulative P&L across the selected range</p></div></div>
                  <div className="chart-box"><ResponsiveContainer width="100%" height="100%"><AreaChart data={equity} margin={{ top: 10, right: 8, left: -20, bottom: 0 }}>
                    <defs><linearGradient id="rep" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#5eead4" stopOpacity={0.4}/><stop offset="100%" stopColor="#5eead4" stopOpacity={0}/></linearGradient></defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,.06)"/><XAxis dataKey="symbol" tick={{ fill: '#7a869a', fontSize: 10 }} axisLine={false} tickLine={false}/><YAxis tick={{ fill: '#7a869a', fontSize: 11 }} axisLine={false} tickLine={false}/>
                    <Tooltip contentStyle={{ background: '#101827', border: '1px solid rgba(255,255,255,.1)', borderRadius: 10, color: '#e6edf7' }}/><Area dataKey="cumulative" stroke="#2dd4bf" strokeWidth={2} fill="url(#rep)"/>
                  </AreaChart></ResponsiveContainer></div>
                </section>

                <section className="card">
                  <div className="card-head"><div><h3>Daily P&L</h3><p>Net result per trading day</p></div></div>
                  <div className="chart-box"><ResponsiveContainer width="100%" height="100%"><BarChart data={daily} margin={{ top: 10, right: 8, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,.06)"/><XAxis dataKey="date" tick={{ fill: '#7a869a', fontSize: 10 }} axisLine={false} tickLine={false}/><YAxis tick={{ fill: '#7a869a', fontSize: 11 }} axisLine={false} tickLine={false}/>
                    <Tooltip contentStyle={{ background: '#101827', border: '1px solid rgba(255,255,255,.1)', borderRadius: 10, color: '#e6edf7' }}/><Bar dataKey="pnl" radius={[4,4,0,0]}>{daily.map((d,i)=><Cell key={i} fill={d.pnl >= 0 ? '#34d399' : '#f87171'}/>)}</Bar>
                  </BarChart></ResponsiveContainer></div>
                </section>
              </div>

              <div className="grid-2">
                <section className="card">
                  <div className="card-head"><div><h3>By Symbol</h3><p>Trades and net P&L per instrument</p></div></div>
                  {bySymbol.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Symbol</th><th>Trades</th><th>Win rate</th><th>Net P&L</th></tr></thead><tbody>{bySymbol.map((s)=>(<tr key={s.symbol}><td><strong>{s.symbol}</strong></td><td>{s.trades}</td><td>{s.winRate}%</td><td className={s.pnl>=0?'text-good':'text-bad'}>{formatMoney(s.pnl)}</td></tr>))}</tbody></table></div> : <EmptyState title="No symbol data"/>}
                </section>

                <section className="card">
                  <div className="card-head"><div><h3>Behavioral Snapshot</h3><p>Discipline breakdown and rule adherence</p></div></div>
                  <div className="behavior-grid">
                    <div><span>Risk</span><strong>{m?.behavioral?.categoryBreakdown?.riskScore ?? 100}</strong></div>
                    <div><span>Execution</span><strong>{m?.behavioral?.categoryBreakdown?.executionScore ?? 100}</strong></div>
                    <div><span>Journal</span><strong>{m?.behavioral?.categoryBreakdown?.journalScore ?? 100}</strong></div>
                    <div><span>Consistency</span><strong>{m?.behavioral?.categoryBreakdown?.consistencyScore ?? 100}</strong></div>
                    <div><span>Emotional</span><strong>{m?.behavioral?.categoryBreakdown?.emotionalScore ?? 100}</strong></div>
                    <div><span>Violations</span><strong className="text-bad">{m?.behavioral?.ruleViolationCount ?? 0}</strong></div>
                    <div><span>Session adherence</span><strong>{m?.behavioral?.sessionAdherence ?? 100}%</strong></div>
                    <div><span>Trading days</span><strong>{m?.consistency?.tradingDaysActive ?? 0}</strong></div>
                  </div>
                  {violationData.length > 0 && (
                    <div className="chart-box small"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={violationData.slice(0,5)} dataKey="value" nameKey="name" outerRadius={60} label={(p)=>p.name.slice(0,12)}>{violationData.slice(0,5).map((_,i)=><Cell key={i} fill={['#f87171','#fb923c','#fbbf24','#a78bfa','#60a5fa'][i]}/>)}</Pie><Tooltip contentStyle={{ background:'#101827', border:'1px solid rgba(255,255,255,.1)', borderRadius:10, color:'#e6edf7' }}/></PieChart></ResponsiveContainer></div>
                  )}
                </section>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
