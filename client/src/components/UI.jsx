import { Loader2, Inbox, ShieldCheck, AlertTriangle, Info, CheckCircle2, XCircle } from 'lucide-react';

export function PageHeader({ eyebrow, title, subtitle, actions }) {
  return (
    <div className="page-header">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  );
}

export function Spinner({ label = 'Loading…' }) {
  return <div className="state-box"><Loader2 className="spin" size={24}/><span>{label}</span></div>;
}

export function EmptyState({ title = 'Nothing here yet', description, icon: Icon = Inbox, action }) {
  return (
    <div className="state-box empty-state">
      <div className="state-icon"><Icon size={28}/></div>
      <strong>{title}</strong>
      {description && <p>{description}</p>}
      {action}
    </div>
  );
}

export function StatCard({ label, value, sub, icon: Icon, tone = 'default', trend }) {
  return (
    <div className={`stat-card tone-${tone}`}>
      <div className="stat-head"><span>{label}</span>{Icon && <Icon size={18}/>}</div>
      <div className="stat-value">{value}</div>
      <div className="stat-foot">
        {sub && <span>{sub}</span>}
        {trend && <span className={`trend ${trend > 0 ? 'up' : 'down'}`}>{trend > 0 ? '▲' : '▼'} {Math.abs(trend)}%</span>}
      </div>
    </div>
  );
}

export function Badge({ children, tone = 'neutral' }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

export function StatusBadge({ status }) {
  const tone = status === 'Elite' ? 'elite' : status === 'Good' ? 'good' : status === 'Warning' ? 'warning' : status === 'High Risk' ? 'high' : 'critical';
  return <Badge tone={tone}>{status}</Badge>;
}

export function SeverityBadge({ severity }) {
  const tone = severity === 'CRITICAL' ? 'critical' : severity === 'HIGH' ? 'high' : severity === 'MEDIUM' ? 'warning' : 'neutral';
  return <Badge tone={tone}>{severity}</Badge>;
}

export function PriorityIcon({ priority }) {
  if (priority === 'CRITICAL') return <XCircle size={16} className="text-critical"/>;
  if (priority === 'HIGH') return <AlertTriangle size={16} className="text-high"/>;
  if (priority === 'MEDIUM') return <Info size={16} className="text-warning"/>;
  return <Info size={16} className="text-muted"/>;
}

export function ProgressRing({ value, size = 120, stroke = 10, label }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.max(0, Math.min(100, value)) / 100) * c;
  const color = value >= 90 ? '#34d399' : value >= 80 ? '#22c55e' : value >= 70 ? '#fbbf24' : value >= 60 ? '#fb923c' : '#f87171';
  return (
    <div className="progress-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle cx={size/2} cy={size/2} r={r} stroke="rgba(255,255,255,.07)" strokeWidth={stroke} fill="none"/>
        <circle cx={size/2} cy={size/2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={offset} transform={`rotate(-90 ${size/2} ${size/2})`} />
      </svg>
      <div className="ring-label"><strong style={{ color }}>{value}</strong><small>{label || 'score'}</small></div>
    </div>
  );
}

export function CategoryBars({ score }) {
  const items = [
    ['Risk', score?.riskScore ?? 100],
    ['Execution', score?.executionScore ?? 100],
    ['Journal', score?.journalScore ?? 100],
    ['Consistency', score?.consistencyScore ?? 100],
    ['Emotional', score?.emotionalScore ?? 100]
  ];
  return (
    <div className="category-bars">
      {items.map(([label, val]) => (
        <div className="cat-row" key={label}>
          <span className="cat-label">{label}</span>
          <div className="cat-track"><div className="cat-fill" style={{ width: `${val}%`, background: val >= 90 ? '#34d399' : val >= 70 ? '#fbbf24' : '#f87171' }}/></div>
          <strong className="cat-val">{val}</strong>
        </div>
      ))}
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide }) {
  if (!open) return null;
  return (
    <div className="modal-overlay" onMouseDown={onClose}>
      <div className={`modal ${wide ? 'modal-wide' : ''}`} onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-head"><h3>{title}</h3><button className="icon-btn" onClick={onClose}>×</button></div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export function formatMoney(n, currency = 'USD') {
  const v = Number(n || 0);
  try { return new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 2 }).format(v); }
  catch { return `$${v.toFixed(2)}`; }
}

export function formatDate(v) {
  if (!v) return '—';
  const d = new Date(v);
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function timeAgo(v) {
  if (!v) return '—';
  const diff = Date.now() - new Date(v).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}
