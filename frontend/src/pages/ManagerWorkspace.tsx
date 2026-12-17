import React, { useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import {
  Video, Calendar, Clock, Users, Plus, ExternalLink,
  RefreshCw, Search, X, Trash2,
  Table2, LayoutList, Mic, MicOff, Sparkles, FileText,
  ChevronLeft, ChevronRight, LogOut, ShieldCheck, History, Maximize2, Minimize2
} from 'lucide-react';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

function toYYYYMMDD(y: number, m: number, d: number) {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function formatDDMMYYYY(dateStr?: string) {
  if (!dateStr) return '-';
  const clean = String(dateStr).split('T')[0];
  const parts = clean.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}-${parts[1]}-${parts[0]}`;
}

function getDisplayName(u: any) {
  if (!u) return '';
  const full = [u.firstName, u.middleName, u.lastName].filter(Boolean).join(' ').trim();
  return (
    String(u.name || u.fullName || full || u.employeeName || '').trim() ||
    (u.email ? String(u.email).split('@')[0] : String(u.id || ''))
  );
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

function buildGoogleCalendarUrl(m: any) {
  const dt = String(m.meetingDate || '').replace(/-/g, '');
  const [hh, mm] = String(m.meetingTime || '10:00').split(':').map((n) => parseInt(n, 10) || 0);
  if (!dt) return 'https://calendar.google.com/calendar/render?action=TEMPLATE';
  const startStr = `${dt}T${String(hh).padStart(2, '0')}${String(mm).padStart(2, '0')}00`;
  const endHour = (hh + 1) % 24;
  const endStr = `${dt}T${String(endHour).padStart(2, '0')}${String(mm).padStart(2, '0')}00`;
  const freqs = (m.taskItems || []).map((t: any) => String(t.frequency || '').toLowerCase());
  const rrule = freqs.some((f: string) => f.includes('daily'))
    ? 'RRULE:FREQ=DAILY'
    : freqs.some((f: string) => f.includes('bi-weekly'))
    ? 'RRULE:FREQ=WEEKLY;INTERVAL=2'
    : freqs.some((f: string) => f.includes('weekly'))
    ? 'RRULE:FREQ=WEEKLY'
    : freqs.some((f: string) => f.includes('monthly'))
    ? 'RRULE:FREQ=MONTHLY'
    : '';

  const details = [
    m.meetLink ? `Google Meet: ${m.meetLink}` : '',
    ...(m.taskItems || []).map((t: any, i: number) => `${i + 1}. ${t.title}${t.frequency ? ` (${t.frequency})` : ''}`),
  ].filter(Boolean).join('\n');

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `Emyris Regional: ${m.title || 'Workspace Meeting'}`,
    dates: `${startStr}/${endStr}`,
    details,
  });
  if (rrule) params.set('recur', rrule);
  const emails = [m.assignedToEmail, m.meetingWithEmail].filter(Boolean).join(',');
  if (emails) params.set('add', emails);
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function buildWhatsAppShareUrl(m: any) {
  const lines = [
    `*Emyris Biolifesciences — Regional Workspace*`,
    `*Meeting / Assignment:* ${m.title || ''}`,
    `*Date & Time:* ${formatDDMMYYYY(m.meetingDate)} at ${m.meetingTime || ''}`,
    m.assignedTo ? `*Assigned By:* ${m.assignedTo}` : '',
    m.meetingWith ? `*Participants:* ${m.meetingWith}` : '',
    m.meetLink ? `*Google Meet Link:* ${m.meetLink}` : '',
    ...(m.taskItems || []).map((t: any, i: number) => `${i + 1}. ${t.title}${t.frequency ? ` (${t.frequency})` : ''}`),
    `Track & update at: https://emyrishr.in`,
  ].filter(Boolean);
  return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
}

