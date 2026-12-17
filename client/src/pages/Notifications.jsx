import { useEffect, useState } from 'react';
import api from '../api.js';
import { useToast } from '../components/Toast.jsx';
import { PageHeader, Spinner, EmptyState, Badge, PriorityIcon, timeAgo } from '../components/UI.jsx';
import { Bell, CheckCheck, BellRing, ShieldAlert, BarChart3, Bot, UserCog } from 'lucide-react';

const CATEGORY_ICON = { Risk: ShieldAlert, Compliance: ShieldAlert, Discipline: BellRing, Performance: BarChart3, 'AI Coach': Bot, Manager: UserCog, Journal: Bell, System: Bell, Subscription: Bell };

export default function Notifications() {
  const { toast } = useToast();
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  const load = () => {
    setLoading(true);
    api.get('/notifications').then((r) => { setItems(r.data.notifications); setUnread(r.data.unreadCount); }).catch((e) => toast(e.message, 'error')).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const markRead = async (id) => {
    try { await api.patch(`/notifications/${id}/read`); setItems((list) => list.map((n) => n._id === id ? { ...n, status: 'read' } : n)); setUnread((u) => Math.max(0, u - 1)); }
    catch (e) { toast(e.message, 'error'); }
  };
  const markAll = async () => {
    try { await api.post('/notifications/read-all'); setItems((l) => l.map((n) => ({ ...n, status: 'read' }))); setUnread(0); toast('All alerts marked as read.', 'success'); }
    catch (e) { toast(e.message, 'error'); }
  };

  const filtered = filter === 'all' ? items : filter === 'unread' ? items.filter((n) => n.status !== 'read') : items.filter((n) => n.priority === filter);

  return (
    <div className="page">
      <PageHeader eyebrow="Core Engine #3" title="Alerts & Notifications" subtitle="Every accountability signal, routed by priority and trigger." actions={<button className="btn btn-ghost" onClick={markAll} disabled={!unread}><CheckCheck size={16}/> Mark all read</button>}/>

      <div className="notification-toolbar">
        <div className="pill-tabs">
          <button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>All ({items.length})</button>
          <button className={filter === 'unread' ? 'active' : ''} onClick={() => setFilter('unread')}>Unread ({unread})</button>
          <button className={filter === 'CRITICAL' ? 'active' : ''} onClick={() => setFilter('CRITICAL')}>Critical</button>
          <button className={filter === 'HIGH' ? 'active' : ''} onClick={() => setFilter('HIGH')}>High</button>
        </div>
        <div className="notification-stats">
          <span><BellRing size={14}/> {items.filter((n) => n.priority === 'CRITICAL').length} critical</span>
          <span><ShieldAlert size={14}/> {items.filter((n) => n.priority === 'HIGH').length} high</span>
        </div>
      </div>

      {loading ? <Spinner label="Loading alerts…"/> : filtered.length === 0 ? (
        <EmptyState title="You're all caught up" description="No notifications match this filter." icon={Bell}/>
      ) : (
        <div className="notification-list">
          {filtered.map((n) => {
            const Icon = CATEGORY_ICON[n.category] || Bell;
            return (
              <div className={`notification-card ${n.status === 'read' ? 'read' : ''} priority-${n.priority.toLowerCase()}`} key={n._id}>
                <span className="notification-icon"><Icon size={19}/></span>
                <div className="notification-body">
                  <div className="notification-title"><strong>{n.title}</strong><PriorityIcon priority={n.priority}/><Badge tone={n.priority === 'CRITICAL' ? 'critical' : n.priority === 'HIGH' ? 'high' : n.priority === 'MEDIUM' ? 'warning' : 'neutral'}>{n.priority}</Badge></div>
                  <p>{n.message}</p>
                  <div className="notification-meta"><span>{n.category}</span><span>·</span><span>{timeAgo(n.createdAt)}</span><span>·</span><span>{n.deliveryChannel?.join(', ')}</span></div>
                </div>
                {n.status !== 'read' && <button className="btn btn-ghost btn-xs" onClick={() => markRead(n._id)}><CheckCheck size={14}/> Mark read</button>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
