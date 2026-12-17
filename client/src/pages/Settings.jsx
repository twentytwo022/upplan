import { useEffect, useState } from 'react';
import api from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import { PageHeader, Badge, Spinner } from '../components/UI.jsx';
import { Settings as SettingsIcon, User, Crown, Check, CreditCard, BellRing, Globe2 } from 'lucide-react';

const PLANS = [
  { id: 'free', name: 'Free', price: 0, features: ['Monthly performance report', 'Screenshot trade logging', 'Weekly discipline score'] },
  { id: 'paid', name: 'Paid', price: 19, features: ['Daily + weekly reports', 'Trade-by-trade review', 'Real-time rule alerts'] },
  { id: 'pro', name: 'Pro', price: 49, features: ['Everything in Paid', 'MT4/5 live sync', 'AI correction guidance', 'Trade Manager assignment'], popular: true }
];

export default function Settings() {
  const { user, setPlan } = useAuth();
  const { toast } = useToast();
  const [profile, setProfile] = useState({ fullName: '', country: '', timezone: 'UTC', username: '' });
  const [prefs, setPrefs] = useState(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.get('/users/me'), api.get('/notifications/preferences')]).then(([a, b]) => {
      setProfile({ fullName: a.data.user.fullName || '', country: a.data.user.country || '', timezone: a.data.user.timezone || 'UTC', username: a.data.user.username || '' });
      setPrefs(b.data.preferences);
    }).catch((e) => toast(e.message, 'error')).finally(() => setLoading(false));
  }, []);

  const saveProfile = async (e) => {
    e.preventDefault(); setBusy(true);
    try { await api.patch('/users/me', profile); toast('Profile updated.', 'success'); }
    catch (err) { toast(err.message, 'error'); }
    setBusy(false);
  };

  const upgrade = async (plan) => {
    setBusy(true);
    try {
      const { data } = await api.post('/subscriptions/upgrade', { plan });
      setPlan(data.plan);
      toast(`Upgraded to ${plan.toUpperCase()} (demo checkout).`, 'success');
    } catch (e) { toast(e.message, 'error'); }
    setBusy(false);
  };

  if (loading) return <Spinner label="Loading settings…"/>;

  return (
    <div className="page">
      <PageHeader eyebrow="Account" title="Settings" subtitle="Manage your profile, notification preferences, and subscription plan." />

      <div className="settings-grid">
        <section className="card">
          <div className="card-head"><div><h3><User size={17}/> Profile</h3><p>Your trader identity details</p></div></div>
          <form onSubmit={saveProfile} className="form-grid">
            <div className="form-row"><label>Username<input value={profile.username} onChange={(e) => setProfile((p) => ({ ...p, username: e.target.value }))}/></label><label>Full name<input value={profile.fullName} onChange={(e) => setProfile((p) => ({ ...p, fullName: e.target.value }))}/></label></div>
            <div className="form-row"><label>Country<input value={profile.country} onChange={(e) => setProfile((p) => ({ ...p, country: e.target.value }))}/></label><label>Timezone<select value={profile.timezone} onChange={(e) => setProfile((p) => ({ ...p, timezone: e.target.value }))}><option>UTC</option><option>America/New_York</option><option>Europe/London</option><option>Asia/Singapore</option></select></label></div>
            <div className="form-actions"><button className="btn btn-primary" disabled={busy}><Check size={15}/> Save profile</button></div>
          </form>
        </section>

        <section className="card">
          <div className="card-head"><div><h3><BellRing size={17}/> Notification Preferences</h3><p>Choose how alerts reach you</p></div></div>
          {prefs && (
            <div className="preference-list">
              {Object.entries(prefs).map(([k, v]) => (
                <label key={k} className="preference-row"><div><strong>{k.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase())}</strong><small>{k === 'smsCriticalOnly' ? 'SMS reserved for critical alerts only' : 'Receive notifications on this channel'}</small></div><input type="checkbox" checked={!!v} onChange={(e) => setPrefs((p) => ({ ...p, [k]: e.target.checked }))}/></label>
              ))}
              <div className="form-actions"><button className="btn btn-primary" onClick={() => toast('Preferences saved (demo).', 'success')}><Check size={15}/> Save preferences</button></div>
            </div>
          )}
        </section>
      </div>

      <section className="plans-section">
        <div className="plans-head"><div><Crown size={20}/><h3>Subscription</h3><p>Current plan: <Badge tone="good">{user?.subscriptionPlan?.toUpperCase()}</Badge></p></div></div>
        <div className="plans-grid">
          {PLANS.map((p) => (
            <div className={`plan-card ${p.popular ? 'popular' : ''} ${user?.subscriptionPlan === p.id ? 'current' : ''}`} key={p.id}>
              {p.popular && <span className="plan-badge">MOST POPULAR</span>}
              <h4>{p.name}</h4>
              <div className="plan-price">${p.price}<small>/month</small></div>
              <ul>{p.features.map((f) => <li key={f}><Check size={15}/>{f}</li>)}</ul>
              <button className={`btn ${user?.subscriptionPlan === p.id ? 'btn-ghost' : p.popular ? 'btn-primary' : 'btn-outline'}`} disabled={busy || user?.subscriptionPlan === p.id} onClick={() => upgrade(p.id)}>
                {user?.subscriptionPlan === p.id ? <><Check size={15}/> Current plan</> : <><CreditCard size={15}/> Switch to {p.name}</>}
              </button>
            </div>
          ))}
        </div>
        <p className="plans-note"><Globe2 size={14}/> Demo checkout — no real payment is processed. Upgrade instantly to preview gated features.</p>
      </section>
    </div>
  );
}