function stripMarkdown(text: string) {
  return String(text || '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/#+\s*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatReadableLines(text: string) {
  return String(text || '')
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function getTaskHistoryEntries(meeting: any, task: any) {
  const nowD = new Date();
  const todayYMD = `${nowD.getFullYear()}-${String(nowD.getMonth() + 1).padStart(2, '0')}-${String(nowD.getDate()).padStart(2, '0')}`;
  const byDiscussion = new Map<string, any>();

  const considerItem = (item: any, fromLog = false) => {
    const disc = String(item.discussion || '').trim();
    const dt = String(item.date || '').trim();
    if (!disc && !dt) return;
    // Never display a future follow-up date entry as already-discussed
    if (dt && dt > todayYMD && !fromLog) {
      const fallbackDt = item.timestamp ? String(item.timestamp).split('T')[0] : (meeting?.meetingDate || todayYMD);
      item = { ...item, date: fallbackDt <= todayYMD ? fallbackDt : todayYMD };
    }
    const normDisc = disc.toLowerCase();
    const key = normDisc || `date:${item.date}`;
    const existing = byDiscussion.get(key);
    if (!existing) {
      byDiscussion.set(key, item);
    } else if (fromLog && existing.date && item.date && item.date < existing.date) {
      byDiscussion.set(key, item);
    }
  };

  if (Array.isArray(task.history)) {
    task.history.forEach((h: any) => considerItem(h, false));
  }

  const prefix = `[${String(task.title || '').trim()}]`;
  if (Array.isArray(meeting?.updatesLog)) {
    [...meeting.updatesLog].reverse().forEach((log: any) => {
      const text = String(log.discussion || '');
      if (prefix.length > 2 && text.includes(prefix)) {
        const cleaned = text.replace(prefix, '').replace(/^\s*\([^)]+\)\s*/, '').trim();
        considerItem({
          id: log.id,
          date: log.meetingDate || (log.timestamp ? String(log.timestamp).split('T')[0] : task.followUpDate),
          status: log.actionType === 'closed' ? 'closed' : 'continuing',
          discussion: cleaned,
          author: log.author || 'Manager',
          timestamp: log.timestamp,
        }, true);
      }
    });
  }

  const list = Array.from(byDiscussion.values());
  if (list.length === 0 && (task.followUpDate || task.discussion)) {
    considerItem({ id: 'latest', date: task.followUpDate || meeting?.meetingDate || todayYMD, status: task.status, discussion: task.discussion || '', author: '' });
    return Array.from(byDiscussion.values());
  }
  return list;
}

const cardStyle: React.CSSProperties = {
  background: '#1e293b',
  border: '1px solid #334155',
  borderRadius: '12px',
  padding: '14px',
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
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [meetings, setMeetings] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'scheduled' | 'follow_up' | 'closed'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [defaultMeetLink, setDefaultMeetLink] = useState('https://meet.google.com/gzo-dhjh-okf');
  const [savingMeetLink, setSavingMeetLink] = useState(false);
  const [savedMeetNotice, setSavedMeetNotice] = useState(false);

  // Create Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [savingNew, setSavingNew] = useState(false);
  const [createError, setCreateError] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [empDropdownOpen, setEmpDropdownOpen] = useState(false);
  const [empSearch, setEmpSearch] = useState('');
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
    taskItems: [{ title: '', followUpDate: '', frequency: '' }],
  });

  // Update Task Modal & History Modal
  const [taskTarget, setTaskTarget] = useState<{ meeting: any; task: any } | null>(null);
  const [historyTarget, setHistoryTarget] = useState<{ meeting: any; task: any } | null>(null);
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
        setEmployees(res.data.reportees || []);
        const u = res.data.user;
        setUser(u);
        const link = res.data.defaultMeetLink || 'https://meet.google.com/gzo-dhjh-okf';
        setDefaultMeetLink(link);
        setNewForm((p) => ({
          ...p,
          meetLink: link,
          assignedTo: u?.name || 'Regional Manager',
          assignedToEmail: u?.email || '',
        }));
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

  const stats = useMemo(() => {
    const allTasks = meetings.flatMap((m) =>
      Array.isArray(m.taskItems) && m.taskItems.length > 0
        ? m.taskItems
        : [{ status: m.status === 'closed' ? 'closed' : m.status === 'follow_up' ? 'continuing' : 'scheduled' }]
    );
    return {
      total: allTasks.length,
      scheduled: allTasks.filter((t) => !t.status || t.status === 'scheduled').length,
      followUp: allTasks.filter((t) => t.status === 'continuing' || t.status === 'postponed').length,
      closed: allTasks.filter((t) => t.status === 'closed').length,
    };
  }, [meetings]);

  const filteredMeetings = useMemo(() => {
    return meetings
      .filter((m) => {
        if (statusFilter !== 'all' && m.status !== statusFilter) return false;
        const q = searchQuery.trim().toLowerCase();
        if (!q) return true;
        return (
          String(m.title || '').toLowerCase().includes(q) ||
          String(m.assignedTo || '').toLowerCase().includes(q) ||
          String(m.meetingWith || '').toLowerCase().includes(q) ||
          (m.taskItems || []).some((t: any) => String(t.title || '').toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        const dA = String(a.meetingDate || '');
        const dB = String(b.meetingDate || '');
        if (dB !== dA) return dB.localeCompare(dA);
        return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      });
  }, [meetings, statusFilter, searchQuery]);

  const filteredEmployees = useMemo(() => {
    const q = empSearch.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter((e) =>
      getDisplayName(e).toLowerCase().includes(q) ||
      String(e.email || '').toLowerCase().includes(q)
    );
  }, [employees, empSearch]);

  const applyParticipantIds = (nextIds: string[]) => {
    setSelectedIds(nextIds);
    const chosen = employees.filter((x) => nextIds.includes(x.id));
    setNewForm((p) => ({
      ...p,
      meetingWith: chosen.map(getDisplayName).filter(Boolean).join(', '),
      meetingWithEmail: chosen.map((x) => x.email).filter((em) => em && String(em).includes('@')).join(', '),
    }));
  };

  const toggleEmployee = (emp: any) => {
    const next = selectedIds.includes(emp.id)
      ? selectedIds.filter((x) => x !== emp.id)
      : [...selectedIds, emp.id];
    applyParticipantIds(next);
  };

  const toggleSelectAllEmployees = () => {
    const allFiltered = filteredEmployees.map((e) => e.id);
    const allSelected = allFiltered.length > 0 && allFiltered.every((id) => selectedIds.includes(id));
    if (allSelected) {
      applyParticipantIds(selectedIds.filter((id) => !allFiltered.includes(id)));
    } else {
      applyParticipantIds(Array.from(new Set([...selectedIds, ...allFiltered])));
    }
  };

  const handleSaveRegionMeetLink = async () => {
    try {
      setSavingMeetLink(true);
      const res = await axios.put('/api/workspace/settings', {
        defaultMeetLink: newForm.meetLink.trim(),
        region: user?.region || '',
      }, { headers: authHeaders() });
      if (res.data?.defaultMeetLink) {
        setDefaultMeetLink(res.data.defaultMeetLink);
        setSavedMeetNotice(true);
        setTimeout(() => setSavedMeetNotice(false), 2500);
      }
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to save regional Meet link');
    } finally {
      setSavingMeetLink(false);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');
    const effectiveTitle = newForm.title.trim() || newForm.taskItems.find((t) => t.title.trim())?.title.trim() || '';
    const effectiveAssignedTo = newForm.assignedTo.trim() || user?.name || 'Regional Manager';
    const effectiveAssignedEmail = newForm.assignedToEmail.trim() || user?.email || '';
    const effectiveMeetingWith = newForm.meetingWith.trim() || 'Team';

    if (!effectiveTitle || !newForm.meetingDate || !newForm.meetingTime) {
      setCreateError('Please fill Meeting Title (or at least 1 Task), Date, and Time.');
      return;
    }
    try {
      setSavingNew(true);
      const res = await axios.post(
        '/api/workspace/tasks',
        {
          ...newForm,
          title: effectiveTitle,
          assignedTo: effectiveAssignedTo,
          assignedToEmail: effectiveAssignedEmail,
          meetingWith: effectiveMeetingWith,
        },
        { headers: authHeaders() }
      );
      if (res.data?.meeting) setMeetings((p) => [res.data.meeting, ...p]);
      setShowCreateModal(false);
      setSelectedIds([]);
      setEmpDropdownOpen(false);
      setNewForm({
        title: '', meetingType: 'team', meetingMode: 'Google Meet',
        assignedTo: user?.name || 'Regional Manager', assignedToEmail: user?.email || '',
        meetingWith: '', meetingWithEmail: '',
        meetingDate: todayStr, meetingTime: '10:00', meetLink: defaultMeetLink,
        sendInvite: true, taskItems: [{ title: '', followUpDate: '', frequency: '' }],
      });
    } catch (err: any) {
      setCreateError(err?.response?.data?.message || 'Failed to save regional assignment');
    } finally {
      setSavingNew(false);
    }
  };

  const openTaskUpdate = (meeting: any, task: any) => {
    setTaskTarget({ meeting, task });
    setTaskForm({ status: task.status || 'continuing', nextDate: task.nextDate || '', discussion: '' });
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

  const handleDeleteTaskItem = async (meetingId: string, taskId: string) => {
    if (!window.confirm('Delete this task item?')) return;
    try {
      const res = await axios.put(
        `/api/workspace/tasks/${meetingId}`,
        { action: 'delete_task_item', taskId },
        { headers: authHeaders() }
      );
      if (res.data?.deletedMeeting) {
        setMeetings((p) => p.filter((m) => m.id !== meetingId));
      } else if (res.data?.meeting) {
        setMeetings((p) => p.map((m) => (m.id === meetingId ? res.data.meeting : m)));
      }
    } catch {}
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
    const monthPrefix = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-`;
    filteredMeetings.forEach((m) => {
      const tasks = m.taskItems || [];
      let hasTaskOnMeetingDate = false;
      tasks.forEach((t: any) => {
        const dt = t.nextDate || t.followUpDate || m.meetingDate;
        if (dt === m.meetingDate) hasTaskOnMeetingDate = true;
        if (dt) {
          if (!map[dt]) map[dt] = [];
          map[dt].push({ type: 'task', meeting: m, task: t });

          const freq = String(t.frequency || '').toLowerCase();
          if (freq.includes('weekly')) {
            const stepDays = freq.includes('bi-weekly') ? 14 : 7;
            const base = new Date(`${dt}T00:00:00`);
            if (!isNaN(base.getTime())) {
              for (let k = 1; k <= 5; k++) {
                const next = new Date(base.getTime() + k * stepDays * 86400000);
                const nextStr = toYYYYMMDD(next.getFullYear(), next.getMonth(), next.getDate());
                if (nextStr.startsWith(monthPrefix) && nextStr !== dt) {
                  if (!map[nextStr]) map[nextStr] = [];
                  map[nextStr].push({ type: 'task', meeting: m, task: t });
                }
              }
            }
          }
        }
      });
      if (m.meetingDate && !hasTaskOnMeetingDate) {
        if (!map[m.meetingDate]) map[m.meetingDate] = [];
        map[m.meetingDate].push({ type: 'meeting', meeting: m });
      }
    });
    return map;
  }, [filteredMeetings, calYear, calMonth]);

  if (authChecking) {
    return <div style={{ minHeight: '100vh', background: '#0f172a', color: '#94a3b8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>Loading Regional Workspace...</div>;
  }

  if (!user) {
    return (
      <div style={{ minHeight: '100vh', background: '#0f172a', color: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', fontFamily: 'Inter, system-ui, sans-serif' }}>
        <div style={{ ...cardStyle, width: '100%', maxWidth: '380px', padding: '24px' }}>
          <div style={{ textAlign: 'center', marginBottom: '18px' }}>
            <div style={{ display: 'inline-flex', padding: '10px', borderRadius: '10px', background: 'rgba(16,185,129,0.15)', color: '#34d399', marginBottom: '8px' }}>
              <Users size={22} />
            </div>
            <h1 style={{ margin: 0, fontSize: '18px' }}>Emyris Regional Workspace</h1>
            <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#94a3b8' }}>
              Senior / Regional Manager Portal • Auto-Marked to Admin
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
    <div style={isFullScreen ? { position: 'fixed', inset: 0, zIndex: 50, background: '#0f172a', color: '#e2e8f0', padding: '14px', overflowY: 'auto', fontFamily: 'Inter, system-ui, sans-serif' } : { minHeight: '100vh', background: '#0f172a', color: '#e2e8f0', padding: '14px', fontFamily: 'Inter, system-ui, sans-serif' }}>
      <div style={{ maxWidth: isFullScreen ? '100%' : '1280px', margin: '0 auto', display: 'grid', gap: '12px' }}>
        {/* Top Bar */}
        <div style={{ ...cardStyle, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <h1 style={{ margin: 0, fontSize: '17px', color: '#fff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Video size={18} color="#fbbf24" /> Regional Workspace
              </h1>
              <span style={{ fontSize: '10px', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', background: 'rgba(16,185,129,0.16)', color: '#6ee7b7', border: '1px solid rgba(16,185,129,0.4)' }}>
                {user.region || 'Regional'}
              </span>
              <span style={{ fontSize: '10px', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', background: 'rgba(245,158,11,0.15)', color: '#fcd34d', border: '1px solid rgba(245,158,11,0.4)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <ShieldCheck size={11} /> Auto-Marked to Admin
              </span>
            </div>
            <p style={{ margin: '4px 0 0', fontSize: '11px', color: '#94a3b8' }}>
              Signed in as <strong style={{ color: '#fff' }}>{user.name}</strong> ({user.email})
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <button onClick={() => setActiveView('calendar')} style={{ padding: '6px 10px', borderRadius: '8px', fontSize: '11px', fontWeight: 700, cursor: 'pointer', border: activeView === 'calendar' ? '1px solid #fbbf24' : '1px solid #334155', background: activeView === 'calendar' ? 'rgba(245,158,11,0.15)' : '#0f172a', color: activeView === 'calendar' ? '#fcd34d' : '#cbd5e1', display: 'inline-flex', alignItems: 'center', gap: '4px', whiteSpace: 'nowrap' }}>
              <Calendar size={12} /> Calendar Flow
            </button>
            <button onClick={() => setActiveView('sheet')} style={{ padding: '6px 10px', borderRadius: '8px', fontSize: '11px', fontWeight: 700, cursor: 'pointer', border: activeView === 'sheet' ? '1px solid #fbbf24' : '1px solid #334155', background: activeView === 'sheet' ? 'rgba(245,158,11,0.15)' : '#0f172a', color: activeView === 'sheet' ? '#fcd34d' : '#cbd5e1', display: 'inline-flex', alignItems: 'center', gap: '4px', whiteSpace: 'nowrap' }}>
              <Table2 size={12} /> Task Flow Sheet
            </button>
            <button onClick={() => setActiveView('meetings')} style={{ padding: '6px 10px', borderRadius: '8px', fontSize: '11px', fontWeight: 700, cursor: 'pointer', border: activeView === 'meetings' ? '1px solid #fbbf24' : '1px solid #334155', background: activeView === 'meetings' ? 'rgba(245,158,11,0.15)' : '#0f172a', color: activeView === 'meetings' ? '#fcd34d' : '#cbd5e1', display: 'inline-flex', alignItems: 'center', gap: '4px', whiteSpace: 'nowrap' }}>
              <LayoutList size={12} /> Meeting Cards ({meetings.length})
            </button>
            <button onClick={() => { setCreateError(''); setShowCreateModal(true); }} style={{ padding: '6px 11px', borderRadius: '8px', fontSize: '11px', fontWeight: 700, cursor: 'pointer', border: 'none', background: '#059669', color: '#fff', display: 'inline-flex', alignItems: 'center', gap: '4px', whiteSpace: 'nowrap' }}>
              <Plus size={13} /> Schedule / Assign
            </button>
            <button onClick={() => setIsFullScreen((f) => !f)} style={{ padding: '6px 9px', borderRadius: '8px', fontSize: '11px', fontWeight: 600, cursor: 'pointer', border: '1px solid #334155', background: '#0f172a', color: '#cbd5e1', display: 'inline-flex', alignItems: 'center', gap: '4px', whiteSpace: 'nowrap' }}>
              {isFullScreen ? <><Minimize2 size={12} /> Exit Full</> : <><Maximize2 size={12} /> Full Screen</>}
            </button>
            <button onClick={handleLogout} style={{ padding: '6px 9px', borderRadius: '8px', fontSize: '11px', cursor: 'pointer', border: '1px solid #7f1d1d', background: 'rgba(127,29,29,0.35)', color: '#fecaca', display: 'inline-flex', alignItems: 'center', gap: '4px', whiteSpace: 'nowrap' }}>
              <LogOut size={12} /> Sign Out
            </button>
          </div>
        </div>

        {/* Summary Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' }}>
          {[
            { label: 'TOTAL TASKS', val: stats.total, color: '#fff' },
            { label: 'SCHEDULED', val: stats.scheduled, color: '#7dd3fc' },
            { label: 'CONTINUING / FOLLOW-UP', val: stats.followUp, color: '#fcd34d' },
            { label: 'GOAL ACHIEVED (CLOSED)', val: stats.closed, color: '#6ee7b7' },
          ].map((s) => (
            <div key={s.label} style={{ ...cardStyle, padding: '11px 14px' }}>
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
              <input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search task, participant..." style={{ ...inputStyle, paddingLeft: '26px', width: '210px' }} />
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
              <h3 style={{ margin: '2px 0 4px', fontSize: '14px', color: '#fff' }}>{formatDDMMYYYY(selectedDate)}</h3>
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
                    <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '3px' }}>
                      {e.meeting.assignedTo} {e.meeting.meetingWith ? `(${e.meeting.meetingWith})` : ''}
                    </div>
                    <div style={{ display: 'flex', gap: '6px', marginTop: '6px', flexWrap: 'wrap' }}>
                      {e.task && e.task.status !== 'closed' && (
                        <button onClick={() => openTaskUpdate(e.meeting, e.task)} style={{ background: 'rgba(245,158,11,0.2)', color: '#fcd34d', border: '1px solid #d97706', borderRadius: '5px', padding: '3px 8px', fontSize: '10px', fontWeight: 700, cursor: 'pointer' }}>Update Task</button>
                      )}
                      {e.meeting.meetLink && (
                        <a href={e.meeting.meetLink} target="_blank" rel="noreferrer" style={{ background: '#059669', color: '#fff', borderRadius: '5px', padding: '3px 8px', fontSize: '10px', fontWeight: 700, textDecoration: 'none' }}>Join Meet</a>
                      )}
                      <a href={buildWhatsAppShareUrl(e.meeting)} target="_blank" rel="noreferrer" style={{ background: '#15803d', color: '#fff', borderRadius: '5px', padding: '3px 8px', fontSize: '10px', fontWeight: 700, textDecoration: 'none' }}>WhatsApp</a>
                      <a href={buildGoogleCalendarUrl(e.meeting)} target="_blank" rel="noreferrer" style={{ background: '#1e293b', color: '#cbd5e1', border: '1px solid #475569', borderRadius: '5px', padding: '3px 8px', fontSize: '10px', fontWeight: 600, textDecoration: 'none' }}>Google Calendar</a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : activeView === 'sheet' ? (
          <div style={{ display: 'grid', gap: '14px' }}>
            {filteredMeetings.length === 0 ? (
              <div style={{ ...cardStyle, textAlign: 'center', color: '#64748b', padding: '32px' }}>No tasks or assignments match the current filter.</div>
            ) : filteredMeetings.map((m, mIdx) => {
              const tasks = m.taskItems || [];
              const allClosed = tasks.length > 0 && tasks.every((t: any) => t.status === 'closed');
              const palette = [
                { border: '#38bdf8', headerBg: 'rgba(56,189,248,0.10)', badgeBg: 'rgba(56,189,248,0.16)', badgeText: '#7dd3fc' },
                { border: '#f59e0b', headerBg: 'rgba(245,158,11,0.10)', badgeBg: 'rgba(245,158,11,0.16)', badgeText: '#fcd34d' },
                { border: '#a78bfa', headerBg: 'rgba(167,139,250,0.10)', badgeBg: 'rgba(167,139,250,0.16)', badgeText: '#c4b5fd' },
                { border: '#22d3ee', headerBg: 'rgba(34,211,238,0.10)', badgeBg: 'rgba(34,211,238,0.16)', badgeText: '#67e8f9' },
                { border: '#fb7185', headerBg: 'rgba(251,113,133,0.10)', badgeBg: 'rgba(251,113,133,0.16)', badgeText: '#fda4af' },
              ];
              const theme = allClosed
                ? { border: '#10b981', headerBg: 'rgba(16,185,129,0.12)', badgeBg: 'rgba(16,185,129,0.2)', badgeText: '#6ee7b7' }
                : palette[mIdx % palette.length];
              return (
                <div
                  key={m.id}
                  style={{
                    background: '#1e293b',
                    border: `2px solid ${theme.border}`,
                    borderLeft: `6px solid ${theme.border}`,
                    borderRadius: '12px',
                    overflow: 'hidden',
                  }}
                >
                  <div style={{ background: theme.headerBg, borderBottom: '1px solid #334155', padding: '10px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 800, fontSize: '13px', color: '#fff' }}>{m.title}</span>
                      <span style={{ fontSize: '11px', color: '#cbd5e1', background: '#0f172a', border: '1px solid #334155', borderRadius: '6px', padding: '2px 7px' }}>
                        Assigned: {formatDDMMYYYY(m.meetingDate)}
                      </span>
                      <span style={{ fontSize: '11px', color: '#94a3b8' }}>By: <strong style={{ color: '#e2e8f0' }}>{m.assignedTo}</strong></span>
                      {(m.meetingWith || m.meetingWithEmail) && (
                        <span style={{ fontSize: '11px', color: '#6ee7b7', maxWidth: '420px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={m.meetingWith || m.meetingWithEmail}>
                          ({m.meetingWith || m.meetingWithEmail})
                        </span>
                      )}
                    </div>
                    <span style={{ fontSize: '10px', fontWeight: 700, padding: '3px 9px', borderRadius: '999px', background: theme.badgeBg, color: theme.badgeText, border: `1px solid ${theme.border}` }}>
                      {tasks.length} {tasks.length === 1 ? 'Task' : 'Tasks'} • {allClosed ? 'All Completed' : 'Active'}
                    </span>
                  </div>
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '12px' }}>
                      <thead>
                        <tr style={{ background: '#0f172a', color: '#94a3b8', fontSize: '10px', textTransform: 'uppercase' }}>
                          <th style={{ padding: '8px 10px', width: '40px' }}>#</th>
                          <th style={{ padding: '8px 10px' }}>Task</th>
                          <th style={{ padding: '8px 10px', width: '100px' }}>Assigned Dt</th>
                          <th style={{ padding: '8px 10px', width: '100px' }}>Follow-Up Dt</th>
                          <th style={{ padding: '8px 10px', width: '70px' }}>Freq</th>
                          <th style={{ padding: '8px 10px', width: '110px' }}>Status</th>
                          <th style={{ padding: '8px 10px', width: '310px' }}>Next Dt &amp; Discussion History</th>
                          <th style={{ padding: '8px 10px', width: '105px' }}>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {tasks.map((t: any, i: number) => {
                          const st = getBadgeStyle(t.status);
                          const entries = getTaskHistoryEntries(m, t);
                          const effectiveFollowUp = t.nextDate || t.followUpDate;
                          return (
                            <tr key={t.id} style={{ borderTop: '1px solid #334155' }}>
                              <td style={{ padding: '10px', color: '#94a3b8' }}>{i + 1}</td>
                              <td style={{ padding: '10px', color: '#e2e8f0' }}>{t.title}</td>
                              <td style={{ padding: '10px', color: '#94a3b8' }}>{formatDDMMYYYY(m.meetingDate)}</td>
                              <td style={{ padding: '10px', color: '#fcd34d', fontWeight: 600 }}>{effectiveFollowUp ? formatDDMMYYYY(effectiveFollowUp) : '-'}</td>
                              <td style={{ padding: '10px', color: '#94a3b8' }}>{t.frequency || '-'}</td>
                              <td style={{ padding: '10px' }}><span style={{ padding: '2px 8px', borderRadius: '999px', fontSize: '10px', fontWeight: 700, background: st.bg, color: st.color, border: st.border }}>{st.label}</span></td>
                              <td style={{ padding: '10px', maxWidth: '300px' }}>
                                {(() => {
                                  const latest = entries.length > 0 ? entries[entries.length - 1] : null;
                                  return (
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                                      <div style={{ minWidth: 0, flex: 1, display: 'grid', gap: '3px' }}>
                                        {t.nextDate && t.status !== 'closed' && (
                                          <span style={{ display: 'inline-block', width: 'fit-content', fontSize: '10px', fontWeight: 700, color: '#fcd34d', background: 'rgba(120,53,15,0.45)', border: '1px solid rgba(180,83,9,0.5)', padding: '1px 6px', borderRadius: '4px' }}>
                                            Next: {formatDDMMYYYY(t.nextDate)}
                                          </span>
                                        )}
                                        {latest ? (
                                          <div
                                            title="Click More Info to read full summary"
                                            style={{
                                              fontSize: '11px',
                                              color: '#cbd5e1',
                                              lineHeight: 1.35,
                                              display: '-webkit-box',
                                              WebkitLineClamp: 2,
                                              WebkitBoxOrient: 'vertical',
                                              overflow: 'hidden',
                                            }}
                                          >
                                            <span style={{ color: '#38bdf8', fontWeight: 700, marginRight: '4px' }}>{formatDDMMYYYY(latest.date)}:</span>
                                            {stripMarkdown(latest.discussion || 'Status updated')}
                                          </div>
                                        ) : !t.nextDate ? (
                                          <span style={{ color: '#64748b', fontSize: '11px' }}>-</span>
                                        ) : null}
                                      </div>
                                      {entries.length > 0 && (
                                        <button
                                          type="button"
                                          onClick={() => setHistoryTarget({ meeting: m, task: t })}
                                          title="Open full readable summary & history"
                                          style={{ flexShrink: 0, background: 'rgba(14,165,233,0.15)', border: '1px solid rgba(56,189,248,0.4)', color: '#7dd3fc', borderRadius: '6px', padding: '4px 8px', fontSize: '10px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px', whiteSpace: 'nowrap' }}
                                        >
                                          <History size={11} /> More Info ({entries.length})
                                        </button>
                                      )}
                                    </div>
                                  );
                                })()}
                              </td>
                              <td style={{ padding: '10px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                  {t.status !== 'closed' ? (
                                    <button onClick={() => openTaskUpdate(m, t)} style={{ background: 'rgba(245,158,11,0.2)', color: '#fcd34d', border: '1px solid #d97706', borderRadius: '6px', padding: '4px 10px', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>Update</button>
                                  ) : (
                                    <span style={{ color: '#6ee7b7', fontSize: '11px', fontWeight: 700 }}>Closed</span>
                                  )}
                                  <button onClick={() => handleDeleteTaskItem(m.id, t.id)} style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', padding: '2px' }}><Trash2 size={13} /></button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '12px' }}>
            {filteredMeetings.map((m) => (
              <div key={m.id} style={cardStyle}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px', borderBottom: '1px solid #334155', paddingBottom: '10px', marginBottom: '10px' }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '15px', color: '#fff' }}>{m.title}</h3>
                    <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '4px', display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                      <span>By: <strong style={{ color: '#e2e8f0' }}>{m.assignedTo}</strong></span>
                      {m.meetingWith && <span>Participants: <strong style={{ color: '#6ee7b7' }}>{m.meetingWith}</strong></span>}
                      <span style={{ color: '#fcd34d' }}><Calendar size={11} style={{ verticalAlign: 'middle' }} /> {formatDDMMYYYY(m.meetingDate)}</span>
                      <span style={{ color: '#fcd34d' }}><Clock size={11} style={{ verticalAlign: 'middle' }} /> {m.meetingTime}</span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    <a href={buildWhatsAppShareUrl(m)} target="_blank" rel="noreferrer" style={{ background: '#15803d', color: '#fff', padding: '5px 10px', borderRadius: '6px', fontSize: '11px', fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>WhatsApp</a>
                    <a href={buildGoogleCalendarUrl(m)} target="_blank" rel="noreferrer" style={{ background: '#0f172a', color: '#cbd5e1', border: '1px solid #475569', padding: '5px 10px', borderRadius: '6px', fontSize: '11px', fontWeight: 600, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px' }}><Calendar size={12} /> Google Calendar</a>
                    {m.meetLink && <a href={m.meetLink} target="_blank" rel="noreferrer" style={{ background: '#059669', color: '#fff', padding: '5px 10px', borderRadius: '6px', fontSize: '11px', fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px' }}><ExternalLink size={12} /> Join Meet</a>}
                    <button onClick={() => { setNotesTarget(m); setNotesRaw(''); setNotesSummary(''); setNotesActionItems([]); setNotesError(''); }} style={{ background: 'rgba(16,185,129,0.16)', color: '#6ee7b7', border: '1px solid rgba(16,185,129,0.45)', padding: '5px 10px', borderRadius: '6px', fontSize: '11px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}><FileText size={12} /> Notes &amp; Actions</button>
                  </div>
                </div>
                <div style={{ display: 'grid', gap: '6px' }}>
                  {(m.taskItems || []).map((t: any, i: number) => {
                    const st = getBadgeStyle(t.status);
                    const entries = getTaskHistoryEntries(m, t);
                    return (
                      <div key={t.id} style={{ background: '#0f172a', border: '1px solid #334155', borderRadius: '8px', padding: '8px 10px', display: 'grid', gap: '6px', fontSize: '12px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span style={{ color: '#64748b' }}>{i + 1}.</span>
                            <span style={{ color: '#fff', fontWeight: 600 }}>{t.title}</span>
                            <span style={{ padding: '2px 7px', borderRadius: '999px', fontSize: '10px', fontWeight: 700, background: st.bg, color: st.color, border: st.border }}>{st.label}</span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            {entries.length > 0 && (
                              <button onClick={() => setHistoryTarget({ meeting: m, task: t })} style={{ background: 'rgba(14,165,233,0.15)', border: '1px solid rgba(56,189,248,0.4)', borderRadius: '5px', padding: '2px 7px', color: '#7dd3fc', fontSize: '11px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                <History size={11} /> More Info ({entries.length})
                              </button>
                            )}
                            {t.status !== 'closed' ? (
                              <button onClick={() => openTaskUpdate(m, t)} style={{ background: 'none', border: 'none', color: '#fcd34d', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>Update</button>
                            ) : (
                              <span style={{ color: '#6ee7b7', fontSize: '11px', fontWeight: 700 }}>Closed</span>
                            )}
                          </div>
                        </div>
                        {(() => {
                          const latest = entries.length > 0 ? entries[entries.length - 1] : null;
                          if (!latest && !t.nextDate) return null;
                          return (
                            <div
                              onClick={() => entries.length > 0 && setHistoryTarget({ meeting: m, task: t })}
                              title={entries.length > 0 ? 'Click to read full remarks & history' : undefined}
                              style={{ background: 'rgba(15,23,42,0.75)', border: '1px solid rgba(51,65,85,0.8)', borderRadius: '6px', padding: '6px 9px', cursor: entries.length > 0 ? 'pointer' : 'default', display: 'grid', gap: '3px' }}
                            >
                              {t.nextDate && t.status !== 'closed' && (
                                <span style={{ display: 'inline-block', width: 'fit-content', fontSize: '10px', fontWeight: 700, color: '#fcd34d', background: 'rgba(120,53,15,0.45)', border: '1px solid rgba(180,83,9,0.5)', padding: '1px 6px', borderRadius: '4px' }}>
                                  Next: {formatDDMMYYYY(t.nextDate)}
                                </span>
                              )}
                              {latest && (
                                <div style={{ fontSize: '11px', color: '#cbd5e1', lineHeight: 1.35, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                                  <span style={{ color: '#fcd34d', fontWeight: 700, marginRight: '5px' }}>{formatDDMMYYYY(latest.date)}</span>
                                  {latest.author && <span style={{ color: '#94a3b8', marginRight: '5px' }}>({latest.author})</span>}
                                  <span>{stripMarkdown(latest.discussion || 'Status updated')}</span>
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    );
                  })}
                </div>
                {Array.isArray(m.updatesLog) && m.updatesLog.length > 0 && (
                  <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px solid #334155', display: 'grid', gap: '6px' }}>
                    <div style={{ fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase' }}>
                      Discussion &amp; Progression Log ({m.updatesLog.length})
                    </div>
                    <div style={{ display: 'grid', gap: '6px', maxHeight: '180px', overflowY: 'auto' }}>
                      {m.updatesLog.map((log: any, lIdx: number) => (
                        <div key={log.id || lIdx} style={{ background: 'rgba(15,23,42,0.6)', border: '1px solid #334155', borderRadius: '8px', padding: '8px 10px', fontSize: '11px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: '#94a3b8', marginBottom: '3px' }}>
                            <strong style={{ color: '#fff' }}>{log.author || 'Admin'} ({log.actionType || 'update'})</strong>
                            <span>{log.timestamp ? new Date(log.timestamp).toLocaleString('en-IN') : ''}</span>
                          </div>
                          <div style={{ color: '#cbd5e1', whiteSpace: 'pre-line', lineHeight: 1.45 }}>{log.discussion}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* CREATE REGIONAL MEETING MODAL */}
      {showCreateModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,0.72)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '16px', overflowY: 'auto' }}>
          <div style={{ ...cardStyle, width: '100%', maxWidth: '640px', margin: '12px auto', maxHeight: '90vh', overflowY: 'auto', overflowX: 'hidden', boxSizing: 'border-box', padding: '18px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #334155', paddingBottom: '10px', marginBottom: '12px' }}>
              <h3 style={{ margin: 0, fontSize: '16px', color: '#fff' }}>Schedule Regional Meeting &amp; Assign Tasks</h3>
              <button onClick={() => setShowCreateModal(false)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}><X size={18} /></button>
            </div>
            <form onSubmit={handleCreateSubmit} noValidate style={{ display: 'grid', gap: '10px' }}>
              <div>
                <label style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 700 }}>MEETING / ASSIGNMENT TITLE *</label>
                <input value={newForm.title} onChange={(e) => setNewForm({ ...newForm, title: e.target.value })} placeholder="e.g. Regional Review & Collection Follow-up" style={{ ...inputStyle, marginTop: '4px' }} />
              </div>

              {/* Auto-filled Assigned By from Manager Login */}
              <div style={{ background: '#0f172a', border: '1px solid #334155', borderRadius: '8px', padding: '8px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px', fontSize: '12px' }}>
                <span><strong style={{ color: '#94a3b8', fontSize: '10px' }}>ASSIGNED BY:</strong> <strong style={{ color: '#fff' }}>{newForm.assignedTo || user.name}</strong></span>
                <span style={{ color: '#6ee7b7', fontFamily: 'monospace', fontSize: '11px' }}>{newForm.assignedToEmail || user.email}</span>
              </div>

              {/* Inline Search & All Active Employees (Individual or Select All) */}
              <div style={{ position: 'relative', minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <label style={{ fontSize: '11px', color: '#fbbf24', fontWeight: 700 }}>SELECT PARTICIPANTS / EMPLOYEES (INDIVIDUAL OR ALL — {employees.length})</label>
                  {selectedIds.length > 0 && <span style={{ fontSize: '10px', fontWeight: 700, color: '#6ee7b7' }}>{selectedIds.length} selected</span>}
                </div>
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                  <input
                    value={empSearch}
                    onFocus={() => setEmpDropdownOpen(true)}
                    onChange={(e) => { setEmpSearch(e.target.value); setEmpDropdownOpen(true); }}
                    placeholder="Type name or email to search & tick..."
                    style={{ ...inputStyle, flex: 1, minWidth: 0 }}
                  />
                  <button type="button" onClick={toggleSelectAllEmployees} style={{ background: '#1e293b', border: '1px solid #475569', color: '#fcd34d', borderRadius: '6px', padding: '7px 10px', fontSize: '11px', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }}>
                    {filteredEmployees.length > 0 && filteredEmployees.every((e) => selectedIds.includes(e.id)) ? 'Clear All' : 'Select All'}
                  </button>
                  {empDropdownOpen && (
                    <button type="button" onClick={() => setEmpDropdownOpen(false)} style={{ background: '#059669', border: 'none', color: '#fff', borderRadius: '6px', padding: '7px 11px', fontSize: '11px', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }}>Done</button>
                  )}
                </div>
                {empDropdownOpen && (
                  <div style={{ width: '100%', boxSizing: 'border-box', marginTop: '6px', background: '#020617', border: '1px solid #475569', borderRadius: '8px', padding: '8px', maxHeight: '170px', overflowY: 'auto', overflowX: 'hidden' }}>
                    {filteredEmployees.length === 0 ? (
                      <div style={{ fontSize: '12px', color: '#64748b', padding: '4px' }}>No matching employees</div>
                    ) : filteredEmployees.map((emp) => (
                      <label key={emp.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '4px 6px', fontSize: '12px', cursor: 'pointer' }}>
                        <input type="checkbox" checked={selectedIds.includes(emp.id)} onChange={() => toggleEmployee(emp)} />
                        <span style={{ color: '#fff', fontWeight: 600 }}>{getDisplayName(emp)}</span>
                        <span style={{ color: '#94a3b8', fontSize: '11px' }}>{emp.email}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <div>
                  <label style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 700 }}>PARTICIPANT NAME(S)</label>
                  <input value={newForm.meetingWith} onChange={(e) => setNewForm({ ...newForm, meetingWith: e.target.value })} placeholder="Auto-filled participants..." style={{ ...inputStyle, marginTop: '4px' }} />
                </div>
                <div>
                  <label style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 700 }}>PARTICIPANT EMAIL(S)</label>
                  <input value={newForm.meetingWithEmail} onChange={(e) => setNewForm({ ...newForm, meetingWithEmail: e.target.value })} placeholder="Auto-filled emails..." style={{ ...inputStyle, marginTop: '4px' }} />
                </div>
                <div>
                  <label style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 700 }}>ASSIGNED DATE (AUTO)</label>
                  <input type="date" value={todayStr} readOnly title="Automatically set to today's date" style={{ ...inputStyle, marginTop: '4px', opacity: 0.75, cursor: 'not-allowed' }} />
                </div>
                <div>
                  <label style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 700 }}>TIME *</label>
                  <input type="time" value={newForm.meetingTime} onChange={(e) => setNewForm({ ...newForm, meetingTime: e.target.value })} style={{ ...inputStyle, marginTop: '4px' }} />
                </div>
              </div>

              <div style={{ background: '#0f172a', border: '1px solid #334155', borderRadius: '8px', padding: '10px', display: 'grid', gap: '6px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                  <label style={{ fontSize: '11px', color: '#fbbf24', fontWeight: 700 }}>TASKS ASSIGNED (AUTO-MARKED TO ADMIN)</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ fontSize: '10px', color: '#94a3b8' }}>Apply Follow-Up Dt to all:</span>
                    <input
                      type="date"
                      title="Set Follow-Up Date for all task rows"
                      onChange={(e) => {
                        const val = e.target.value;
                        if (!val) return;
                        setNewForm({ ...newForm, taskItems: newForm.taskItems.map((t) => ({ ...t, followUpDate: val })) });
                      }}
                      style={{ ...inputStyle, width: '120px', padding: '3px 6px', fontSize: '11px', color: '#fcd34d' }}
                    />
                    <button type="button" onClick={() => setNewForm({ ...newForm, taskItems: [...newForm.taskItems, { title: '', followUpDate: '', frequency: '' }] })} style={{ background: 'none', border: 'none', color: '#34d399', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>+ Add Task Row</button>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '20px minmax(0, 1fr) 115px 88px', gap: '6px', fontSize: '10px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase' }}>
                  <span>#</span>
                  <span>Task Description</span>
                  <span style={{ color: '#fcd34d' }}>Follow-Up Dt</span>
                  <span>Freq</span>
                </div>
                {newForm.taskItems.map((item, idx) => (
                  <div key={idx} style={{ display: 'grid', gridTemplateColumns: '20px minmax(0, 1fr) 115px 88px', gap: '6px', alignItems: 'center' }}>
                    <span style={{ fontSize: '11px', color: '#94a3b8' }}>{idx + 1}.</span>
                    <input value={item.title} onChange={(e) => { const u = [...newForm.taskItems]; u[idx].title = e.target.value; setNewForm({ ...newForm, taskItems: u }); }} placeholder="Task description..." style={inputStyle} />
                    <input type="date" value={item.followUpDate} onChange={(e) => { const u = [...newForm.taskItems]; u[idx].followUpDate = e.target.value; setNewForm({ ...newForm, taskItems: u }); }} style={inputStyle} />
                    <select value={item.frequency} onChange={(e) => { const u = [...newForm.taskItems]; u[idx].frequency = e.target.value; setNewForm({ ...newForm, taskItems: u }); }} style={inputStyle}>
                      <option value="">Once</option>
                      <option value="Daily">Daily</option>
                      <option value="Weekly">Weekly</option>
                      <option value="Bi-Weekly">Bi-Weekly</option>
                      <option value="Monthly">Monthly</option>
                    </select>
                  </div>
                ))}
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                  <label style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 700 }}>GOOGLE MEET LINK ({user.region || 'REGIONAL'} DEFAULT)</label>
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                    <button type="button" onClick={handleSaveRegionMeetLink} disabled={savingMeetLink} style={{ background: '#0f172a', border: '1px solid #475569', color: '#6ee7b7', borderRadius: '6px', padding: '3px 8px', fontSize: '10px', fontWeight: 700, cursor: 'pointer' }}>
                      {savingMeetLink ? 'Saving...' : savedMeetNotice ? '✓ Saved for Region' : 'Save for Region'}
                    </button>
                    <a href="https://meet.google.com/new" target="_blank" rel="noreferrer" style={{ background: '#059669', color: '#fff', borderRadius: '6px', padding: '3px 8px', fontSize: '10px', fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <Video size={11} /> Create Instant Meet
                    </a>
                  </div>
                </div>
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
                {[{ k: 'continuing', l: 'Continuing' }, { k: 'postponed', l: 'Postponed' }, { k: 'closed', l: 'Complete & Closed' }].map((o) => (
                  <button key={o.k} type="button" onClick={() => setTaskForm({ ...taskForm, status: o.k })} style={{ padding: '7px', borderRadius: '6px', fontSize: '11px', fontWeight: 700, cursor: 'pointer', border: taskForm.status === o.k ? '1px solid #10b981' : '1px solid #334155', background: taskForm.status === o.k ? 'rgba(16,185,129,0.2)' : '#0f172a', color: '#fff' }}>{o.l}</button>
                ))}
              </div>
              <input type="date" value={taskForm.nextDate} onChange={(e) => setTaskForm({ ...taskForm, nextDate: e.target.value })} style={inputStyle} />
              <textarea rows={3} value={taskForm.discussion} onChange={(e) => setTaskForm({ ...taskForm, discussion: e.target.value })} placeholder="New discussion / accomplishment note..." style={inputStyle} />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button type="button" onClick={() => setTaskTarget(null)} style={{ background: 'none', border: 'none', color: '#94a3b8', fontSize: '12px', cursor: 'pointer' }}>Cancel</button>
                <button type="submit" disabled={savingTask} style={{ background: '#059669', color: '#fff', border: 'none', borderRadius: '8px', padding: '8px 14px', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}>{savingTask ? 'Saving...' : 'Save Update'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* VERTICAL TASK ACTIVITY HISTORY MODAL */}
      {historyTarget && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '16px', overflowY: 'auto' }}>
          <div style={{ ...cardStyle, width: '100%', maxWidth: '720px', margin: '12px auto', maxHeight: '88vh', overflowY: 'auto', padding: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid #334155', paddingBottom: '10px', marginBottom: '14px', gap: '12px' }}>
              <div>
                <div style={{ fontSize: '10px', fontWeight: 700, color: '#38bdf8', textTransform: 'uppercase' }}>Complete Task Activity &amp; Discussion Log</div>
                <strong style={{ color: '#fff', fontSize: '15px', display: 'block', marginTop: '2px' }}>{historyTarget.task.title}</strong>
                <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>
                  {historyTarget.meeting.title} • Follow-Up: {formatDDMMYYYY(historyTarget.task.followUpDate || historyTarget.meeting.meetingDate)}
                  {historyTarget.task.nextDate && historyTarget.task.status !== 'closed' && (
                    <span style={{ color: '#fcd34d', fontWeight: 700, marginLeft: '8px' }}>• Next Follow-Up: {formatDDMMYYYY(historyTarget.task.nextDate)}</span>
                  )}
                </div>
              </div>
              <button onClick={() => setHistoryTarget(null)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}><X size={18} /></button>
            </div>
            <div style={{ display: 'grid', gap: '10px' }}>
              {getTaskHistoryEntries(historyTarget.meeting, historyTarget.task).map((h: any, idx: number) => {
                const st = getBadgeStyle(h.status || 'continuing');
                const lines = formatReadableLines(h.discussion || 'Status updated');
                return (
                  <div key={h.id || idx} style={{ background: '#0f172a', border: '1px solid #334155', borderRadius: '8px', padding: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', borderBottom: '1px solid rgba(51,65,85,0.6)', paddingBottom: '6px' }}>
                      <span style={{ fontSize: '11px', fontWeight: 700, color: '#fcd34d' }}>
                        #{idx + 1} • {formatDDMMYYYY(h.date)} {h.author ? `• ${h.author}` : ''}
                      </span>
                      <span style={{ padding: '2px 7px', borderRadius: '999px', fontSize: '10px', fontWeight: 700, background: st.bg, color: st.color, border: st.border }}>{st.label}</span>
                    </div>
                    <div style={{ display: 'grid', gap: '6px', fontSize: '12px', color: '#e2e8f0', lineHeight: 1.55 }}>
                      {lines.map((line, li) => (
                        <p key={li} style={{ margin: 0 }}>{stripMarkdown(line)}</p>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '14px', borderTop: '1px solid #334155', paddingTop: '10px' }}>
              {historyTarget.task.status !== 'closed' && (
                <button onClick={() => { const t = historyTarget; setHistoryTarget(null); openTaskUpdate(t.meeting, t.task); }} style={{ background: '#f59e0b', color: '#0f172a', border: 'none', borderRadius: '6px', padding: '6px 12px', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}>+ Add New Update</button>
              )}
              <button onClick={() => setHistoryTarget(null)} style={{ background: '#334155', color: '#fff', border: 'none', borderRadius: '6px', padding: '6px 12px', fontSize: '11px', fontWeight: 600, cursor: 'pointer' }}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* NOTES & ACTION ITEMS MODAL */}
      {notesTarget && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,0.72)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '16px', overflowY: 'auto' }}>
          <div style={{ ...cardStyle, width: '100%', maxWidth: '580px', margin: '12px auto', maxHeight: '88vh', overflowY: 'auto', padding: '18px' }}>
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
