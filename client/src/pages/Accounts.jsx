import { useEffect, useState } from 'react';
import api from '../api.js';
import { useToast } from '../components/Toast.jsx';
import { PageHeader, Spinner, EmptyState, Badge, Modal, formatMoney, formatDate } from '../components/UI.jsx';
import { Wallet, Plus, ShieldCheck, Trash2, PencilLine, Activity, X, CheckCircle2 } from 'lucide-react';

const emptyForm = {
  accountName: '', broker: 'MetaTrader 5', platform: 'MT5', accountType: 'Personal', accountSize: 10000,
  accountNumber: '', loggingMethod: 'screenshot', currency: 'USD',
  plan: { riskPerTrade: 1, riskPerDay: 3, maxTradesPerDay: 5, maxLotSize: 2, maxOpenPositions: 3, allowedSessions: ['London', 'New York'], allowedTradingHours: { start: '07:00', end: '21:00' }, maxConsecutiveLosses: 3, minimumRR: 1.5, newsTradingAllowed: true },
  propRules: { dailyDrawdown: 5, overallDrawdown: 10, profitTarget: 10, minTradingDays: 5, maxTradingDays: 30 }
};

export default function Accounts() {
  const { toast } = useToast();
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [details, setDetails] = useState(null);

  const load = () => {
    setLoading(true);
    api.get('/accounts').then((r) => setAccounts(r.data.accounts)).catch((e) => toast(e.message, 'error')).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const openDetails = async (id) => {
    try {
      const { data } = await api.get(`/accounts/${id}`);
      setDetails(data);
    } catch (e) { toast(e.message, 'error'); }
  };

  const create = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = { ...form };
      payload.accountSize = Number(form.accountSize);
      payload.plan = { ...form.plan };
      for (const k of ['riskPerTrade','riskPerDay','maxTradesPerDay','maxLotSize','maxOpenPositions','maxConsecutiveLosses','minimumRR']) payload.plan[k] = Number(form.plan[k]);
      if (form.accountType !== 'Prop Challenge') delete payload.propRules;
      else for (const k of Object.keys(form.propRules)) payload.propRules[k] = Number(form.propRules[k]);
      await api.post('/accounts', payload);
      toast('Trading account activated with risk plan.', 'success');
      setModal(false);
      setForm(emptyForm);
      load();
    } catch (e) { toast(e.message, 'error'); }
    setBusy(false);
  };

  const deactivate = async (id) => {
    if (!window.confirm('Deactivate this account? Its journal will be paused.')) return;
    try { await api.delete(`/accounts/${id}`); toast('Account deactivated', 'success'); load(); }
    catch (e) { toast(e.message, 'error'); }
  };

  const setTop = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const setPlan = (k, v) => setForm((f) => ({ ...f, plan: { ...f.plan, [k]: v } }));

  return (
    <div className="page">
      <PageHeader
        eyebrow="Portfolio"
        title="Trading Accounts"
        subtitle="Each account runs an isolated journal, risk plan, and discipline score track."
        actions={<button className="btn btn-primary" onClick={() => setModal(true)}><Plus size={17}/> Register account</button>}
      />

      {loading ? <Spinner label="Loading accounts…" /> : accounts.length === 0 ? (
        <EmptyState title="No accounts yet" description="Register a trading account to activate your journal." icon={Wallet} action={<button className="btn btn-primary" onClick={() => setModal(true)}>Register your first account</button>}/>
      ) : (
        <div className="account-grid">
          {accounts.map((a) => (
            <div className="card account-card" key={a._id}>
              <div className="account-top">
                <span className="account-icon"><Wallet size={20}/></span>
                <div className="account-titles"><h3>{a.accountName}</h3><p>{a.broker} · {a.platform}</p></div>
                <Badge tone={a.isActive ? 'good' : 'neutral'}>{a.isActive ? 'Active' : 'Paused'}</Badge>
              </div>
              <div className="account-meta">
                <div><span>Account size</span><strong>{formatMoney(a.accountSize, a.currency)}</strong></div>
                <div><span>Type</span><strong>{a.accountType}</strong></div>
                <div><span>Logging</span><strong>{a.loggingMethod === 'screenshot' ? 'Screenshot' : 'MT4/5 Sync'}</strong></div>
                <div><span>Created</span><strong>{formatDate(a.createdAt)}</strong></div>
              </div>
              <div className="account-actions">
                <button className="btn btn-ghost btn-sm" onClick={() => openDetails(a._id)}><ShieldCheck size={15}/> Risk plan</button>
                <button className="btn btn-ghost btn-sm danger" onClick={() => deactivate(a._id)}><Trash2 size={15}/> Pause</button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modal} onClose={() => setModal(false)} title="Register a trading account" wide>
        <form onSubmit={create} className="form-grid">
          <div className="form-section">
            <h4><Wallet size={16}/> Account details</h4>
            <div className="form-row">
              <label>Account name<input required placeholder="e.g. FTMO Challenge — 100K" value={form.accountName} onChange={(e) => setTop('accountName', e.target.value)}/></label>
              <label>Broker<select value={form.broker} onChange={(e) => setTop('broker', e.target.value)}><option>MetaTrader 5</option><option>MetaTrader 4</option><option>Other</option></select></label>
            </div>
            <div className="form-row three">
              <label>Account type<select value={form.accountType} onChange={(e) => setTop('accountType', e.target.value)}><option>Personal</option><option>Prop Challenge</option><option>Funded</option><option>Demo</option></select></label>
              <label>Account size<input type="number" min="1" value={form.accountSize} onChange={(e) => setTop('accountSize', e.target.value)}/></label>
              <label>Logging method<select value={form.loggingMethod} onChange={(e) => setTop('loggingMethod', e.target.value)}><option value="screenshot">Screenshot upload</option><option value="mt_sync">MT4/5 live sync</option></select></label>
            </div>
          </div>

          <div className="form-section">
            <h4><ShieldCheck size={16}/> Risk plan</h4>
            <div className="form-row three">
              <label>Risk / trade (%)<input type="number" step="0.1" value={form.plan.riskPerTrade} onChange={(e) => setPlan('riskPerTrade', e.target.value)}/></label>
              <label>Risk / day (%)<input type="number" step="0.1" value={form.plan.riskPerDay} onChange={(e) => setPlan('riskPerDay', e.target.value)}/></label>
              <label>Max trades / day<input type="number" value={form.plan.maxTradesPerDay} onChange={(e) => setPlan('maxTradesPerDay', e.target.value)}/></label>
            </div>
            <div className="form-row three">
              <label>Max lot size<input type="number" step="0.1" value={form.plan.maxLotSize} onChange={(e) => setPlan('maxLotSize', e.target.value)}/></label>
              <label>Max open positions<input type="number" value={form.plan.maxOpenPositions} onChange={(e) => setPlan('maxOpenPositions', e.target.value)}/></label>
              <label>Minimum R:R<input type="number" step="0.1" value={form.plan.minimumRR} onChange={(e) => setPlan('minimumRR', e.target.value)}/></label>
            </div>
            <div className="form-row three">
              <label>Allowed sessions<select multiple value={form.plan.allowedSessions} onChange={(e) => setPlan('allowedSessions', Array.from(e.target.selectedOptions).map((o) => o.value))}><option>London</option><option>New York</option><option>Asian</option></select></label>
              <label>Start (UTC)<input type="time" value={form.plan.allowedTradingHours.start} onChange={(e) => setPlan('allowedTradingHours', { ...form.plan.allowedTradingHours, start: e.target.value })}/></label>
              <label>End (UTC)<input type="time" value={form.plan.allowedTradingHours.end} onChange={(e) => setPlan('allowedTradingHours', { ...form.plan.allowedTradingHours, end: e.target.value })}/></label>
            </div>
            <label className="check"><input type="checkbox" checked={form.plan.newsTradingAllowed} onChange={(e) => setPlan('newsTradingAllowed', e.target.checked)}/> Allow trading during high-impact news</label>
          </div>

          {form.accountType === 'Prop Challenge' && (
            <div className="form-section">
              <h4><Activity size={16}/> Prop firm rules</h4>
              <div className="form-row three">
                {Object.entries(form.propRules).map(([k, v]) => (
                  <label key={k}>{k.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase())} (%)<input type="number" step="0.1" value={v} onChange={(e) => setForm((f) => ({ ...f, propRules: { ...f.propRules, [k]: e.target.value } }))}/></label>
                ))}
              </div>
            </div>
          )}

          <div className="form-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setModal(false)}>Cancel</button>
            <button className="btn btn-primary" disabled={busy}>{busy ? 'Activating…' : <><CheckCircle2 size={16}/> Activate account</>}</button>
          </div>
        </form>
      </Modal>

      <Modal open={!!details} onClose={() => setDetails(null)} title="Risk plan">
        {details && (
          <div className="detail-view">
            <div className="detail-head"><div><h3>{details.account.accountName}</h3><p>{details.account.broker} · {formatMoney(details.account.accountSize, details.account.currency)}</p></div><Badge tone={details.account.isActive ? 'good' : 'neutral'}>{details.account.isActive ? 'Active' : 'Paused'}</Badge></div>
            {details.riskPlan ? (
              <div className="detail-grid">
                {Object.entries(details.riskPlan).filter(([k]) => !['_id','__v','createdAt','updatedAt','accountId'].includes(k)).map(([k, v]) => (
                  <div key={k}><span>{k.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase())}</span><strong>{typeof v === 'object' ? JSON.stringify(v) : String(v)}</strong></div>
                ))}
              </div>
            ) : <EmptyState title="No active risk plan" description="This account has no active plan."/>}
            <div className="form-actions"><button className="btn btn-ghost" onClick={() => setDetails(null)}><X size={15}/> Close</button><button className="btn btn-ghost" onClick={() => { setDetails(null); toast('Plan editing is available via the API in this demo.', 'info'); }}><PencilLine size={15}/> Edit plan</button></div>
          </div>
        )}
      </Modal>
    </div>
  );
}
