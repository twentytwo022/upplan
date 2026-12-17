import { useEffect, useState } from 'react';
import api from '../api.js';
import { useToast } from '../components/Toast.jsx';
import { PageHeader, Spinner, EmptyState, Badge, Modal, formatMoney, formatDate } from '../components/UI.jsx';
import { UserCog, Users, ShieldCheck, TrendingUp, MessageSquareText, Send } from 'lucide-react';

export default function Manager() {
  const { toast } = useToast();
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [summary, setSummary] = useState(null);
  const [recommendation, setRecommendation] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    api.get('/managers/assigned-traders').then((r) => setAssignments(r.data.assignments)).catch((e) => toast(e.message, 'error')).finally(() => setLoading(false));
  }, []);

  const openTrader = async (a) => {
    setSelected(a);
    try { const { data } = await api.get(`/managers/${a.traderId._id}/summary`); setSummary(data); }
    catch (e) { toast(e.message, 'error'); }
  };

  const sendRec = async () => {
    if (!recommendation.trim() || !selected) return;
    setSending(true);
    try { await api.post(`/managers/${selected.traderId._id}/recommendation`, { text: recommendation }); toast('Recommendation sent to trader.', 'success'); setRecommendation(''); }
    catch (e) { toast(e.message, 'error'); }
    setSending(false);
  };

  return (
    <div className="page">
      <PageHeader eyebrow="Role: Trade Manager" title="My Traders" subtitle="Review assigned traders, score breakdowns, and send coaching recommendations." />

      {loading ? <Spinner label="Loading assignments…"/> : assignments.length === 0 ? (
        <EmptyState title="No assigned traders" description="Admins assign traders to managers from the Admin console." icon={Users}/>
      ) : (
        <div className="manager-grid">
          {assignments.map((a) => (
            <div className="card manager-card" key={a._id}>
              <div className="manager-card-top">
                <span className="avatar large">{(a.traderId.fullName || a.traderId.username || 'T').slice(0,1).toUpperCase()}</span>
                <div><h3>{a.traderId.fullName || a.traderId.username}</h3><p>{a.traderId.email}</p></div>
                <Badge tone="good">Active</Badge>
              </div>
              <div className="manager-card-meta">
                <div><span>Account</span><strong>{a.accountId?.accountName || '—'}</strong></div>
                <div><span>Account size</span><strong>{formatMoney(a.accountId?.accountSize || 0)}</strong></div>
                <div><span>Plan</span><strong>{a.accountId?.accountType || '—'}</strong></div>
                <div><span>Assigned</span><strong>{formatDate(a.startDate)}</strong></div>
              </div>
              <button className="btn btn-ghost btn-full" onClick={() => openTrader(a)}><ShieldCheck size={15}/> Review trader</button>
            </div>
          ))}
        </div>
      )}

      <Modal open={!!selected} onClose={() => { setSelected(null); setSummary(null); }} title="Trader Review" wide>
        {selected && (
          <div className="manager-review">
            <div className="detail-head"><div><h3>{selected.traderId.fullName || selected.traderId.username}</h3><p>{selected.traderId.email}</p></div><Badge tone="good">Assigned</Badge></div>
            {summary?.scores?.length ? (
              <div className="score-history-list">
                {summary.scores.map((s) => (
                  <div className="score-history-row" key={s._id}>
                    <strong>{s.overallScore}</strong>
                    <Badge tone={s.status === 'Elite' ? 'elite' : s.status === 'Good' ? 'good' : s.status === 'Warning' ? 'warning' : 'high'}>{s.status}</Badge>
                    <span>Risk {s.riskScore} · Exec {s.executionScore} · Journal {s.journalScore} · Consistency {s.consistencyScore} · Emotional {s.emotionalScore}</span>
                    <small>{formatDate(s.weekStartDate)}</small>
                  </div>
                ))}
              </div>
            ) : <EmptyState title="No score history" description="This trader has no discipline scores yet." icon={TrendingUp}/>}
            <div className="recommendation-box">
              <label><MessageSquareText size={15}/> Corrective recommendation</label>
              <textarea rows="4" value={recommendation} onChange={(e) => setRecommendation(e.target.value)} placeholder="e.g. Keep position size constant for three sessions after a losing day. Focus on the London session only until consistency returns."/>
              <button className="btn btn-primary" onClick={sendRec} disabled={sending || !recommendation.trim()}><Send size={15}/> {sending ? 'Sending…' : 'Send recommendation'}</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
