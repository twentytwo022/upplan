import { useEffect, useState } from 'react';
import api from '../api.js';
import { useToast } from '../components/Toast.jsx';
import { PageHeader, Spinner, EmptyState, Badge, Modal, formatMoney, formatDate } from '../components/UI.jsx';
import { BookOpenText, Plus, Camera, UploadCloud, CheckCircle2, X, TrendingUp, TrendingDown, FileText, Loader2, Sparkles } from 'lucide-react';

const blank = { symbol: 'EURUSD', direction: 'buy', lotSize: 0.1, openPrice: '', closePrice: '', stopLoss: '', takeProfit: '', pnl: '', openTime: '', closeTime: '', notes: '', setupTag: '' };

export default function Journal() {
  const { toast } = useToast();
  const [accounts, setAccounts] = useState([]);
  const [accountId, setAccountId] = useState('');
  const [trades, setTrades] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [mode, setMode] = useState('screenshot');
  const [form, setForm] = useState(blank);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    api.get('/accounts').then((r) => {
      const active = r.data.accounts
        .filter((a) => a.isActive)
        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      setAccounts(active);
      if (active.length) setAccountId(active[0]._id);
    }).catch((e) => toast(e.message, 'error'));
  }, []);

  const loadTrades = () => {
    if (!accountId) { setTrades([]); setLoading(false); return; }
    setLoading(true);
    api.get(`/trades/${accountId}`).then((r) => setTrades(r.data.trades)).catch((e) => toast(e.message, 'error')).finally(() => setLoading(false));
  };
  useEffect(loadTrades, [accountId]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (!accountId) return toast('Register an account first.', 'error');
    setBusy(true);
    try {
      if (mode === 'screenshot') {
        if (!file) return toast('Choose an MT5 screenshot first.', 'error');
        const fd = new FormData();
        fd.append('screenshot', file);
        const hasFields = form.symbol && form.openPrice && form.closePrice && form.pnl;
        if (hasFields) {
          Object.entries(form).forEach(([k, v]) => { if (v !== '' && v != null) fd.append(k, String(v)); });
        }
        const { data } = await api.post(`/trades/${accountId}/upload`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
        setResult(data);
        toast(`Trade logged. ${data.evaluation?.violations?.length ? `${data.evaluation.violations.length} violation(s) flagged.` : 'No violations detected.'}`, data.evaluation?.violations?.length ? 'info' : 'success');
      } else {
        const payload = { ...form };
        for (const k of ['lotSize','openPrice','closePrice','stopLoss','takeProfit','pnl']) if (payload[k] !== '') payload[k] = Number(payload[k]);
        const { data } = await api.post(`/trades/${accountId}`, payload);
        setResult(data);
        toast(`Trade saved. ${data.evaluation?.violations?.length ? `${data.evaluation.violations.length} violation(s) flagged.` : 'No violations detected.'}`, data.evaluation?.violations?.length ? 'info' : 'success');
      }
      setModal(false);
      setForm(blank); setFile(null); setResult(null);
      loadTrades();
    } catch (err) { toast(err.message, 'error'); }
    setBusy(false);
  };

  const totals = trades.reduce((acc, t) => {
    acc.pnl += t.pnl || 0;
    if (t.pnl > 0) acc.wins++; else if (t.pnl < 0) acc.losses++;
    return acc;
  }, { pnl: 0, wins: 0, losses: 0 });

  return (
    <div className="page">
      <PageHeader
        eyebrow="Journal"
        title="Trade Journal"
        subtitle="Log every trade from a screenshot or manually. Each entry is evaluated against your plan in real time."
        actions={<button className="btn btn-primary" onClick={() => setModal(true)} disabled={!accounts.length}><Plus size={17}/> Log trade</button>}
      />

      {!accounts.length ? <EmptyState title="No active accounts" description="Register a trading account first to enable your journal." icon={BookOpenText}/> : (
        <>
          <div className="toolbar">
            <div className="toolbar-field"><label>Account</label><select value={accountId} onChange={(e) => setAccountId(e.target.value)}>{accounts.map((a) => <option key={a._id} value={a._id}>{a.accountName}</option>)}</select></div>
            <div className="journal-summary">
              <div><span>Trades</span><strong>{trades.length}</strong></div>
              <div><span>Net P&L</span><strong className={totals.pnl >= 0 ? 'text-good' : 'text-bad'}>{formatMoney(totals.pnl)}</strong></div>
              <div><span>Win / Loss</span><strong>{totals.wins} / {totals.losses}</strong></div>
              <div><span>Win rate</span><strong>{trades.length ? ((totals.wins / trades.length) * 100).toFixed(1) : 0}%</strong></div>
            </div>
          </div>

          {loading ? <Spinner label="Loading trades…"/> : trades.length === 0 ? (
            <EmptyState title="No trades logged" description="Upload an MT5 screenshot or add a trade manually to begin." icon={BookOpenText} action={<button className="btn btn-primary" onClick={() => setModal(true)}>Log first trade</button>}/>
          ) : (
            <div className="card table-card">
              <div className="table-scroll">
                <table className="data-table">
                  <thead><tr><th>Ticket</th><th>Symbol / Setup</th><th>Direction</th><th>Lots</th><th>Open</th><th>Close</th><th>P&L</th><th>RR</th><th>Session</th><th>Time</th></tr></thead>
                  <tbody>
                    {trades.map((t) => (
                      <tr key={t._id}>
                        <td><code>{t.ticket}</code><small>{t.source}</small></td>
                        <td><strong>{t.symbol}</strong><small>{t.setupTag || '—'}</small></td>
                        <td><Badge tone={t.direction === 'buy' ? 'good' : 'bad'}>{t.direction.toUpperCase()}</Badge></td>
                        <td>{t.lotSize}</td>
                        <td>{t.openPrice}</td>
                        <td>{t.closePrice}</td>
                        <td className={t.pnl >= 0 ? 'text-good' : 'text-bad'}>{t.pnl >= 0 ? <TrendingUp size={13}/> : <TrendingDown size={13}/>} {formatMoney(t.pnl)}</td>
                        <td>{t.rrRatio}</td>
                        <td><small>{t.session}</small></td>
                        <td><small>{formatDate(t.openTime)}</small></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      <Modal open={modal} onClose={() => { setModal(false); setResult(null); }} title="Log a trade" wide>
        <div className="mode-tabs">
          <button className={mode === 'screenshot' ? 'active' : ''} onClick={() => setMode('screenshot')}><Camera size={16}/> Screenshot upload</button>
          <button className={mode === 'manual' ? 'active' : ''} onClick={() => setMode('manual')}><FileText size={16}/> Manual entry</button>
        </div>
        <form onSubmit={submit} className="form-grid">
          {mode === 'screenshot' ? (
            <div className="upload-zone" onClick={() => document.getElementById('shot').click()}>
              <input id="shot" type="file" accept="image/*" hidden onChange={(e) => setFile(e.target.files?.[0] || null)}/>
              <UploadCloud size={30}/>
              <strong>{file ? file.name : 'Drop or choose an MT5 trade-history screenshot'}</strong>
              <p>Demo extraction creates realistic trade data from the upload. You can also fill fields below to override.</p>
              {file && <Badge tone="good"><CheckCircle2 size={13}/> Ready to upload</Badge>}
            </div>
          ) : (
            <div className="callout"><FileText size={17}/><span>Enter the trade details exactly as they appear in your platform. Risk and R:R are derived automatically where possible.</span></div>
          )}

          <div className="form-row three">
            <label>Symbol<input value={form.symbol} onChange={set('symbol')} placeholder="EURUSD"/></label>
            <label>Direction<select value={form.direction} onChange={set('direction')}><option value="buy">Buy</option><option value="sell">Sell</option></select></label>
            <label>Setup tag<input value={form.setupTag} onChange={set('setupTag')} placeholder="Breakout"/></label>
          </div>
          <div className="form-row three">
            <label>Lot size<input type="number" step="0.01" value={form.lotSize} onChange={set('lotSize')}/></label>
            <label>Open price<input type="number" step="0.00001" value={form.openPrice} onChange={set('openPrice')} placeholder="1.08452"/></label>
            <label>Close price<input type="number" step="0.00001" value={form.closePrice} onChange={set('closePrice')} placeholder="1.08610"/></label>
          </div>
          <div className="form-row three">
            <label>Stop loss<input type="number" step="0.00001" value={form.stopLoss} onChange={set('stopLoss')}/></label>
            <label>Take profit<input type="number" step="0.00001" value={form.takeProfit} onChange={set('takeProfit')}/></label>
            <label>P&L<input type="number" step="0.01" value={form.pnl} onChange={set('pnl')} placeholder="125.00"/></label>
          </div>
          <div className="form-row">
            <label>Open time (ISO, optional)<input value={form.openTime} onChange={set('openTime')} placeholder="2026-12-16T09:30:00Z"/></label>
            <label>Notes<textarea rows="2" value={form.notes} onChange={set('notes')} placeholder="What was the setup? Did you follow the plan?"/></label>
          </div>

          {result?.extraction && (
            <div className="callout extraction"><Sparkles size={16}/><span>{result.extraction.mode === 'demo_auto_extract' ? result.extraction.note : 'Provided trade fields were used with the screenshot.'}</span></div>
          )}

          <div className="form-actions">
            <button type="button" className="btn btn-ghost" onClick={() => { setModal(false); setResult(null); }}><X size={15}/> Cancel</button>
            <button className="btn btn-primary" disabled={busy || (mode === 'screenshot' && !file)}>{busy ? <Loader2 className="spin" size={17}/> : <><CheckCircle2 size={16}/> {mode === 'screenshot' ? 'Upload & evaluate' : 'Save & evaluate'}</>}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
