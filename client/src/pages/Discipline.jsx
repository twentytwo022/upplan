import { useEffect, useState } from 'react';
import api from '../api.js';
import { useToast } from '../components/Toast.jsx';
import { PageHeader, Spinner, EmptyState, StatusBadge, SeverityBadge, ProgressRing, CategoryBars, Badge, formatDate } from '../components/UI.jsx';
import { ShieldCheck, AlertTriangle, History, Info, Sparkles, Gavel } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { useAuth } from '../context/AuthContext.jsx';

const CATEGORY_LABELS = { risk: 'Risk', execution: 'Execution', journal: 'Journal', consistency: 'Consistency', emotional: 'Emotional' };
const WEIGHTS = { risk: 35, execution: 25, journal: 15, consistency: 15, emotional: 10 };

export default function Discipline() {
  const { toast } = useToast();
  const { user } = useAuthSafe();
  const [accounts, setAccounts] = useState([]);
  const [accountId, setAccountId] = useState('');
  const [score, setScore] = useState(null);
  const [history, setHistory] = useState([]);
  const [events, setEvents] = useState([]);
  const [violations, setViolations] = useState([]);
  const [warnings, setWarnings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('violations');

  useEffect(() => {
    api.get('/accounts').then((r) => {
      const active = r.data.accounts
        .filter((a) => a.isActive)
        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      setAccounts(active);
      if (active.length) setAccountId(active[0]._id);
    }).catch((e) => toast(e.message, 'error'));
  }, []);

  useEffect(() => {
    if (!accountId) { setLoading(false); return; }
    setLoading(true);
    Promise.all([
      api.get(`/discipline/${accountId}/current`),
      api.get(`/discipline/${accountId}/history`),
      api.get(`/discipline/${accountId}/events`),
      api.get(`/violations/${accountId}`)
    ]).then(([a, b, c, d]) => {
      setScore(a.data.score);
      setHistory(b.data.history);
      setEvents(c.data.events);
      setViolations(d.data.violations);
      setWarnings(d.data.warnings);
    }).catch((e) => toast(e.message, 'error')).finally(() => setLoading(false));
  }, [accountId]);

  const annul = async (id) => {
    if (!window.confirm('Annulled violations restore the deducted points and create an audit trail. Continue?')) return;
    try {
      const { data } = await api.patch(`/violations/${id}/annul`, { reason: 'Dispute resolved in demo review' });
      toast('Violation annulled; score updated.', 'success');
      setViolations((v) => v.map((x) => x._id === id ? data.violation : x));
      if (data.score) setScore(data.score);
    } catch (e) { toast(e.message, 'error'); }
  };

  const trend = history.length > 1 ? history[history.length - 1].overallScore - history[history.length - 2].overallScore : 0;

  return (
    <div className="page">
      <PageHeader eyebrow="Core Engine #2" title="Discipline Score" subtitle="Five weighted categories, recalculated on every event, reset weekly. This is your real edge." />

      {!accounts.length ? <EmptyState title="No accounts" description="Register an account to activate discipline tracking." icon={ShieldCheck}/> : loading ? <Spinner label="Loading discipline data…"/> : (
        <>
          <div className="toolbar">
            <div className="toolbar-field"><label>Account</label><select value={accountId} onChange={(e) => setAccountId(e.target.value)}>{accounts.map((a) => <option key={a._id} value={a._id}>{a.accountName}</option>)}</select></div>
            {score && <div className="toolbar-status"><StatusBadge status={score.status}/><span>Week of {formatDate(score.weekStartDate)}</span>{trend !== 0 && <Badge tone={trend > 0 ? 'good' : 'bad'}>{trend > 0 ? '+' : ''}{trend} vs last week</Badge>}</div>}
          </div>

          <div className="grid-2 discipline-top">
            <section className="card score-card">
              <div className="card-head"><div><h3>Current Week</h3><p>Weighted formula: Risk 35% · Execution 25% · Journal 15% · Consistency 15% · Emotional 10%</p></div></div>
              {score ? (
                <div className="score-body">
                  <ProgressRing value={score.overallScore} size={150} stroke={12} label="overall"/>
                  <CategoryBars score={score}/>
                </div>
              ) : <EmptyState title="No score for this week"/>}
              <div className="discipline-legend">
                {Object.entries(WEIGHTS).map(([k, w]) => (
                  <div key={k}><span>{CATEGORY_LABELS[k]}</span><div className="mini-track"><div style={{ width: `${(score?.[`${k}Score`] ?? 0)}%` }}/></div><strong>{w}%</strong></div>
                ))}
              </div>
            </section>

            <section className="card">
              <div className="card-head"><div><h3>Weekly Trend</h3><p>Archived scores — never overwritten</p></div><History size={18} className="text-muted"/></div>
              {history.length ? (
                <div className="chart-box">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={history.map((s) => ({ week: new Date(s.weekStartDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }), score: s.overallScore }))} margin={{ top: 10, right: 10, left: -22, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,.06)"/>
                      <XAxis dataKey="week" tick={{ fill: '#7a869a', fontSize: 11 }} axisLine={false} tickLine={false}/>
                      <YAxis domain={[0, 100]} tick={{ fill: '#7a869a', fontSize: 11 }} axisLine={false} tickLine={false}/>
                      <Tooltip contentStyle={{ background: '#101827', border: '1px solid rgba(255,255,255,.1)', borderRadius: 10, color: '#e6edf7' }}/>
                      <Line type="monotone" dataKey="score" stroke="#5eead4" strokeWidth={2.5} dot={{ r: 4, fill: '#0b1220', stroke: '#5eead4', strokeWidth: 2 }}/>
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : <EmptyState title="No history yet"/>}
              <div className="score-insight"><Sparkles size={16}/><span>Scores move immediately on rule breaks and compliant trades. Positive reviews can restore points, capped at 100 per category.</span></div>
            </section>
          </div>

          <section className="card">
            <div className="card-head">
              <div><h3>Audit Trail</h3><p>Violations, warnings, and discipline events</p></div>
              <div className="pill-tabs">
                <button className={tab === 'violations' ? 'active' : ''} onClick={() => setTab('violations')}>Violations ({violations.length})</button>
                <button className={tab === 'warnings' ? 'active' : ''} onClick={() => setTab('warnings')}>Warnings ({warnings.length})</button>
                <button className={tab === 'events' ? 'active' : ''} onClick={() => setTab('events')}>Events ({events.length})</button>
              </div>
            </div>
            {tab === 'violations' && (violations.length ? (
              <div className="table-scroll"><table className="data-table">
                <thead><tr><th>Type</th><th>Severity</th><th>Category</th><th>Current</th><th>Allowed</th><th>Impact</th><th>Status</th><th>When</th>{user?.role === 'admin' && <th/>}</tr></thead>
                <tbody>{violations.map((v) => (
                  <tr key={v._id}>
                    <td><strong>{v.violationType.replace(/_/g, ' ')}</strong><small>{v.description}</small></td>
                    <td><SeverityBadge severity={v.severity}/></td>
                    <td><Badge>{CATEGORY_LABELS[v.category] || v.category}</Badge></td>
                    <td>{String(v.currentValue)}</td><td>{String(v.allowedValue)}</td>
                    <td className="text-bad">−{v.disciplineImpact}</td>
                    <td><Badge tone={v.status === 'open' ? 'warning' : v.status === 'annulled' ? 'good' : 'neutral'}>{v.status}</Badge></td>
                    <td><small>{formatDate(v.createdAt)}</small></td>
                    {user?.role === 'admin' && <td>{v.status !== 'annulled' && <button className="btn btn-ghost btn-xs" onClick={() => annul(v._id)}><Gavel size={13}/> Annul</button>}</td>}
                  </tr>
                ))}</tbody>
              </table></div>
            ) : <EmptyState title="No violations" description="Clean execution — keep it that way." icon={ShieldCheck}/>)}

            {tab === 'warnings' && (warnings.length ? (
              <div className="table-scroll"><table className="data-table"><thead><tr><th>Type</th><th>Level</th><th>Current</th><th>Threshold</th><th>Message</th><th>When</th></tr></thead><tbody>{warnings.map((w) => (
                <tr key={w._id}><td><strong>{w.warningType.replace(/_/g, ' ')}</strong></td><td><SeverityBadge severity={w.warningLevel}/></td><td>{String(w.currentValue)}</td><td>{String(w.thresholdValue)}</td><td><small>{w.message}</small></td><td><small>{formatDate(w.createdAt)}</small></td></tr>
              ))}</tbody></table></div>
            ) : <EmptyState title="No warnings" description="You're away from the limit bands." icon={AlertTriangle}/>)}

            {tab === 'events' && (events.length ? (
              <div className="event-list">{events.map((e) => (
                <div className="event-row" key={e._id}>
                  <span className={`event-dot ${e.pointsDeducted > 0 ? 'bad' : e.pointsAdded > 0 ? 'good' : 'neutral'}`}/>
                  <div><strong>{e.eventType.replace(/_/g, ' ')}</strong><small>{e.description}</small></div>
                  <Badge>{CATEGORY_LABELS[e.category] || e.category}</Badge>
                  <span className={e.pointsDeducted > 0 ? 'text-bad' : e.pointsAdded > 0 ? 'text-good' : 'text-muted'}>{e.pointsDeducted ? `−${e.pointsDeducted}` : e.pointsAdded ? `+${e.pointsAdded}` : '±0'}</span>
                  <time>{formatDate(e.createdAt)}</time>
                </div>
              ))}</div>
            ) : <EmptyState title="No events yet" description="Discipline events appear here as you trade." icon={Info}/>)}
          </section>
        </>
      )}
    </div>
  );
}

function useAuthSafe() {
  return { user: useAuth()?.user || null };
}
