import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { PageHeader, StatCard, Spinner, EmptyState, StatusBadge, ProgressRing, CategoryBars, formatMoney, formatDate } from '../components/UI.jsx';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, BarChart, Bar, Cell } from 'recharts';
import { Wallet, BookOpenText, TrendingUp, ShieldAlert, Bell, ArrowUpRight, Sparkles, Target, Flame, ShieldCheck } from 'lucide-react';

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    api.get('/dashboard')
      .then((r) => { setData(r.data); setError(''); })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Spinner label="Loading command center…" />;
  if (error) return <EmptyState title="Couldn't load dashboard" description={error} />;

  const { stats = {}, score, scoreHistory = [], recentTrades = [], recentViolations = [], accounts = [] } = data || {};
  const pnlTone = stats.recentPnl >= 0 ? 'good' : 'bad';

  const equity = recentTrades.slice().reverse().reduce((acc, t) => {
    const last = acc.length ? acc[acc.length - 1].cumulative : 0;
    acc.push({ date: new Date(t.closeTime || t.openTime).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }), cumulative: Number((last + (t.pnl || 0)).toFixed(2)) });
    return acc;
  }, []);

  const weekData = scoreHistory.map((s) => ({ week: new Date(s.weekStartDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }), score: s.overallScore }));

  return (
    <div className="page">
      <PageHeader
        eyebrow={new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
        title={`Good to see you, ${(user?.fullName || user?.username || 'trader').split(' ')[0]}.`}
        subtitle="Here's your discipline and performance snapshot. Stay sharp — the plan is the edge."
        actions={<Link to="/app/journal" className="btn btn-primary"><Sparkles size={16}/> Log a trade</Link>}
      />

      <div className="stat-grid">
        <StatCard label="Discipline Score" value={score?.overallScore ?? '—'} sub={<StatusBadge status={score?.status || 'Elite'}/>} icon={ShieldCheck} tone="score"/>
        <StatCard label="Net P&L (recent)" value={formatMoney(stats.recentPnl)} sub={`${stats.recentWinRate || 0}% win rate`} icon={TrendingUp} tone={pnlTone}/>
        <StatCard label="Active Accounts" value={stats.totalAccounts ?? 0} sub={`${stats.totalTrades ?? 0} total trades`} icon={Wallet}/>
        <StatCard label="Open Violations" value={stats.openViolations ?? 0} sub={`${stats.unreadNotifications ?? 0} unread alerts`} icon={ShieldAlert} tone={(stats.openViolations || 0) > 0 ? 'bad' : 'good'}/>
      </div>

      <div className="grid-2 dashboard-top">
        <section className="card score-card">
          <div className="card-head"><div><h3>Discipline Health</h3><p>Weighted across five categories</p></div><Link to="/app/discipline" className="link-btn">Breakdown <ArrowUpRight size={15}/></Link></div>
          {score ? (
            <div className="score-body">
              <ProgressRing value={score.overallScore} label="overall"/>
              <CategoryBars score={score}/>
            </div>
          ) : <EmptyState title="No score yet" description="Register a trading account to activate your score."/>}
          <div className="score-insight"><Sparkles size={16}/><span>{score?.overallScore >= 80 ? 'Strong discipline. Protect it by logging every session and keeping size consistent.' : 'Your score has drifted. Focus on the lowest category first — small corrections compound.'}</span></div>
        </section>

        <section className="card">
          <div className="card-head"><div><h3>Equity Curve</h3><p>Cumulative P&L across recent trades</p></div><Link to="/app/reports" className="link-btn">Full report <ArrowUpRight size={15}/></Link></div>
          {equity.length ? (
            <div className="chart-box">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={equity} margin={{ top: 10, right: 8, left: -20, bottom: 0 }}>
                  <defs><linearGradient id="eq" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#5eead4" stopOpacity={0.45}/><stop offset="100%" stopColor="#5eead4" stopOpacity={0}/></linearGradient></defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,.06)"/>
                  <XAxis dataKey="date" tick={{ fill: '#7a869a', fontSize: 11 }} axisLine={false} tickLine={false}/>
                  <YAxis tick={{ fill: '#7a869a', fontSize: 11 }} axisLine={false} tickLine={false}/>
                  <Tooltip contentStyle={{ background: '#101827', border: '1px solid rgba(255,255,255,.1)', borderRadius: 10, color: '#e6edf7' }}/>
                  <Area type="monotone" dataKey="cumulative" stroke="#2dd4bf" strokeWidth={2} fill="url(#eq)"/>
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : <EmptyState title="No trades yet" description="Log your first trade to see your equity curve."/>}
        </section>
      </div>

      <div className="grid-2">
        <section className="card">
          <div className="card-head"><div><h3>Weekly Score Trend</h3><p>Archived week-over-week performance</p></div></div>
          {weekData.length ? (
            <div className="chart-box small">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weekData} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,.06)"/>
                  <XAxis dataKey="week" tick={{ fill: '#7a869a', fontSize: 11 }} axisLine={false} tickLine={false}/>
                  <YAxis domain={[0, 100]} tick={{ fill: '#7a869a', fontSize: 11 }} axisLine={false} tickLine={false}/>
                  <Tooltip contentStyle={{ background: '#101827', border: '1px solid rgba(255,255,255,.1)', borderRadius: 10, color: '#e6edf7' }}/>
                  <Bar dataKey="score" radius={[6, 6, 0, 0]}>
                    {weekData.map((d, i) => <Cell key={i} fill={d.score >= 90 ? '#34d399' : d.score >= 70 ? '#fbbf24' : '#f87171'}/>)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : <EmptyState title="No history yet" description="Your weekly scores will appear here."/>}
        </section>

        <section className="card">
          <div className="card-head"><div><h3>Recent Activity</h3><p>Latest trades and rule events</p></div><Link to="/app/journal" className="link-btn">View journal <ArrowUpRight size={15}/></Link></div>
          {recentTrades.length || recentViolations.length ? (
            <div className="activity-list">
              {recentViolations.slice(0, 3).map((v) => (
                <Link to="/app/discipline" className="activity-item violation" key={`v-${v._id}`}>
                  <span className="activity-icon"><ShieldAlert size={16}/></span>
                  <div><strong>{v.violationType.replace(/_/g, ' ')}</strong><small>{v.description}</small></div>
                  <time>{formatDate(v.createdAt)}</time>
                </Link>
              ))}
              {recentTrades.slice(0, 4).map((t) => (
                <Link to="/app/journal" className="activity-item" key={`t-${t._id}`}>
                  <span className={`activity-icon ${t.pnl >= 0 ? 'win' : 'loss'}`}>{t.pnl >= 0 ? <Target size={16}/> : <Flame size={16}/>}</span>
                  <div><strong>{t.symbol} {t.direction.toUpperCase()}</strong><small>{t.lotSize} lots · {t.session} · RR {t.rrRatio}</small></div>
                  <time className={t.pnl >= 0 ? 'text-good' : 'text-bad'}>{formatMoney(t.pnl)}</time>
                </Link>
              ))}
            </div>
          ) : <EmptyState title="Quiet start" description="Your trades and alerts will show here."/>}
        </section>
      </div>

      {accounts.length === 0 && (
        <section className="card onboarding-banner">
          <div className="onboarding-icon"><Wallet size={26}/></div>
          <div><h3>Register your first trading account</h3><p>Your journal stays inert until you add an account and risk plan. It takes about a minute.</p></div>
          <Link to="/app/accounts" className="btn btn-primary">Set up account <ArrowUpRight size={16}/></Link>
        </section>
      )}
    </div>
  );
}
