import { useEffect, useRef, useState } from 'react';
import api from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import { PageHeader, Spinner, EmptyState, Badge, formatDate } from '../components/UI.jsx';
import { MessageSquareText, Send, Bot, UserCog, Sparkles, Paperclip, Image } from 'lucide-react';

export default function Chat() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [rooms, setRooms] = useState([]);
  const [roomId, setRoomId] = useState('');
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    api.get('/chat/rooms').then((r) => {
      setRooms(r.data.rooms);
      if (r.data.rooms.length) setRoomId(r.data.rooms[0]._id);
    }).catch((e) => toast(e.message, 'error')).finally(() => setLoading(false));
  }, []);

  const loadMessages = () => {
    if (!roomId) return;
    api.get(`/chat/rooms/${roomId}/messages`).then((r) => setMessages(r.data.messages)).catch((e) => toast(e.message, 'error'));
  };
  useEffect(loadMessages, [roomId]);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const send = async (e) => {
    e.preventDefault();
    if (!text.trim() || !roomId) return;
    setSending(true);
    try {
      const { data } = await api.post(`/chat/rooms/${roomId}/messages`, { text });
      setMessages((m) => [...m, data.message, ...(data.aiMessage ? [data.aiMessage] : [])]);
      setText('');
    } catch (e) { toast(e.message, 'error'); }
    setSending(false);
  };

  const room = rooms.find((r) => r._id === roomId);

  return (
    <div className="page chat-page">
      <PageHeader eyebrow="Support Modules" title="Coach Chat" subtitle="AI accountability nudges and human manager coaching — in one place." />

      {loading ? <Spinner label="Loading conversations…"/> : rooms.length === 0 ? (
        <EmptyState title="No conversations" description="Chat rooms appear once you have an AI coach or assigned manager." icon={MessageSquareText}/>
      ) : (
        <div className="chat-layout">
          <aside className="chat-rooms">
            <div className="chat-rooms-head"><strong>Conversations</strong><small>{rooms.length}</small></div>
            {rooms.map((r) => (
              <button key={r._id} className={`chat-room ${roomId === r._id ? 'active' : ''}`} onClick={() => setRoomId(r._id)}>
                <span className={`room-icon ${r.type}`}>{r.type === 'ai' ? <Bot size={18}/> : <UserCog size={18}/>}</span>
                <span><strong>{r.type === 'ai' ? 'AI Discipline Coach' : 'Trade Manager'}</strong><small>{r.type === 'ai' ? 'Instant guidance, 24/7' : 'Human coaching & reviews'}</small></span>
              </button>
            ))}
            <div className="chat-tip"><Sparkles size={15}/><span>Tip: ask about revenge trading, risk, drawdown, or your plan.</span></div>
          </aside>

          <section className="card chat-panel">
            <div className="chat-panel-head">
              <div className="chat-room-title">
                <span className={`room-icon ${room?.type}`}>{room?.type === 'ai' ? <Bot size={18}/> : <UserCog size={18}/>}</span>
                <div><strong>{room?.type === 'ai' ? 'AI Discipline Coach' : 'Trade Manager'}</strong><small><span className="live-dot"/> Online · replies instantly</small></div>
              </div>
              <Badge tone={room?.type === 'ai' ? 'good' : 'warning'}>{room?.type === 'ai' ? 'AI' : 'HUMAN'}</Badge>
            </div>

            <div className="chat-messages">
              {messages.length === 0 ? <EmptyState title="Start the conversation" description="Ask a discipline question or upload an MT5 screenshot via the Journal." icon={MessageSquareText}/> : messages.map((m) => {
                const mine = String(m.senderId || '') === String(user?._id || '');
                return (
                  <div className={`chat-bubble ${mine ? 'mine' : 'theirs'}`} key={m._id}>
                    {!mine && <span className={`bubble-avatar ${m.senderRole}`}>{m.senderRole === 'ai' ? <Bot size={15}/> : (m.senderRole || 'U').slice(0,1).toUpperCase()}</span>}
                    <div className="bubble-content"><p>{m.text}</p><small>{formatDate(m.createdAt)}</small></div>
                  </div>
                );
              })}
              <div ref={bottomRef}/>
            </div>

            <form className="chat-input" onSubmit={send}>
              <button type="button" className="icon-btn" onClick={() => toast('Screenshot uploads are handled in the Trade Journal for trade parsing.', 'info')}><Paperclip size={18}/></button>
              <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask your coach anything about discipline…"/>
              <button type="button" className="icon-btn" onClick={() => toast('Image attachments are available in production; use Journal for MT5 screenshots.', 'info')}><Image size={18}/></button>
              <button className="btn btn-primary btn-send" disabled={sending || !text.trim()}><Send size={17}/></button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
