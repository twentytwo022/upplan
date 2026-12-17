import { useEffect, useState } from 'react';
import api from '../api.js';
import { useToast } from '../components/Toast.jsx';
import { PageHeader, StatCard, Spinner, EmptyState, Badge, Modal, formatDate } from '../components/UI.jsx';
import { Shield, Users, Wallet, BookOpenText, ShieldAlert, Bell, UserCog, Gavel, Activity } from 'lucide-react';

export default function Admin() {
  const { toast } = useToast();
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [actions, setActions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [assignModal, setAssignModal] = useState(false);
  const [form, setForm] = useState({ managerId: '', traderId: '', accountId: '', payoutRate: 99 });

  const load = () => {
    setLoading(true);
    Promise.all([api.get('/admin/overview'), api.get('/users'), api.get('/admin/actions')]).then(([a, b, c]) => {
      setStats(a.data.stats); setUsers(b.data.users); setActions(c.data.actions);
    }).catch((e) => toast(e.message, 'error')).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const assign = async (e) => {
    e.preventDefault();
    try { await api.post('/managers/assignments', form); toast('Manager assigned. Chat room created.', 'success'); setAssignModal(false); load(); }
    catch (err) { toast(err.message, 'error'); }
  };

  const managers = users.filter((u) => u.role === 'manager');
  const traders = users.filter((u) => u.role === 'trader');

  if (loading) return <Spinner label="Loading admin console…"/>;

  return (
    <div className="page">
      <PageHeader eyebrow="Role: Admin" title="Platform Admin" subtitle="Monitor platform health, users, assignments, and audit actions." actions={<button className="btn btn-primary" onClick={() => setAssignModal(true)}><UserCog size={16}/> Assign manager</button>}/>

      <div className="stat-grid">
        <StatCard label="Users" value={stats?.users ?? 0} icon={Users}/>
        <StatCard label="Accounts" value={stats?.accounts ?? 0} icon={Wallet}/>
        <StatCard label="Trades" value={stats?.trades ?? 0} icon={BookOpenText}/>
        <StatCard label="Open Violations" value={stats?.openViolations ?? 0} icon={ShieldAlert} tone={(stats?.openViolations || 0) > 0 ? 'bad' : 'good'}/>
        <StatCard label="Active Assignments" value={stats?.activeAssignments ?? 0} icon={UserCog}/>
        <StatCard label="Admin Actions" value={stats?.adminActions ?? 0} icon={Gavel}/>
      </div>

      <div className="grid-2">
        <section className="card">
          <div className="card-head"><div><h3><Users size={17}/> User Directory</h3><p>{users.length} registered accounts</p></div></div>
          <div className="table-scroll"><table className="data-table"><thead><tr><th>User</th><th>Email</th><th>Role</th><th>Plan</th><th>Joined</th></tr></thead><tbody>{users.map((u) => (
            <tr key={u._id}><td><strong>{u.fullName || u.username}</strong></td><td><small>{u.email}</small></td><td><Badge tone={u.role === 'admin' ? 'critical' : u.role === 'manager' ? 'warning' : 'neutral'}>{u.role}</Badge></td><td><Badge tone="good">{u.subscriptionPlan}</Badge></td><td><small>{formatDate(u.createdAt)}</small></td></tr>
          ))}</tbody></table></div>
        </section>

        <section className="card">
          <div className="card-head"><div><h3><Gavel size={17}/> Audit Trail</h3><p>Admin overrides and dispute resolutions</p></div><Activity size={18} className="text-muted"/></div>
          {actions.length ? <div className="event-list">{actions.map((a) => (
            <div className="event-row" key={a._id}><span className="event-dot bad"/><div><strong>{a.action.replace(/_/g, ' ')}</strong><small>{a.reason || 'No reason provided'} · {a.targetType}</small></div><Badge>{a.adminId?.fullName || 'Admin'}</Badge><time>{formatDate(a.createdAt)}</time></div>
          ))}</div> : <EmptyState title="No admin actions" description="Overrides and annulments will be logged here." icon={Shield}/>}
        </section>
      </div>

      <Modal open={assignModal} onClose={() => setAssignModal(false)} title="Assign a trade manager">
        <form onSubmit={assign} className="form-grid">
          <label>Manager<select required value={form.managerId} onChange={(e) => setForm((f) => ({ ...f, managerId: e.target.value }))}><option value="">Select manager</option>{managers.map((m) => <option key={m._id} value={m._id}>{m.fullName || m.username}</option>)}</select></label>
          <label>Trader<select required value={form.traderId} onChange={(e) => setForm((f) => ({ ...f, traderId: e.target.value }))}><option value="">Select trader</option>{traders.map((t) => <option key={t._id} value={t._id}>{t.fullName || t.username} · {t.email}</option>)}</select></label>
          <label>Monthly payout rate ($)<input type="number" min="0" value={form.payoutRate} onChange={(e) => setForm((f) => ({ ...f, payoutRate: e.target.value }))}/></label>
          <div className="form-actions"><button type="button" className="btn btn-ghost" onClick={() => setAssignModal(false)}>Cancel</button><button className="btn btn-primary"><UserCog size={15}/> Assign</button></div>
        </form>
      </Modal>
    </div>
  );
}
