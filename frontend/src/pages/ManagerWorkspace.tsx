import React, { useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import {
  Video, Calendar, Clock, Users, Plus, ExternalLink,
  RefreshCw, Search, X,
  Table2, LayoutList, Mic, MicOff, Sparkles, FileText,
  ChevronLeft, ChevronRight, LogOut, ShieldCheck
} from 'lucide-react';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

function toYYYYMMDD(y: number, m: number, d: number) {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function getBadgeStyle(status: string) {
  switch (status) {
    case 'closed':
      return { bg: 'rgba(16,185,129,0.16)', color: '#6ee7b7', border: '1px solid rgba(16,185,129,0.45)', label: 'Complete & Closed' };
    case 'postponed':
      return { bg: 'rgba(249,115,22,0.16)', color: '#fdba74', border: '1px solid rgba(249,115,22,0.45)', label: 'Postponed' };
    case 'continuing':
      return { bg: 'rgba(245,158,11,0.16)', color: '#fcd34d', border: '1px solid rgba(245,158,11,0.45)', label: 'Continuing' };
    default:
      return { bg: 'rgba(14,165,233,0.16)', color: '#7dd3fc', border: '1px solid rgba(14,165,233,0.45)', label: 'Scheduled' };
  }
}

const cardStyle: React.CSSProperties = {
  background: '#1e293b',
  border: '1px solid #334155',
  borderRadius: '12px',
  padding: '16px',
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  background: '#0f172a',
  border: '1px solid #334155',
  borderRadius: '8px',
  padding: '8px 10px',
  fontSize: '12px',
  color: '#f8fafc',
  boxSizing: 'border-box',
};

export default function ManagerWorkspace() {
  const now = new Date();
  const todayStr = toYYYYMMDD(now.getFullYear(), now.getMonth(), now.getDate());

  const [user, setUser] = useState<any>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [activeView, setActiveView] = useState<'calendar' | 'sheet' | 'meetings'>('calendar');
  const [meetings, setMeetings] = useState<any[]>([]);
  const [reportees, setReportees] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'scheduled' | 'follow_up' | 'closed'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [defaultMeetLink, setDefaultMeetLink] = useState('https://meet.google.com/gzo-dhjh-okf');

  // Create Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [savingNew, setSavingNew] = useState(false);
  const [createError, setCreateError] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [newForm, setNewForm] = useState({
    title: '',
    meetingType: 'team',
    meetingMode: 'Google Meet',
    assignedTo: '',
    assignedToEmail: '',
    meetingWith: '',
    meetingWithEmail: '',
    meetingDate: todayStr,
    meetingTime: '10:00',
    meetLink: 'https://meet.google.com/gzo-dhjh-okf',
    sendInvite: true,
    taskItems: [{ title: '', followUpDate: todayStr, frequency: '' }],
  });

  // Update Task Modal
  const [taskTarget, setTaskTarget] = useState<{ meeting: any; task: any } | null>(null);
  const [taskForm, setTaskForm] = useState({ status: 'continuing', nextDate: '', discussion: '' });
  const [savingTask, setSavingTask] = useState(false);

  // Notes Modal
  const [notesTarget, setNotesTarget] = useState<any>(null);
  const [notesRaw, setNotesRaw] = useState('');
  const [notesSummary, setNotesSummary] = useState('');
  const [notesActionItems, setNotesActionItems] = useState<any[]>([]);
  const [extractingNotes, setExtractingNotes] = useState(false);
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesError, setNotesError] = useState('');
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  const authHeaders = () => {
    const t = localStorage.getItem('emyris_ws_token');
    return t ? { Authorization: `Bearer ${t}` } : {};
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await axios.get('/api/workspace/tasks', { headers: authHeaders() });
      if (res.data?.success) {
        setMeetings(res.data.meetings || []);
        setReportees(res.data.reportees || []);
        setUser(res.data.user);
        if (res.data.defaultMeetLink) {
          setDefaultMeetLink(res.data.defaultMeetLink);
          setNewForm((p) => ({
            ...p,
            meetLink: res.data.defaultMeetLink,
            meetingWith: res.data.user?.name || 'Regional Manager',
            meetingWithEmail: res.data.user?.email || '',
          }));
        }
      }
    } catch (e: any) {
      if (e?.response?.status === 401) setUser(null);
    } finally {
      setLoading(false);
      setAuthChecking(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    try {
      setLoggingIn(true);
      const res = await axios.post('/api/workspace/login', { email: loginEmail, password: loginPassword });
      if (res.data?.success) {
        if (res.data.token) localStorage.setItem('emyris_ws_token', res.data.token);
        setUser(res.data.user);
        await loadData();
      } else {
        setLoginError(res.data?.message || 'Login failed');
      }
    } catch (err: any) {
      setLoginError(err?.response?.data?.message || 'Invalid credentials');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    localStorage.removeItem('emyris_ws_token');
    await axios.post('/api/workspace/logout').catch(() => {});
    setUser(null);
    setMeetings([]);
  };

  const stats = useMemo(() => ({
    total: meetings.length,
    scheduled: meetings.filter((m) => m.status === 'scheduled').length,
    followUp: meetings.filter((m) => m.status === 'follow_up').length,
    closed: meetings.filter((m) => m.status === 'closed').length,
  }), [meetings]);

  const filteredMeetings = useMemo(() => {
    return meetings.filter((m) => {
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        String(m.title || '').toLowerCase().includes(q) ||
        String(m.assignedTo || '').toLowerCase().includes(q) ||
        (m.taskItems || []).some((t: any) => String(t.title || '').toLowerCase().includes(q))
      );
    });
  }, [meetings, statusFilter, searchQuery]);

  const toggleReportee = (r: any) => {
    const next = selectedIds.includes(r.id) ? selectedIds.filter((x) => x !== r.id) : [...selectedIds, r.id];
    setSelectedIds(next);
    const chosen = reportees.filter((x) => next.includes(x.id));
    setNewForm((p) => ({
      ...p,
      assignedTo: chosen.map((x) => x.name).join(', '),
      assignedToEmail: chosen.map((x) => x.email).filter(Boolean).join(', '),
    }));
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');
    if (!newForm.title.trim() || !newForm.assignedTo.trim() || !newForm.meetingDate || !newForm.meetingTime) {
      setCreateError('Please fill Meeting Title, Assigned To, Date, and Time.');
      return;
    }
    try {
      setSavingNew(true);
      const res = await axios.post('/api/workspace/tasks', newForm, { headers: authHeaders() });
      if (res.data?.meeting) setMeetings((p) => [res.data.meeting, ...p]);
      setShowCreateModal(false);
      setSelectedIds([]);
      setNewForm({
        title: '', meetingType: 'team', meetingMode: 'Google Meet',
        assignedTo: '', assignedToEmail: '',
        meetingWith: user?.name || 'Regional Manager', meetingWithEmail: user?.email || '',
        meetingDate: todayStr, meetingTime: '10:00', meetLink: defaultMeetLink,
        sendInvite: true, taskItems: [{ title: '', followUpDate: todayStr, frequency: '' }],
      });
    } catch (err: any) {
      setCreateError(err?.response?.data?.message || 'Failed to save regional assignment');
    } finally {
      setSavingNew(false);
    }
  };

  const handleTaskUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTarget) return;
    try {
      setSavingTask(true);
      const res = await axios.put(
        `/api/workspace/tasks/${taskTarget.meeting.id}`,
        { action: 'update_task_item', taskId: taskTarget.task.id, ...taskForm },
        { headers: authHeaders() }
      );
      if (res.data?.meeting) {
        setMeetings((p) => p.map((m) => (m.id === taskTarget.meeting.id ? res.data.meeting : m)));
      }
      setTaskTarget(null);
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to update');
    } finally {
      setSavingTask(false);
    }
  };

  const toggleVoice = () => {
    if (isListening) {
      try { recognitionRef.current?.stop(); } catch {}
      setIsListening(false);
      return;
    }
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { setNotesError('Live mic dictation works in Chrome/Edge. Paste notes below.'); return; }
    setNotesError('');
    const rec = new SR();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = 'en-IN';
    rec.onresult = (ev: any) => {
      let chunk = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        if (ev.results[i].isFinal) chunk += ev.results[i][0].transcript + ' ';
      }
      if (chunk.trim()) setNotesRaw((p) => (p ? `${p.trim()}\n${chunk.trim()}` : chunk.trim()));
    };
    rec.onend = () => setIsListening(false);
    recognitionRef.current = rec;
    rec.start();
    setIsListening(true);
  };

  const handleExtractNotes = async () => {
    if (!notesTarget || !notesRaw.trim()) { setNotesError('Dictate or paste notes first.'); return; }
    try {
      setExtractingNotes(true);
      const res = await axios.post(
        `/api/workspace/tasks/${notesTarget.id}/notes`,
        { mode: 'extract', rawNotes: notesRaw },
        { headers: authHeaders() }
      );
      setNotesSummary(res.data.summary || '');
      setNotesActionItems(res.data.actionItems || []);
    } catch (err: any) {
      setNotesError(err?.response?.data?.message || 'Extraction failed');
    } finally {
      setExtractingNotes(false);
    }
  };

  const handleSaveNotes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notesTarget) return;
    try {
      setSavingNotes(true);
      try { recognitionRef.current?.stop(); } catch {}
      setIsListening(false);
      const res = await axios.post(
        `/api/workspace/tasks/${notesTarget.id}/notes`,
        { mode: 'save', rawNotes: notesRaw, summary: notesSummary, actionItems: notesActionItems },
        { headers: authHeaders() }
      );
      if (res.data?.meeting) setMeetings((p) => p.map((m) => (m.id === notesTarget.id ? res.data.meeting : m)));
      setNotesTarget(null);
    } catch (err: any) {
      setNotesError(err?.response?.data?.message || 'Failed to save notes');
    } finally {
      setSavingNotes(false);
    }
  };

  const firstDay = new Date(calYear, calMonth, 1).getDay();
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const calCells: (string | null)[] = [
    ...Array.from({ length: firstDay }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => toYYYYMMDD(calYear, calMonth, i + 1)),
  ];

  const itemsByDate = useMemo(() => {
    const map: Record<string, any[]> = {};
    filteredMeetings.forEach((m) => {
      if (m.meetingDate) {
        if (!map[m.meetingDate]) map[m.meetingDate] = [];
        map[m.meetingDate].push({ type: 'meeting', meeting: m });
      }
      (m.taskItems || []).forEach((t: any) => {
        const dt = t.nextDate || t.followUpDate;
        if (dt) {
          if (!map[dt]) map[dt] = [];
          map[dt].push({ type: 'task', meeting: m, task: t });
        }
      });
    });
    return map;
  }, [filteredMeetings]);

  if (authChecking) {
    return <div style={{ minHeight: '100vh', background: '#0f172a', color: '#94a3b8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>Loading Regional Workspace...</div>;
  }

  if (!user) {
    return (
      <div style={{ minHeight: '100vh', background: '#0f172a', color: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', fontFamily: 'system-ui, sans-serif' }}>
        <div style={{ ...cardStyle, width: '100%', maxWidth: '380px', padding: '24px' }}>
          <div style={{ textAlign: 'center', marginBottom: '18px' }}>
            <div style={{ display: 'inline-flex', padding: '10px', borderRadius: '10px', background: 'rgba(16,185,129,0.15)', color: '#34d399', marginBottom: '8px' }}>
              <Users size={22} />
            </div>
            <h1 style={{ margin: 0, fontSize: '18px' }}>Emyris Regional Workspace</h1>
            <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#94a3b8' }}>
              Senior / Regional Manager Portal • Assignments auto-marked to Admin
            </p>
          </div>
          {loginError && <div style={{ background: 'rgba(127,29,29,0.5)', border: '1px solid #b91c1c', color: '#fecaca', padding: '8px 10px', borderRadius: '8px', fontSize: '12px', marginBottom: '12px' }}>{loginError}</div>}
          <form onSubmit={handleLogin} style={{ display: 'grid', gap: '12px' }}>
            <div>
              <label style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 700 }}>WORK EMAIL *</label>
              <input type="email" required value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} placeholder="manager@emyrisbio.com" style={{ ...inputStyle, marginTop: '4px' }} />
            </div>
            <div>
              <label style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 700 }}>PASSWORD / PIN *</label>
              <input type="password" required value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} placeholder="••••••••" style={{ ...inputStyle, marginTop: '4px' }} />
            </div>
            <button type="submit" disabled={loggingIn} style={{ background: '#059669', color: '#fff', border: 'none', borderRadius: '8px', padding: '10px', fontWeight: 700, fontSize: '13px', cursor: 'pointer' }}>
              {loggingIn ? 'Signing in...' : 'Sign In to Regional Workspace'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const dayEntries = itemsByDate[selectedDate] || [];

  return (
    <div style={{ minHeight: '100vh', background: '#0f172a', color: '#e2e8f0', padding: '14px', fontFamily: 'system-ui, sans-serif' }}>
      <div style={{ maxWidth: '1240px', margin: '0 auto', display: 'grid', gap: '14px' }}>
        {/* Top Bar */}
        <div style={{ ...cardStyle, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <h1 style={{ margin: 0, fontSize: '18px', color: '#fff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Video size={18} color="#fbbf24" /> Regional Workspace
              </h1>
              <span style={{ fontSize: '10px', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', background: 'rgba(16,185,129,0.16)', color: '#6ee7b7', border: '1px solid rgba(16,185,129,0.4)' }}>
                {user.region || 'Regional'}
              </span>
              <span style={{ fontSize: '10px', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', background: 'rgba(245,158,11,0.15)', color: '#fcd34d', border: '1px solid rgba(245,158,11,0.4)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <ShieldCheck size={11} /> Auto-Marked to Admin
              </span>
            </div>
            <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#94a3b8' }}>
              Signed in as <strong style={{ color: '#fff' }}>{user.name}</strong> • Conduct regional meetings &amp; assign tasks
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <button onClick={() => setActiveView('calendar')} style={{ padding: '7px 11px', borderRadius: '8px', fontSize: '12px', fontWeight: 700, cursor: 'pointer', border: activeView === 'calendar' ? '1px solid #fbbf24' : '1px solid #334155', background: activeView === 'calendar' ? 'rgba(245,158,11,0.15)' : '#0f172a', color: activeView === 'calendar' ? '#fcd34d' : '#cbd5e1', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <Calendar size={13} /> Calendar Flow
            </button>
            <button onClick={() => setActiveView('sheet')} style={{ padding: '7px 11px', borderRadius: '8px', fontSize: '12px', fontWeight: 700, cursor: 'pointer', border: activeView === 'sheet' ? '1px solid #fbbf24' : '1px solid #334155', background: activeView === 'sheet' ? 'rgba(245,158,11,0.15)' : '#0f172a', color: activeView === 'sheet' ? '#fcd34d' : '#cbd5e1', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <Table2 size={13} /> Task Flow Sheet
            </button>
            <button onClick={() => setActiveView('meetings')} style={{ padding: '7px 11px', borderRadius: '8px', fontSize: '12px', fontWeight: 700, cursor: 'pointer', border: activeView === 'meetings' ? '1px solid #fbbf24' : '1px solid #334155', background: activeView === 'meetings' ? 'rgba(245,158,11,0.15)' : '#0f172a', color: activeView === 'meetings' ? '#fcd34d' : '#cbd5e1', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <LayoutList size={13} /> Meeting Cards ({meetings.length})
            </button>
            <button onClick={() => { setCreateError(''); setShowCreateModal(true); }} style={{ padding: '7px 12px', borderRadius: '8px', fontSize: '12px', fontWeight: 700, cursor: 'pointer', border: 'none', background: '#059669', color: '#fff', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <Plus size={14} /> Schedule / Assign
            </button>
            <button onClick={handleLogout} style={{ padding: '7px 10px', borderRadius: '8px', fontSize: '12px', cursor: 'pointer', border: '1px solid #7f1d1d', background: 'rgba(127,29,29,0.35)', color: '#fecaca', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <LogOut size={13} /> Sign Out
            </button>
          </div>
        </div>

        {/* Summary Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' }}>
          {[
            { label: 'TOTAL REGIONAL', val: stats.total, color: '#fff' },
            { label: 'SCHEDULED', val: stats.scheduled, color: '#7dd3fc' },
            { label: 'CONTINUING', val: stats.followUp, color: '#fcd34d' },
            { label: 'CLOSED', val: stats.closed, color: '#6ee7b7' },
          ].map((s) => (
            <div key={s.label} style={{ ...cardStyle, padding: '12px 14px' }}>
              <div style={{ fontSize: '10px', fontWeight: 700, color: '#94a3b8' }}>{s.label}</div>
              <div style={{ fontSize: '20px', fontWeight: 800, color: s.color, marginTop: '2px' }}>{s.val}</div>
            </div>
          ))}
        </div>

        {/* Filter Bar */}
        <div style={{ ...cardStyle, padding: '10px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {[
              { k: 'all', l: 'All' },
              { k: 'scheduled', l: 'Scheduled' },
              { k: 'follow_up', l: 'Continuing' },
              { k: 'closed', l: 'Closed' },
            ].map((f) => (
              <button key={f.k} onClick={() => setStatusFilter(f.k as any)} style={{ padding: '5px 10px', borderRadius: '6px', border: 'none', fontSize: '11px', fontWeight: 700, cursor: 'pointer', background: statusFilter === f.k ? '#059669' : '#0f172a', color: statusFilter === f.k ? '#fff' : '#94a3b8' }}>
                {f.l}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
            <div style={{ position: 'relative' }}>
              <Search size={13} style={{ position: 'absolute', left: '8px', top: '9px', color: '#94a3b8' }} />
              <input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search regional task..." style={{ ...inputStyle, paddingLeft: '26px', width: '200px' }} />
            </div>
            <button onClick={loadData} style={{ background: '#0f172a', border: '1px solid #334155', color: '#cbd5e1', padding: '7px', borderRadius: '8px', cursor: 'pointer' }}><RefreshCw size={13} /></button>
          </div>
        </div>

        {/* Views */}
        {loading ? (
          <div style={{ ...cardStyle, textAlign: 'center', padding: '32px', color: '#94a3b8' }}>Loading regional workspace...</div>
        ) : activeView === 'calendar' ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '14px' }}>
            <div style={cardStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <strong style={{ fontSize: '14px', color: '#fff' }}>{MONTH_NAMES[calMonth]} {calYear}</strong>
                <div style={{ display: 'flex', gap: '4px' }}>
                  <button onClick={() => { if (calMonth === 0) { setCalMonth(11); setCalYear((y) => y - 1); } else setCalMonth((m) => m - 1); }} style={{ background: '#0f172a', border: '1px solid #334155', color: '#fff', borderRadius: '6px', padding: '4px 6px', cursor: 'pointer' }}><ChevronLeft size={13} /></button>
                  <button onClick={() => { setCalYear(now.getFullYear()); setCalMonth(now.getMonth()); setSelectedDate(todayStr); }} style={{ background: '#0f172a', border: '1px solid #334155', color: '#fcd34d', borderRadius: '6px', padding: '4px 8px', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>Today</button>
                  <button onClick={() => { if (calMonth === 11) { setCalMonth(0); setCalYear((y) => y + 1); } else setCalMonth((m) => m + 1); }} style={{ background: '#0f172a', border: '1px solid #334155', color: '#fff', borderRadius: '6px', padding: '4px 6px', cursor: 'pointer' }}><ChevronRight size={13} /></button>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '4px', textAlign: 'center', fontSize: '10px', color: '#94a3b8', fontWeight: 700, marginBottom: '4px' }}>
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <div key={d}>{d}</div>)}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '4px' }}>
                {calCells.map((dt, i) => {
                  if (!dt) return <div key={`e-${i}`} style={{ height: '56px', background: 'rgba(15,23,42,0.4)', borderRadius: '6px' }} />;
                  const count = (itemsByDate[dt] || []).length;
                  return (
                    <button key={dt} onClick={() => setSelectedDate(dt)} style={{ height: '56px', padding: '5px', borderRadius: '6px', textAlign: 'left', cursor: 'pointer', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: dt === selectedDate ? '#334155' : '#0f172a', border: dt === selectedDate ? '1px solid #fbbf24' : '1px solid #1e293b', color: '#fff' }}>
                      <span style={{ fontSize: '11px', fontWeight: 700, color: dt === todayStr ? '#34d399' : '#cbd5e1' }}>{parseInt(dt.split('-')[2], 10)}</span>
                      {count > 0 && <span style={{ fontSize: '9px', background: 'rgba(16,185,129,0.2)', color: '#6ee7b7', padding: '1px 4px', borderRadius: '4px' }}>{count} item</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            <div style={cardStyle}>
              <div style={{ fontSize: '10px', fontWeight: 700, color: '#fbbf24' }}>DAY FLOW SCREEN</div>
              <h3 style={{ margin: '2px 0 4px', fontSize: '14px', color: '#fff' }}>{selectedDate}</h3>
              <p style={{ margin: '0 0 10px', fontSize: '11px', color: '#94a3b8' }}>{dayEntries.length} regional item(s)</p>
              <div style={{ display: 'grid', gap: '8px', maxHeight: '320px', overflowY: 'auto' }}>
                {dayEntries.length === 0 ? (
                  <p style={{ color: '#64748b', fontSize: '12px', textAlign: 'center', padding: '20px 0' }}>No meetings or tasks on this date.</p>
                ) : dayEntries.map((e, idx) => (
                  <div key={idx} style={{ background: '#0f172a', border: '1px solid #334155', borderRadius: '8px', padding: '10px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: 700, color: '#fff' }}>
                      <span>{e.task ? e.task.title : e.meeting.title}</span>
                      <span style={{ color: '#fcd34d' }}>{e.meeting.meetingTime}</span>
                    </div>
                    <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '3px' }}>Assigned: {e.meeting.assignedTo}</div>
                    <div style={{ display: 'flex', gap: '6px', marginTop: '6px' }}>
                      {e.task && e.task.status !== 'closed' && (
                        <button onClick={() => { setTaskTarget({ meeting: e.meeting, task: e.task }); setTaskForm({ status: e.task.status || 'continuing', nextDate: e.task.nextDate || '', discussion: e.task.discussion || '' }); }} style={{ background: 'rgba(245,158,11,0.2)', color: '#fcd34d', border: '1px solid #d97706', borderRadius: '5px', padding: '3px 8px', fontSize: '10px', fontWeight: 700, cursor: 'pointer' }}>Update Task</button>
                      )}
                      {e.meeting.meetLink && (
                        <a href={e.meeting.meetLink} target="_blank" rel="noreferrer" style={{ background: '#059669', color: '#fff', borderRadius: '5px', padding: '3px 8px', fontSize: '10px', fontWeight: 700, textDecoration: 'none' }}>Join Meet</a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : activeView === 'sheet' ? (
          <div style={{ ...cardStyle, padding: 0, overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '12px' }}>
              <thead>
                <tr style={{ background: '#0f172a', color: '#94a3b8', fontSize: '10px', textTransform: 'uppercase' }}>
                  <th style={{ padding: '10px' }}>#</th>
                  <th style={{ padding: '10px' }}>Meeting / Assignee</th>
                  <th style={{ padding: '10px' }}>Task</th>
                  <th style={{ padding: '10px' }}>Due Date</th>
                  <th style={{ padding: '10px' }}>Status</th>
                  <th style={{ padding: '10px' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredMeetings.flatMap((m) => (m.taskItems || []).map((t: any, i: number) => {
                  const st = getBadgeStyle(t.status);
                  return (
                    <tr key={t.id} style={{ borderTop: '1px solid #334155' }}>
                      <td style={{ padding: '10px', color: '#94a3b8' }}>{i + 1}</td>
                      <td style={{ padding: '10px' }}>
                        <div style={{ fontWeight: 700, color: '#fff' }}>{m.title}</div>
                        <div style={{ fontSize: '11px', color: '#94a3b8' }}>{m.assignedTo}</div>
                      </td>
                      <td style={{ padding: '10px' }}>{t.title}</td>
                      <td style={{ padding: '10px', color: '#fcd34d' }}>
                        {(() => {
                          const entries = Array.isArray(t.history) && t.history.length > 0
                            ? t.history
                            : (t.nextDate || t.discussion ? [{ id: 'latest', date: t.nextDate || t.followUpDate, discussion: t.discussion }] : [{ id: 'due', date: t.followUpDate, discussion: '' }]);
                          return (
                            <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', maxWidth: '300px', paddingBottom: '2px' }}>
                              {entries.map((h: any, hIdx: number) => (
                                <div key={h.id || hIdx} style={{ flexShrink: 0, minWidth: '120px', maxWidth: '180px', background: '#0f172a', border: '1px solid #334155', borderRadius: '6px', padding: '4px 7px' }}>
                                  <div style={{ fontSize: '10px', fontWeight: 700, color: '#fcd34d' }}>{h.date}</div>
                                  {h.discussion && <div style={{ fontSize: '11px', color: '#e2e8f0', marginTop: '2px' }}>{h.discussion}</div>}
                                </div>
                              ))}
                            </div>
                          );
                        })()}
                      </td>
                      <td style={{ padding: '10px' }}><span style={{ padding: '2px 8px', borderRadius: '999px', fontSize: '10px', fontWeight: 700, background: st.bg, color: st.color, border: st.border }}>{st.label}</span></td>
                      <td style={{ padding: '10px' }}>
                        {t.status !== 'closed' ? (
                          <button onClick={() => { setTaskTarget({ meeting: m, task: t }); setTaskForm({ status: t.status || 'continuing', nextDate: t.nextDate || '', discussion: t.discussion || '' }); }} style={{ background: 'rgba(245,158,11,0.2)', color: '#fcd34d', border: '1px solid #d97706', borderRadius: '6px', padding: '4px 10px', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>Update</button>
                        ) : (
                          <span style={{ color: '#6ee7b7', fontSize: '11px', fontWeight: 700 }}>Closed</span>
                        )}
                      </td>
                    </tr>
                  );
                }))}
              </tbody>
            </table>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '12px' }}>
            {filteredMeetings.map((m) => (
              <div key={m.id} style={cardStyle}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px', borderBottom: '1px solid #334155', paddingBottom: '10px', marginBottom: '10px' }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '15px', color: '#fff' }}>{m.title}</h3>
                    <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '4px', display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                      <span>Assigned To: <strong style={{ color: '#e2e8f0' }}>{m.assignedTo}</strong></span>
                      <span style={{ color: '#fcd34d' }}><Calendar size={11} style={{ verticalAlign: 'middle' }} /> {m.meetingDate}</span>
                      <span style={{ color: '#fcd34d' }}><Clock size={11} style={{ verticalAlign: 'middle' }} /> {m.meetingTime}</span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    {m.meetLink && <a href={m.meetLink} target="_blank" rel="noreferrer" style={{ background: '#059669', color: '#fff', padding: '5px 10px', borderRadius: '6px', fontSize: '11px', fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px' }}><ExternalLink size={12} /> Join Meet</a>}
                    <button onClick={() => { setNotesTarget(m); setNotesRaw(''); setNotesSummary(''); setNotesActionItems([]); setNotesError(''); }} style={{ background: 'rgba(16,185,129,0.16)', color: '#6ee7b7', border: '1px solid rgba(16,185,129,0.45)', padding: '5px 10px', borderRadius: '6px', fontSize: '11px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}><FileText size={12} /> Notes &amp; Actions</button>
                  </div>
                </div>
                <div style={{ display: 'grid', gap: '6px' }}>
                  {(m.taskItems || []).map((t: any, i: number) => {
                    const st = getBadgeStyle(t.status);
                    return (
                      <div key={t.id} style={{ background: '#0f172a', border: '1px solid #334155', borderRadius: '8px', padding: '8px 10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px', fontSize: '12px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ color: '#64748b' }}>{i + 1}.</span>
                          <span style={{ color: '#fff', fontWeight: 600 }}>{t.title}</span>
                          <span style={{ padding: '2px 7px', borderRadius: '999px', fontSize: '10px', fontWeight: 700, background: st.bg, color: st.color, border: st.border }}>{st.label}</span>
                        </div>
                        {t.status !== 'closed' ? (
                          <button onClick={() => { setTaskTarget({ meeting: m, task: t }); setTaskForm({ status: t.status || 'continuing', nextDate: t.nextDate || '', discussion: t.discussion || '' }); }} style={{ background: 'none', border: 'none', color: '#fcd34d', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>Update</button>
                        ) : (
                          <span style={{ color: '#6ee7b7', fontSize: '11px', fontWeight: 700 }}>Closed</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* CREATE REGIONAL MEETING MODAL */}
      {showCreateModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,0.72)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '16px', overflowY: 'auto' }}>
          <div style={{ ...cardStyle, width: '100%', maxWidth: '640px', margin: 'auto', padding: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #334155', paddingBottom: '10px', marginBottom: '14px' }}>
              <h3 style={{ margin: 0, fontSize: '16px', color: '#fff' }}>Schedule Regional Meeting &amp; Assign Tasks</h3>
              <button onClick={() => setShowCreateModal(false)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}><X size={18} /></button>
            </div>
            <form onSubmit={handleCreateSubmit} noValidate style={{ display: 'grid', gap: '10px' }}>
              <div>
                <label style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 700 }}>MEETING / ASSIGNMENT TITLE *</label>
                <input value={newForm.title} onChange={(e) => setNewForm({ ...newForm, title: e.target.value })} placeholder="e.g. Regional Review & Collection Follow-up" style={{ ...inputStyle, marginTop: '4px' }} />
              </div>

              {reportees.length > 0 && (
                <div>
                  <label style={{ fontSize: '11px', color: '#fbbf24', fontWeight: 700 }}>SELECT REGIONAL TEAM MEMBERS ({reportees.length})</label>
                  <div style={{ maxHeight: '110px', overflowY: 'auto', background: '#0f172a', border: '1px solid #334155', borderRadius: '8px', padding: '6px', marginTop: '4px', display: 'grid', gap: '4px' }}>
                    {reportees.map((r) => (
                      <label key={r.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', cursor: 'pointer' }}>
                        <input type="checkbox" checked={selectedIds.includes(r.id)} onChange={() => toggleReportee(r)} />
                        <span style={{ color: '#fff' }}>{r.name}</span>
                        <span style={{ color: '#64748b', fontSize: '11px' }}>{r.email}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <div>
                  <label style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 700 }}>ASSIGNED TO *</label>
                  <input value={newForm.assignedTo} onChange={(e) => setNewForm({ ...newForm, assignedTo: e.target.value })} style={{ ...inputStyle, marginTop: '4px' }} />
                </div>
                <div>
                  <label style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 700 }}>ASSIGNEE EMAIL(S)</label>
                  <input value={newForm.assignedToEmail} onChange={(e) => setNewForm({ ...newForm, assignedToEmail: e.target.value })} style={{ ...inputStyle, marginTop: '4px' }} />
                </div>
                <div>
                  <label style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 700 }}>DATE *</label>
                  <input type="date" value={newForm.meetingDate} onChange={(e) => setNewForm({ ...newForm, meetingDate: e.target.value })} style={{ ...inputStyle, marginTop: '4px' }} />
                </div>
                <div>
                  <label style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 700 }}>TIME *</label>
                  <input type="time" value={newForm.meetingTime} onChange={(e) => setNewForm({ ...newForm, meetingTime: e.target.value })} style={{ ...inputStyle, marginTop: '4px' }} />
                </div>
              </div>

              <div style={{ background: '#0f172a', border: '1px solid #334155', borderRadius: '8px', padding: '10px', display: 'grid', gap: '6px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label style={{ fontSize: '11px', color: '#fbbf24', fontWeight: 700 }}>TASKS ASSIGNED (AUTO-MARKED TO ADMIN)</label>
                  <button type="button" onClick={() => setNewForm({ ...newForm, taskItems: [...newForm.taskItems, { title: '', followUpDate: newForm.meetingDate, frequency: '' }] })} style={{ background: 'none', border: 'none', color: '#34d399', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>+ Add Task Row</button>
                </div>
                {newForm.taskItems.map((item, idx) => (
                  <div key={idx} style={{ display: 'grid', gridTemplateColumns: '20px 1fr 120px 80px', gap: '6px', alignItems: 'center' }}>
                    <span style={{ fontSize: '11px', color: '#94a3b8' }}>{idx + 1}.</span>
                    <input value={item.title} onChange={(e) => { const u = [...newForm.taskItems]; u[idx].title = e.target.value; setNewForm({ ...newForm, taskItems: u }); }} placeholder="Task description..." style={inputStyle} />
                    <input type="date" value={item.followUpDate} onChange={(e) => { const u = [...newForm.taskItems]; u[idx].followUpDate = e.target.value; setNewForm({ ...newForm, taskItems: u }); }} style={inputStyle} />
                    <input value={item.frequency} onChange={(e) => { const u = [...newForm.taskItems]; u[idx].frequency = e.target.value; setNewForm({ ...newForm, taskItems: u }); }} placeholder="Weekly" style={inputStyle} />
                  </div>
                ))}
              </div>

              <div>
                <label style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 700 }}>GOOGLE MEET LINK</label>
                <input value={newForm.meetLink} onChange={(e) => setNewForm({ ...newForm, meetLink: e.target.value })} style={{ ...inputStyle, marginTop: '4px', color: '#6ee7b7', fontFamily: 'monospace' }} />
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: '#cbd5e1', cursor: 'pointer' }}>
                <input type="checkbox" checked={newForm.sendInvite} onChange={(e) => setNewForm({ ...newForm, sendInvite: e.target.checked })} />
                Send email invite to team &amp; Admin immediately
              </label>

              {createError && <div style={{ background: 'rgba(127,29,29,0.5)', border: '1px solid #b91c1c', color: '#fecaca', padding: '8px', borderRadius: '8px', fontSize: '12px' }}>{createError}</div>}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', borderTop: '1px solid #334155', paddingTop: '10px' }}>
                <button type="button" onClick={() => setShowCreateModal(false)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: '12px' }}>Cancel</button>
                <button type="submit" disabled={savingNew} style={{ background: '#059669', color: '#fff', border: 'none', borderRadius: '8px', padding: '8px 16px', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}>{savingNew ? 'Saving...' : 'Save Regional Meeting & Tasks'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TASK UPDATE MODAL */}
      {taskTarget && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,0.72)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div style={{ ...cardStyle, width: '100%', maxWidth: '460px', padding: '18px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #334155', paddingBottom: '8px', marginBottom: '12px' }}>
              <strong style={{ color: '#fff', fontSize: '14px' }}>Update Task — {taskTarget.task.title}</strong>
              <button onClick={() => setTaskTarget(null)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}><X size={16} /></button>
            </div>
            <form onSubmit={handleTaskUpdate} style={{ display: 'grid', gap: '10px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                {[{ k: 'continuing', l: 'Continuing' }, { k: 'postponed', l: 'Postponed' }, { k: 'closed', l: 'Closed' }].map((o) => (
                  <button key={o.k} type="button" onClick={() => setTaskForm({ ...taskForm, status: o.k })} style={{ padding: '7px', borderRadius: '6px', fontSize: '11px', fontWeight: 700, cursor: 'pointer', border: taskForm.status === o.k ? '1px solid #10b981' : '1px solid #334155', background: taskForm.status === o.k ? 'rgba(16,185,129,0.2)' : '#0f172a', color: '#fff' }}>{o.l}</button>
                ))}
              </div>
              <input type="date" value={taskForm.nextDate} onChange={(e) => setTaskForm({ ...taskForm, nextDate: e.target.value })} style={inputStyle} />
              <textarea rows={3} value={taskForm.discussion} onChange={(e) => setTaskForm({ ...taskForm, discussion: e.target.value })} placeholder="Update note..." style={inputStyle} />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button type="button" onClick={() => setTaskTarget(null)} style={{ background: 'none', border: 'none', color: '#94a3b8', fontSize: '12px', cursor: 'pointer' }}>Cancel</button>
                <button type="submit" disabled={savingTask} style={{ background: '#059669', color: '#fff', border: 'none', borderRadius: '8px', padding: '8px 14px', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}>{savingTask ? 'Saving...' : 'Save Update'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* NOTES & ACTION ITEMS MODAL */}
      {notesTarget && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,0.72)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '16px', overflowY: 'auto' }}>
          <div style={{ ...cardStyle, width: '100%', maxWidth: '580px', margin: 'auto', padding: '18px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #334155', paddingBottom: '8px', marginBottom: '10px' }}>
              <strong style={{ color: '#fff', fontSize: '14px' }}>Notes &amp; Action Extractor — {notesTarget.title}</strong>
              <button onClick={() => setNotesTarget(null)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}><X size={16} /></button>
            </div>
            <form onSubmit={handleSaveNotes} style={{ display: 'grid', gap: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                <button type="button" onClick={toggleVoice} style={{ background: isListening ? '#dc2626' : '#0f172a', color: '#6ee7b7', border: '1px solid #334155', borderRadius: '6px', padding: '5px 10px', fontSize: '11px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  {isListening ? <><MicOff size={12} /> Stop Mic</> : <><Mic size={12} /> Start Live Mic</>}
                </button>
                <button type="button" onClick={handleExtractNotes} disabled={extractingNotes} style={{ background: '#f59e0b', color: '#0f172a', border: 'none', borderRadius: '6px', padding: '5px 10px', fontSize: '11px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <Sparkles size={12} /> {extractingNotes ? 'Extracting...' : 'Extract Summary & Tasks'}
                </button>
              </div>
              <textarea rows={4} value={notesRaw} onChange={(e) => setNotesRaw(e.target.value)} placeholder="Dictate or paste regional meeting notes..." style={inputStyle} />
              {(notesSummary || notesActionItems.length > 0) && (
                <div style={{ background: '#0f172a', border: '1px solid #334155', borderRadius: '8px', padding: '10px', display: 'grid', gap: '8px' }}>
                  <textarea rows={2} value={notesSummary} onChange={(e) => setNotesSummary(e.target.value)} style={inputStyle} />
                  {notesActionItems.map((it, idx) => (
                    <div key={idx} style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                      <input type="checkbox" checked={it.selected !== false} onChange={(e) => { const u = [...notesActionItems]; u[idx].selected = e.target.checked; setNotesActionItems(u); }} />
                      <input value={it.title} onChange={(e) => { const u = [...notesActionItems]; u[idx].title = e.target.value; setNotesActionItems(u); }} style={inputStyle} />
                    </div>
                  ))}
                </div>
              )}
              {notesError && <div style={{ color: '#fecaca', fontSize: '12px' }}>{notesError}</div>}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button type="button" onClick={() => setNotesTarget(null)} style={{ background: 'none', border: 'none', color: '#94a3b8', fontSize: '12px', cursor: 'pointer' }}>Cancel</button>
                <button type="submit" disabled={savingNotes} style={{ background: '#059669', color: '#fff', border: 'none', borderRadius: '8px', padding: '8px 14px', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}>{savingNotes ? 'Saving...' : 'Save Notes & Add Tasks'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
