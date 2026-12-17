import React, { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import api from '../api.js';
import { ShieldCheck, ArrowRight, Sparkles, Eye, EyeOff, Loader2, Check, BarChart3, BellRing, Bot, TrendingUp, LockKeyhole } from 'lucide-react';

function AuthShell({ children, side }) {
  return (
    <div className="auth-page">
      <div className="auth-visual">
        <div className="auth-visual-bg" />
        <div className="auth-brand"><span className="brand-mark">U</span> Upplan</div>
        <div className="auth-visual-content">
          <div className="auth-tag"><Sparkles size={14} /> {side.tag}</div>
          <h1>{side.title}</h1>
          <p>{side.subtitle}</p>
          <div className="auth-feature-list">
            {side.features.map((f, i) => (
              <div className="auth-feature" key={i}><span className="auth-feature-icon">{f.icon}</span><div><strong>{f.title}</strong><small>{f.desc}</small></div></div>
            ))}
          </div>
        </div>
        <div className="auth-quote">“{side.quote}”<span>— Upplan manifesto</span></div>
      </div>
      <div className="auth-form-side">{children}</div>
    </div>
  );
}

export default function Login() {
  const { user, login, register } = useAuth();
  const { toast } = useToast();
  const location = useLocation();
  const [mode, setMode] = useState('login');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ email: '', password: '', username: '', fullName: '' });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  if (user && location.state?.from !== '/login') return <Navigate to="/app" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === 'login') {
        await login(form.email, form.password);
        toast('Welcome back. Let’s trade the plan.', 'success');
      } else {
        await register({ username: form.username || form.email.split('@')[0], email: form.email, password: form.password, fullName: form.fullName });
        toast('Account created. Welcome to Upplan!', 'success');
      }
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const demoLogin = async () => {
    setBusy(true);
    try {
      await login('demo@upplan.app', 'Demo1234!');
      toast('Demo account loaded — explore freely.', 'success');
    } catch (err) { toast(err.message, 'error'); }
    setBusy(false);
  };

  return (
    <AuthShell
      side={{
        tag: 'Real-time trading discipline',
        title: 'We look, you leap.',
        subtitle: 'A prop-desk risk manager in your pocket. Upplan watches your behavior in real time and enforces the plan you agreed to follow.',
        quote: 'Discipline is the edge.',
        features: [
          { icon: <ShieldCheck size={18}/>, title: 'Rule Compliance Engine', desc: 'Flags risk breaches as they happen.' },
          { icon: <BarChart3 size={18}/>, title: 'Weighted Discipline Score', desc: 'Five categories, recalculated live.' },
          { icon: <BellRing size={18}/>, title: 'Smart Notifications', desc: 'Alerts escalate when it matters.' },
          { icon: <Bot size={18}/>, title: 'AI & Human Coaching', desc: 'Correction guidance that sticks.' }
        ]
      }}
    >
      <div className="auth-form-wrap">
        <div className="auth-mobile-brand"><span className="brand-mark">U</span> Upplan</div>
        <div className="auth-heading">
          <h2>{mode === 'login' ? 'Welcome back' : 'Start your accountability journey'}</h2>
          <p>{mode === 'login' ? 'Sign in to your trading command center.' : 'Create your free account in seconds.'}</p>
        </div>

        <div className="auth-tabs">
          <button className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')}>Sign in</button>
          <button className={mode === 'register' ? 'active' : ''} onClick={() => setMode('register')}>Create account</button>
        </div>

        <form onSubmit={submit} className="auth-form">
          {mode === 'register' && (
            <>
              <label>Username<input value={form.username} onChange={set('username')} placeholder="trader_01" required /></label>
              <label>Full name<input value={form.fullName} onChange={set('fullName')} placeholder="Alex Trader" /></label>
            </>
          )}
          <label>Email address<input type="email" value={form.email} onChange={set('email')} placeholder="you@example.com" required /></label>
          <label>Password
            <div className="pw-field">
              <input type={showPw ? 'text' : 'password'} value={form.password} onChange={set('password')} placeholder="••••••••" required minLength={6} />
              <button type="button" onClick={() => setShowPw((s) => !s)}>{showPw ? <EyeOff size={17}/> : <Eye size={17}/>}</button>
            </div>
          </label>
          <button className="btn btn-primary btn-full" disabled={busy}>
            {busy ? <Loader2 className="spin" size={18}/> : <>{mode === 'login' ? 'Sign in' : 'Create account'} <ArrowRight size={17}/></>}
          </button>
        </form>

        <div className="auth-divider"><span>or</span></div>
        <button className="btn btn-ghost btn-full" onClick={demoLogin} disabled={busy}>
          <Sparkles size={17}/> Explore the live demo
        </button>
        <div className="demo-hint"><LockKeyhole size={14}/> Demo: demo@upplan.app / Demo1234!</div>

        <div className="auth-trust">
          <span><Check size={14}/> No card required</span>
          <span><Check size={14}/> Real-time discipline</span>
          <span><Check size={14}/> Cancel anytime</span>
        </div>
      </div>
    </AuthShell>
  );
}
