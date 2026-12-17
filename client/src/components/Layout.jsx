import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from './Toast.jsx';
import {
  LayoutDashboard, Wallet, BookOpenText, ShieldCheck, ChartNoAxesCombined, MessageSquareText,
  Bell, Settings, LogOut, Menu, X, Sparkles, ChevronDown, Crown, Gauge, UserCog, Shield
} from 'lucide-react';

const traderNav = [
  { to: '/app', label: 'Command Center', icon: LayoutDashboard, end: true },
  { to: '/app/accounts', label: 'Trading Accounts', icon: Wallet },
  { to: '/app/journal', label: 'Trade Journal', icon: BookOpenText },
  { to: '/app/discipline', label: 'Discipline Score', icon: ShieldCheck },
  { to: '/app/reports', label: 'Performance', icon: ChartNoAxesCombined },
  { to: '/app/chat', label: 'Coach Chat', icon: MessageSquareText },
  { to: '/app/notifications', label: 'Alerts', icon: Bell }
];

const managerNav = [
  { to: '/app/manager', label: 'My Traders', icon: UserCog },
  { to: '/app/chat', label: 'Coach Chat', icon: MessageSquareText },
  { to: '/app/notifications', label: 'Alerts', icon: Bell }
];

const adminNav = [
  { to: '/app/admin', label: 'Platform Admin', icon: Shield },
  { to: '/app/accounts', label: 'All Accounts', icon: Wallet },
  { to: '/app/notifications', label: 'Alerts', icon: Bell }
];

export default function Layout() {
  const { user, logout } = useAuth();
  const { toast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const nav = user?.role === 'admin' ? adminNav : user?.role === 'manager' ? managerNav : traderNav;
  const currentLabel = nav.find((n) => n.to === location.pathname)?.label || 'Workspace';

  const doLogout = () => { logout(); navigate('/login'); toast('Signed out', 'info'); };

  return (
    <div className="app-shell">
      {mobileOpen && <div className="sidebar-backdrop" onClick={() => setMobileOpen(false)} />}
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <span className="brand-mark">U</span>
          <div><strong>Upplan</strong><small>Discipline OS</small></div>
          <button className="sidebar-close" onClick={() => setMobileOpen(false)}><X size={18}/></button>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-section-label">WORKSPACE</div>
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              onClick={() => setMobileOpen(false)}
            >
              <item.icon size={18} strokeWidth={1.9} />
              <span>{item.label}</span>
            </NavLink>
          ))}
          <div className="nav-section-label" style={{ marginTop: 22 }}>SYSTEM</div>
          <NavLink to="/app/settings" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} onClick={() => setMobileOpen(false)}>
            <Settings size={18} strokeWidth={1.9}/><span>Settings</span>
          </NavLink>
        </nav>

        <div className="sidebar-plan">
          <div className="plan-glow" />
          <div className="plan-top"><Crown size={16}/><strong>{user?.subscriptionPlan?.toUpperCase() || 'FREE'} PLAN</strong></div>
          <p>Unlock every engine and coach module.</p>
          <button onClick={() => navigate('/app/settings')}>Manage plan →</button>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-btn mobile-menu" onClick={() => setMobileOpen(true)}><Menu size={20}/></button>
            <div className="breadcrumb"><span>Upplan</span><span className="sep">/</span><strong>{currentLabel}</strong></div>
          </div>
          <div className="topbar-right">
            <div className="live-pill"><span className="live-dot"/> Live monitoring</div>
            <button className="icon-btn" onClick={() => navigate('/app/notifications')} aria-label="Notifications"><Bell size={19}/></button>
            <div className="profile-menu">
              <button className="profile-trigger" onClick={() => setProfileOpen((p) => !p)}>
                <span className="avatar">{(user?.fullName || user?.username || 'U').slice(0, 1).toUpperCase()}</span>
                <span className="profile-name">{user?.fullName || user?.username}</span>
                <ChevronDown size={15}/>
              </button>
              {profileOpen && (
                <div className="profile-dropdown">
                  <button onClick={() => { setProfileOpen(false); navigate('/app/settings'); }}><Settings size={16}/> Account settings</button>
                  <button onClick={doLogout}><LogOut size={16}/> Sign out</button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="content"><Outlet /></main>
      </div>
    </div>
  );
}
