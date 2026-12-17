import React, { useState, useEffect, useMemo, useRef } from 'react';
import axios from 'axios';
import {
  Video, Calendar, Clock, Plus, ExternalLink, Copy, Check,
  Send, MessageSquarePlus, Trash2, Edit3,
  RefreshCw, Search, RotateCcw, X, Table2, LayoutList, Mic, MicOff,
  Sparkles, FileText, ChevronLeft, ChevronRight, PhoneCall, Mail, Maximize2, Minimize2, History, Share2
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

function getUserDisplayName(u: any) {
  if (!u) return '';
  const full = [u.firstName, u.middleName, u.lastName].filter(Boolean).join(' ').trim();
  return (
    String(u.name || u.fullName || full || u.employeeName || u.username || '').trim() ||
    (u.email ? String(u.email).split('@')[0] : String(u.employeeId || ''))
  );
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
    text: `Emyris: ${m.title || 'Workspace Meeting'}`,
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
    `*Emyris Biolifesciences — Team Workspace*`,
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
      // If it came from legacy task.history stamped with nextDate, normalize its date to timestamp/meetingDate if available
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

  // Recover any older per-task logs from meeting.updatesLog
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
          author: log.author || '',
          timestamp: log.timestamp,
        }, true);
      }
    });
  }

  if (byDiscussion.size === 0 && (task.discussion || task.nextDate)) {
    const fallbackDate = task.updatedAt ? String(task.updatedAt).split('T')[0] : (task.followUpDate || meeting?.meetingDate);
    if (task.discussion) {
      considerItem({
        id: `th-fallback-${task.id}`,
        date: fallbackDate,
        status: task.status || 'continuing',
        discussion: task.discussion || '',
        author: meeting?.assignedTo || '',
        timestamp: task.updatedAt,
      }, false);
    }
  }

  return Array.from(byDiscussion.values());
}

function getLoggedInXlaUser() {
  try {
    const raw = sessionStorage.getItem('xla_user') || localStorage.getItem('xla_user');
    if (raw) {
      const u = JSON.parse(raw);
      return {
        name: u.name || u.fullName || u.username || 'Admin',
        email: u.email || '',
        id: u.employeeId || u.uid || u._id || '',
      };
    }
  } catch {}
  return { name: 'Admin', email: '', id: '' };
}

function getTaskBadge(status: string) {
  switch (status) {
    case 'closed':
      return { label: 'Complete & Closed', cls: 'bg-emerald-950/70 text-emerald-300 border-emerald-700/60', dot: 'bg-emerald-400' };
    case 'postponed':
      return { label: 'Postponed', cls: 'bg-orange-950/70 text-orange-300 border-orange-700/60', dot: 'bg-orange-400' };
    case 'continuing':
      return { label: 'Continuing', cls: 'bg-amber-950/70 text-amber-300 border-amber-700/60', dot: 'bg-amber-400' };
    default:
      return { label: 'Scheduled', cls: 'bg-sky-950/70 text-sky-300 border-sky-700/60', dot: 'bg-sky-400' };
  }
}

export default function Workspace() {
  const now = new Date();
  const todayStr = toYYYYMMDD(now.getFullYear(), now.getMonth(), now.getDate());

  const [activeView, setActiveView] = useState<'calendar' | 'sheet' | 'meetings'>('calendar');
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [meetings, setMeetings] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | 'scheduled' | 'follow_up' | 'closed'>('all');
  const [regionFilter, setRegionFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Calendar state
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState(todayStr);

  // Saved default Google Meet link
  const [defaultMeetLink, setDefaultMeetLink] = useState('https://meet.google.com/gzo-dhjh-okf');
  const [savingDefaultLink, setSavingDefaultLink] = useState(false);
  const [savedLinkNotice, setSavedLinkNotice] = useState(false);

  const loggedInUser = useMemo(() => getLoggedInXlaUser(), []);

  // Create Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [savingNew, setSavingNew] = useState(false);
  const [createError, setCreateError] = useState('');
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [newForm, setNewForm] = useState({
    title: '',
    meetingType: 'individual' as 'individual' | 'team',
    meetingMode: 'Google Meet' as 'Google Meet' | 'Concall' | 'Only Mail',
    assignedTo: loggedInUser.name,
    assignedToEmail: loggedInUser.email,
    assignedToUserId: loggedInUser.id,
    meetingWith: '',
    meetingWithEmail: '',
    meetingDate: todayStr,
    meetingTime: '10:00',
    meetLink: 'https://meet.google.com/gzo-dhjh-okf',
    agenda: '',
    markedTo: ['Admin'],
    sendInvite: true,
    taskItems: [{ title: '', followUpDate: '', frequency: '' }],
  });

  // Reschedule / Forward Modal
  const [rescheduleTarget, setRescheduleTarget] = useState<any>(null);
  const [rescheduleForm, setRescheduleForm] = useState({
    meetingDate: '', meetingTime: '', meetLink: '', assignedToEmail: '',
    meetingWithEmail: '', extraEmails: '', sendInvite: true,
  });
  const [savingReschedule, setSavingReschedule] = useState(false);

  // Task Update Modal & Vertical History Modal
  const [taskUpdateTarget, setTaskUpdateTarget] = useState<{ meeting: any; task: any } | null>(null);
  const [historyTarget, setHistoryTarget] = useState<{ meeting: any; task: any } | null>(null);
  const [taskUpdateForm, setTaskUpdateForm] = useState({
    status: 'continuing', followUpDate: '', frequency: '', nextDate: '',
    discussion: '', markedTo: ['Manager', 'Admin'], author: 'Admin', sendEmail: false, notifyEmails: '',
  });
  const [savingTaskUpdate, setSavingTaskUpdate] = useState(false);

  // Discussion Update Modal
  const [updateTarget, setUpdateTarget] = useState<any>(null);
  const [updateForm, setUpdateForm] = useState({
    author: 'Admin', discussion: '', markedTo: ['Manager', 'Admin'], outcome: 'continue',
    nextTask: '', nextDate: todayStr, notifyEmails: '', sendEmail: false,
  });
  const [savingUpdate, setSavingUpdate] = useState(false);

  // Notes & Action Items Modal
  const [notesTarget, setNotesTarget] = useState<any>(null);
  const [notesRaw, setNotesRaw] = useState('');
  const [notesSummary, setNotesSummary] = useState('');
  const [notesActionItems, setNotesActionItems] = useState<any[]>([]);
  const [extractingNotes, setExtractingNotes] = useState(false);
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesSendEmail, setNotesSendEmail] = useState(false);
  const [notesError, setNotesError] = useState('');
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  const loadWorkspace = async () => {
    setLoading(true);
    try {
      const [tasksRes, usersRes] = await Promise.allSettled([
        axios.get('/api/xl/workspace/tasks'),
        axios.get('/api/admin/users?activeOnly=true', {
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
        }).catch(() => axios.get('/api/xl/admin/users')),
      ]);

      if (tasksRes.status === 'fulfilled' && tasksRes.value.data?.success) {
        setMeetings(tasksRes.value.data.meetings || []);
        if (Array.isArray(tasksRes.value.data.employees) && tasksRes.value.data.employees.length > 0) {
          setUsers(tasksRes.value.data.employees);
        }
        if (tasksRes.value.data.defaultMeetLink) {
          setDefaultMeetLink(tasksRes.value.data.defaultMeetLink);
          setNewForm((prev) => ({ ...prev, meetLink: tasksRes.value.data.defaultMeetLink }));
        }
      }
      if (
        !(tasksRes.status === 'fulfilled' && Array.isArray(tasksRes.value.data?.employees) && tasksRes.value.data.employees.length > 0) &&
        usersRes.status === 'fulfilled'
      ) {
        const raw = usersRes.value.data;
        const list = Array.isArray(raw) ? raw : (raw?.users || raw?.data || []);
        setUsers(list.filter((u: any) => {
          const st = String(u?.status || '').toLowerCase();
          return st !== 'deactivated' && st !== 'inactive' && st !== 'blocked' && !u?.isLocked;
        }));
      }
    } catch (err) {
      console.error('Workspace load error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWorkspace();
  }, []);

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

  const regions = useMemo(() => {
    const set = new Set<string>();
    meetings.forEach((m) => { if (m.region) set.add(m.region); });
    return Array.from(set);
  }, [meetings]);

  const filteredMeetings = useMemo(() => {
    return meetings
      .filter((m) => {
        if (statusFilter !== 'all' && m.status !== statusFilter) return false;
        if (regionFilter !== 'all' && (m.region || '') !== regionFilter) return false;
        const q = searchQuery.trim().toLowerCase();
        if (!q) return true;
        return (
          String(m.title || '').toLowerCase().includes(q) ||
          String(m.assignedTo || '').toLowerCase().includes(q) ||
          String(m.meetingWith || '').toLowerCase().includes(q) ||
          String(m.region || '').toLowerCase().includes(q) ||
          String(m.createdByName || '').toLowerCase().includes(q) ||
          (m.taskItems || []).some((t: any) => String(t.title || '').toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        const dA = String(a.meetingDate || '');
        const dB = String(b.meetingDate || '');
        if (dB !== dA) return dB.localeCompare(dA);
        return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      });
  }, [meetings, statusFilter, regionFilter, searchQuery]);

  const getUserKey = (u: any) => String(u?.employeeId || u?.empCode || u?.uid || u?._id || u?.id || u?.email || '');

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) =>
      getUserDisplayName(u).toLowerCase().includes(q) ||
      String(u.email || '').toLowerCase().includes(q) ||
      String(u.employeeId || u.empCode || '').toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  const applyParticipantIds = (nextIds: string[]) => {
    setSelectedUserIds(nextIds);
    const chosen = users.filter((x) => nextIds.includes(getUserKey(x)));
    const names = chosen.map(getUserDisplayName).filter(Boolean).join(', ');
    const emails = chosen.map((x) => x.email).filter((e) => e && String(e).includes('@')).join(', ');
    setNewForm((prev) => ({
      ...prev,
      meetingWith: names,
      meetingWithEmail: emails,
    }));
  };

  const toggleUserSelection = (u: any) => {
    const uid = getUserKey(u);
    if (!uid) return;
    const nextIds = selectedUserIds.includes(uid)
      ? selectedUserIds.filter((id) => id !== uid)
      : [...selectedUserIds, uid];
    applyParticipantIds(nextIds);
  };

  const toggleSelectAllUsers = () => {
    const allFilteredIds = filteredUsers.map((u) => getUserKey(u)).filter(Boolean);
    const allSelected = allFilteredIds.length > 0 && allFilteredIds.every((id) => selectedUserIds.includes(id));
    if (allSelected) {
      applyParticipantIds(selectedUserIds.filter((id) => !allFilteredIds.includes(id)));
    } else {
      applyParticipantIds(Array.from(new Set([...selectedUserIds, ...allFilteredIds])));
    }
  };

  const handleSaveDefaultMeetLink = async () => {
    try {
      setSavingDefaultLink(true);
      const res = await axios.put('/api/xl/workspace/settings', { defaultMeetLink: newForm.meetLink.trim() });
      if (res.data?.defaultMeetLink) {
        setDefaultMeetLink(res.data.defaultMeetLink);
        setSavedLinkNotice(true);
        setTimeout(() => setSavedLinkNotice(false), 2500);
      }
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to save default Meet link');
    } finally {
      setSavingDefaultLink(false);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');
    const effectiveTitle = newForm.title.trim() || newForm.taskItems.find((t) => t.title.trim())?.title.trim() || '';
    const effectiveAssignedTo = newForm.assignedTo.trim() || loggedInUser.name || 'Admin';
    const effectiveMeetingWith = newForm.meetingWith.trim() || 'Team';
    const missing: string[] = [];
    if (!effectiveTitle) missing.push('Meeting / Assignment Title (or at least 1 Task)');
    if (!newForm.meetingDate) missing.push('Assigned Date');
    if (!newForm.meetingTime) missing.push('Meeting Time');
    if (missing.length > 0) {
      setCreateError(`Please fill: ${missing.join(', ')}`);
      return;
    }
    try {
      setSavingNew(true);
      const res = await axios.post('/api/xl/workspace/tasks', {
        ...newForm,
        title: effectiveTitle,
        assignedTo: effectiveAssignedTo,
        assignedToEmail: newForm.assignedToEmail || loggedInUser.email,
        meetingWith: effectiveMeetingWith,
      });
      if (res.data?.meeting) {
        setMeetings((prev) => [res.data.meeting, ...prev]);
      }
      setShowCreateModal(false);
      setSelectedUserIds([]);
      setNewForm({
        title: '', meetingType: 'individual', meetingMode: 'Google Meet',
        assignedTo: loggedInUser.name, assignedToEmail: loggedInUser.email, assignedToUserId: loggedInUser.id,
        meetingWith: '', meetingWithEmail: '',
        meetingDate: todayStr, meetingTime: '10:00',
        meetLink: defaultMeetLink, agenda: '', markedTo: ['Admin'], sendInvite: true,
        taskItems: [{ title: '', followUpDate: '', frequency: '' }],
      });
    } catch (err: any) {
      setCreateError(err?.response?.data?.message || err.message || 'Failed to save');
    } finally {
      setSavingNew(false);
    }
  };

  const openTaskUpdateModal = (meeting: any, task: any) => {
    setTaskUpdateTarget({ meeting, task });
    setTaskUpdateForm({
      status: task.status || 'continuing',
      followUpDate: task.followUpDate || meeting.meetingDate || todayStr,
      frequency: task.frequency || '',
      nextDate: task.nextDate || '',
      discussion: '',
      markedTo: Array.isArray(task.markedTo) && task.markedTo.length > 0 ? task.markedTo : ['Manager', 'Admin'],
      author: loggedInUser.name || 'Admin',
      sendEmail: false,
      notifyEmails: '',
    });
  };

  const handleTaskUpdateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskUpdateTarget) return;
    try {
      setSavingTaskUpdate(true);
      const res = await axios.put(`/api/xl/workspace/tasks/${taskUpdateTarget.meeting.id}`, {
        action: 'update_task_item',
        taskId: taskUpdateTarget.task.id,
        ...taskUpdateForm,
      });
      if (res.data?.meeting) {
        setMeetings((prev) => prev.map((m) => (m.id === taskUpdateTarget.meeting.id ? res.data.meeting : m)));
      }
      setTaskUpdateTarget(null);
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to update task');
    } finally {
      setSavingTaskUpdate(false);
    }
  };

  const handleDeleteTaskItem = async (meetingId: string, taskId: string) => {
    if (!window.confirm('Delete this task item?')) return;
    try {
      const res = await axios.put(`/api/xl/workspace/tasks/${meetingId}`, {
        action: 'delete_task_item', taskId,
      });
      if (res.data?.deletedMeeting) {
        setMeetings((prev) => prev.filter((m) => m.id !== meetingId));
      } else if (res.data?.meeting) {
        setMeetings((prev) => prev.map((m) => (m.id === meetingId ? res.data.meeting : m)));
      }
    } catch {}
  };

  const openReschedule = (meeting: any) => {
    setRescheduleTarget(meeting);
    setRescheduleForm({
      meetingDate: meeting.meetingDate,
      meetingTime: meeting.meetingTime,
      meetLink: meeting.meetLink || defaultMeetLink || '',
      assignedToEmail: meeting.assignedToEmail || '',
      meetingWithEmail: meeting.meetingWithEmail || '',
      extraEmails: '',
      sendInvite: true,
    });
  };

  const handleRescheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget) return;
    try {
      setSavingReschedule(true);
      const res = await axios.put(`/api/xl/workspace/tasks/${rescheduleTarget.id}`, {
        action: 'reschedule', ...rescheduleForm,
      });
      if (res.data?.meeting) {
        setMeetings((prev) => prev.map((m) => (m.id === rescheduleTarget.id ? res.data.meeting : m)));
      }
      setRescheduleTarget(null);
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to reschedule');
    } finally {
      setSavingReschedule(false);
    }
  };

  const handleDiscussionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!updateTarget) return;
    try {
      setSavingUpdate(true);
      const res = await axios.put(`/api/xl/workspace/tasks/${updateTarget.id}`, updateForm);
      if (res.data?.meeting) {
        setMeetings((prev) => prev.map((m) => (m.id === updateTarget.id ? res.data.meeting : m)));
      }
      setUpdateTarget(null);
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to save update');
    } finally {
      setSavingUpdate(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this workspace meeting & all its tasks?')) return;
    try {
      await axios.delete(`/api/xl/workspace/tasks/${id}`);
      setMeetings((prev) => prev.filter((m) => m.id !== id));
    } catch {}
  };

  const handleReopen = async (meeting: any) => {
    try {
      const res = await axios.put(`/api/xl/workspace/tasks/${meeting.id}`, { action: 'reopen' });
      if (res.data?.meeting) {
        setMeetings((prev) => prev.map((m) => (m.id === meeting.id ? res.data.meeting : m)));
      }
    } catch {}
  };

  // Voice & Notes Modal
  const stopVoiceCapture = () => {
    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch {}
      recognitionRef.current = null;
    }
    setIsListening(false);
  };

  const openNotesModal = (meeting: any) => {
    stopVoiceCapture();
    setNotesTarget(meeting);
    setNotesRaw('');
    setNotesSummary('');
    setNotesActionItems([]);
    setNotesSendEmail(false);
    setNotesError('');
  };

  const toggleVoiceCapture = () => {
    if (isListening) { stopVoiceCapture(); return; }
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      setNotesError('Live voice dictation requires Chrome or Edge. You can type or paste notes below.');
      return;
    }
    setNotesError('');
    const rec = new SR();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = 'en-IN';
    rec.onresult = (event: any) => {
      let chunk = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) chunk += event.results[i][0].transcript + ' ';
      }
      if (chunk.trim()) {
        setNotesRaw((prev) => (prev ? `${prev.trim()}\n${chunk.trim()}` : chunk.trim()));
      }
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);
    recognitionRef.current = rec;
    rec.start();
    setIsListening(true);
  };

  const handleExtractNotes = async () => {
    if (!notesTarget) return;
    setNotesError('');
    if (!notesRaw.trim()) { setNotesError('Please dictate or paste notes first.'); return; }
    try {
      setExtractingNotes(true);
      const res = await axios.post(`/api/xl/workspace/tasks/${notesTarget.id}/notes`, { mode: 'extract', rawNotes: notesRaw });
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
    setNotesError('');
    try {
      setSavingNotes(true);
      stopVoiceCapture();
      const res = await axios.post(`/api/xl/workspace/tasks/${notesTarget.id}/notes`, {
        mode: 'save', rawNotes: notesRaw, summary: notesSummary, actionItems: notesActionItems, sendEmail: notesSendEmail,
      });
      if (res.data?.meeting) {
        setMeetings((prev) => prev.map((m) => (m.id === notesTarget.id ? res.data.meeting : m)));
      }
      setNotesTarget(null);
    } catch (err: any) {
      setNotesError(err?.response?.data?.message || 'Failed to save notes');
    } finally {
      setSavingNotes(false);
    }
  };

  const handleCopyInvite = (m: any) => {
    const text = [
      `Emyris Biolifesciences — ${m.title}`,
      `Assigned To: ${m.assignedTo}`,
      `Date & Time: ${m.meetingDate} at ${m.meetingTime}`,
      m.meetLink ? `Google Meet: ${m.meetLink}` : '',
      ...(m.taskItems || []).map((t: any, i: number) => `${i + 1}. ${t.title}`),
    ].filter(Boolean).join('\n');
    navigator.clipboard.writeText(text);
    setCopiedId(m.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Calendar grid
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

          // Project Weekly / Bi-Weekly recurring dates across the visible month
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

  const dayEntries = itemsByDate[selectedDate] || [];

  return (
    <div className={isFullScreen ? 'fixed inset-0 z-50 bg-[#0f172a] text-slate-200 p-3 sm:p-5 space-y-4 overflow-y-auto' : 'min-h-screen bg-[#0f172a] text-slate-200 p-3 sm:p-5 space-y-4 rounded-xl'}>
      {/* Header Card */}
      <div className="bg-[#1e293b] border border-slate-800 rounded-xl p-3.5 flex flex-col xl:flex-row justify-between items-start xl:items-center gap-3">
        <div className="min-w-0">
          <h1 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
            <Video size={18} className="text-amber-400 shrink-0" /> Workspace — Meetings &amp; Task Assignment
          </h1>
          <p className="text-[11px] text-slate-400 mt-0.5 truncate">
            Schedule Google Meet / Concall / Mail reminders, assign tasks to employees, capture meeting notes, and track completion.
          </p>
        </div>

        <div className="flex flex-wrap lg:flex-nowrap items-center gap-1.5 shrink-0">
          <button onClick={() => setActiveView('calendar')} className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 border whitespace-nowrap cursor-pointer ${activeView === 'calendar' ? 'bg-amber-500/20 border-amber-400 text-amber-300' : 'bg-slate-900 border-slate-700 text-slate-300'}`}>
            <Calendar size={12} /> Calendar Flow
          </button>
          <button onClick={() => setActiveView('sheet')} className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 border whitespace-nowrap cursor-pointer ${activeView === 'sheet' ? 'bg-amber-500/20 border-amber-400 text-amber-300' : 'bg-slate-900 border-slate-700 text-slate-300'}`}>
            <Table2 size={12} /> Task Flow Sheet
          </button>
          <button onClick={() => setActiveView('meetings')} className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 border whitespace-nowrap cursor-pointer ${activeView === 'meetings' ? 'bg-amber-500/20 border-amber-400 text-amber-300' : 'bg-slate-900 border-slate-700 text-slate-300'}`}>
            <LayoutList size={12} /> Meeting Cards ({meetings.length})
          </button>
          <button
            onClick={() => { setCreateError(''); setShowCreateModal(true); }}
            className="bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <Plus size={13} /> Schedule / Assign
          </button>
          <button
            onClick={() => setIsFullScreen((f) => !f)}
            title={isFullScreen ? 'Exit Full Screen' : 'Expand Workspace Full Screen'}
            className="bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            {isFullScreen ? <><Minimize2 size={12} /> Exit Full</> : <><Maximize2 size={12} /> Full Screen</>}
          </button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[#1e293b] border border-slate-800 rounded-xl p-3">
          <p className="text-[10px] font-bold uppercase text-slate-400">Total Assignments</p>
          <p className="text-xl font-bold text-white mt-0.5">{stats.total}</p>
        </div>
        <div className="bg-[#1e293b] border border-slate-800 rounded-xl p-3">
          <p className="text-[10px] font-bold uppercase text-sky-400">Scheduled</p>
          <p className="text-xl font-bold text-sky-300 mt-0.5">{stats.scheduled}</p>
        </div>
        <div className="bg-[#1e293b] border border-slate-800 rounded-xl p-3">
          <p className="text-[10px] font-bold uppercase text-amber-400">Continuing / Follow-Up</p>
          <p className="text-xl font-bold text-amber-300 mt-0.5">{stats.followUp}</p>
        </div>
        <div className="bg-[#1e293b] border border-slate-800 rounded-xl p-3">
          <p className="text-[10px] font-bold uppercase text-emerald-400">Goal Achieved (Closed)</p>
          <p className="text-xl font-bold text-emerald-300 mt-0.5">{stats.closed}</p>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-[#1e293b] border border-slate-800 rounded-xl p-3 flex flex-col md:flex-row justify-between items-stretch md:items-center gap-2.5">
        <div className="flex flex-wrap gap-1.5">
          {[
            { key: 'all', label: 'All' },
            { key: 'scheduled', label: 'Scheduled' },
            { key: 'follow_up', label: 'Continuing / Follow-Up' },
            { key: 'closed', label: 'Goal Achieved (Closed)' },
          ].map((f) => (
            <button
              key={f.key}
              onClick={() => setStatusFilter(f.key as any)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${statusFilter === f.key ? 'bg-emerald-600 text-white' : 'bg-slate-900 text-slate-400 hover:text-white'}`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          {regions.length > 0 && (
            <select
              value={regionFilter}
              onChange={(e) => setRegionFilter(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
            >
              <option value="all">All Regions</option>
              {regions.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          )}
          <div className="relative flex-1 md:w-64">
            <Search size={13} className="absolute left-3 top-2.5 text-slate-400" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search employee, task, topic..."
              className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white"
            />
          </div>
          <button onClick={loadWorkspace} className="bg-slate-900 border border-slate-700 p-2 rounded-lg text-slate-300 hover:text-white cursor-pointer">
            <RefreshCw size={13} />
          </button>
        </div>
      </div>

      {/* Main Content */}
      {loading ? (
        <div className="bg-[#1e293b] border border-slate-800 rounded-xl p-10 text-center text-slate-400 text-sm">Loading workspace...</div>
      ) : activeView === 'calendar' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 bg-[#1e293b] border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex justify-between items-center">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Calendar size={16} className="text-amber-400" /> {MONTH_NAMES[calMonth]} {calYear}
              </h2>
              <div className="flex items-center gap-1.5">
                <button onClick={() => { if (calMonth === 0) { setCalMonth(11); setCalYear((y) => y - 1); } else setCalMonth((m) => m - 1); }} className="p-1.5 bg-slate-900 border border-slate-700 rounded cursor-pointer"><ChevronLeft size={14} /></button>
                <button onClick={() => { setCalYear(now.getFullYear()); setCalMonth(now.getMonth()); setSelectedDate(todayStr); }} className="px-2.5 py-1 bg-slate-900 border border-slate-700 rounded text-xs font-semibold text-amber-300 cursor-pointer">Today</button>
                <button onClick={() => { if (calMonth === 11) { setCalMonth(0); setCalYear((y) => y + 1); } else setCalMonth((m) => m + 1); }} className="p-1.5 bg-slate-900 border border-slate-700 rounded cursor-pointer"><ChevronRight size={14} /></button>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-400 uppercase">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <div key={d} className="py-1">{d}</div>)}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {calCells.map((dt, idx) => {
                if (!dt) return <div key={`empty-${idx}`} className="h-16 sm:h-20 bg-slate-950/30 rounded-lg" />;
                const entries = itemsByDate[dt] || [];
                const isSel = dt === selectedDate;
                return (
                  <button
                    key={dt}
                    onClick={() => setSelectedDate(dt)}
                    className={`h-16 sm:h-20 p-1.5 rounded-lg border text-left flex flex-col justify-between cursor-pointer ${isSel ? 'bg-slate-800 border-amber-400' : 'bg-slate-900/60 border-slate-800 hover:border-slate-600'}`}
                  >
                    <span className={`text-xs font-bold ${dt === todayStr ? 'text-emerald-400' : 'text-slate-300'}`}>{parseInt(dt.split('-')[2], 10)}</span>
                    {entries.length > 0 && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-950/80 text-emerald-300 border border-emerald-700/50 truncate w-full">
                        {entries.length} item(s)
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-4 bg-[#1e293b] border border-slate-800 rounded-xl p-4 space-y-3">
            <div>
              <span className="text-[10px] font-bold uppercase text-amber-400">Day Flow Screen</span>
              <h3 className="text-sm font-bold text-white">{formatDDMMYYYY(selectedDate)}</h3>
              <p className="text-xs text-slate-400">{dayEntries.length} scheduled meeting(s) / task follow-up(s)</p>
            </div>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {dayEntries.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">No meetings or tasks scheduled for this date.</p>
              ) : dayEntries.map((entry, idx) => {
                const m = entry.meeting;
                const t = entry.task;
                return (
                  <div key={idx} className="bg-slate-900/70 border border-slate-800 rounded-lg p-3 space-y-1.5">
                    <div className="flex justify-between items-start gap-2">
                      <span className="text-xs font-bold text-white">{t ? t.title : m.title}</span>
                      <span className="text-[10px] text-amber-300">{m.meetingTime}</span>
                    </div>
                    <p className="text-[11px] text-slate-400">Assigned: {m.assignedTo}</p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {t ? (
                        t.status !== 'closed' ? (
                          <button onClick={() => openTaskUpdateModal(m, t)} className="text-[10px] bg-amber-500/20 text-amber-300 border border-amber-600/50 px-2 py-0.5 rounded cursor-pointer">Update Task</button>
                        ) : (
                          <span className="text-[10px] text-emerald-400 font-semibold">Closed</span>
                        )
                      ) : m.status !== 'closed' ? (
                        <button onClick={() => setUpdateTarget(m)} className="text-[10px] bg-amber-500/20 text-amber-300 border border-amber-600/50 px-2 py-0.5 rounded cursor-pointer">Update Discussion</button>
                      ) : null}
                      {m.meetLink && (
                        <a href={m.meetLink} target="_blank" rel="noreferrer" className="text-[10px] bg-emerald-600 text-white px-2 py-0.5 rounded">Join Meet</a>
                      )}
                      <a href={buildWhatsAppShareUrl(m)} target="_blank" rel="noreferrer" className="text-[10px] bg-green-700 hover:bg-green-600 text-white px-2 py-0.5 rounded">WhatsApp</a>
                      <a href={buildGoogleCalendarUrl(m)} target="_blank" rel="noreferrer" className="text-[10px] bg-slate-800 border border-slate-600 text-slate-200 px-2 py-0.5 rounded">Google Calendar</a>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : activeView === 'sheet' ? (
        <div className="space-y-4">
          {filteredMeetings.length === 0 ? (
            <div className="bg-[#1e293b] border border-slate-800 rounded-xl p-10 text-center text-slate-400 text-sm">
              No tasks or assignments match the current filter.
            </div>
          ) : filteredMeetings.map((m, mIdx) => {
            const tasks = m.taskItems || [];
            const allClosed = tasks.length > 0 && tasks.every((t: any) => t.status === 'closed');
            const palette = [
              { box: 'border-sky-500/80 border-l-sky-400', header: 'bg-sky-500/10', badge: 'bg-sky-500/15 text-sky-300 border-sky-500/40' },
              { box: 'border-amber-500/80 border-l-amber-400', header: 'bg-amber-500/10', badge: 'bg-amber-500/15 text-amber-300 border-amber-500/40' },
              { box: 'border-violet-500/80 border-l-violet-400', header: 'bg-violet-500/10', badge: 'bg-violet-500/15 text-violet-300 border-violet-500/40' },
              { box: 'border-cyan-500/80 border-l-cyan-400', header: 'bg-cyan-500/10', badge: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40' },
              { box: 'border-rose-500/80 border-l-rose-400', header: 'bg-rose-500/10', badge: 'bg-rose-500/15 text-rose-300 border-rose-500/40' },
            ];
            const theme = allClosed
              ? { box: 'border-emerald-500/85 border-l-emerald-400', header: 'bg-emerald-500/10', badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40' }
              : palette[mIdx % palette.length];

            return (
              <div key={m.id} className={`bg-[#1e293b] border-2 border-l-[6px] ${theme.box} rounded-xl overflow-hidden shadow-sm`}>
                <div className={`${theme.header} border-b border-slate-700/80 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2`}>
                  <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                    <span className="font-bold text-white text-sm">{m.title}</span>
                    <span className="text-[11px] text-slate-200 bg-slate-900/90 border border-slate-700 rounded px-2 py-0.5">
                      Assigned: {formatDDMMYYYY(m.meetingDate)}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      By: <strong className="text-slate-200">{m.assignedTo}</strong>
                    </span>
                    {(m.meetingWith || m.meetingWithEmail) && (
                      <span className="text-[11px] text-emerald-300 truncate max-w-[420px]" title={m.meetingWith || m.meetingWithEmail}>
                        ({m.meetingWith || m.meetingWithEmail})
                      </span>
                    )}
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full border text-[10px] font-bold whitespace-nowrap ${theme.badge}`}>
                    {tasks.length} {tasks.length === 1 ? 'Task' : 'Tasks'} • {allClosed ? 'All Completed' : 'Active'}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-900/90 text-[10px] uppercase text-slate-400 border-b border-slate-800">
                      <tr>
                        <th className="p-2.5 w-10">#</th>
                        <th className="p-2.5">Task Description</th>
                        <th className="p-2.5 w-28">Assigned Dt</th>
                        <th className="p-2.5 w-28">Follow-Up Dt</th>
                        <th className="p-2.5 w-20">Freq</th>
                        <th className="p-2.5 w-28">Status</th>
                        <th className="p-2.5 w-[310px]">Next Dt &amp; Discussion History</th>
                        <th className="p-2.5 w-28">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {tasks.map((t: any, idx: number) => {
                        const badge = getTaskBadge(t.status);
                        const effectiveFollowUp = t.nextDate || t.followUpDate;
                        return (
                          <tr key={t.id} className="hover:bg-slate-900/40">
                            <td className="p-3 font-mono text-slate-400">{idx + 1}</td>
                            <td className="p-3 text-slate-200"><div className="line-clamp-2" title={t.title}>{t.title}</div></td>
                            <td className="p-3 text-slate-400">{formatDDMMYYYY(m.meetingDate)}</td>
                            <td className="p-3 text-amber-300 font-medium">{effectiveFollowUp ? formatDDMMYYYY(effectiveFollowUp) : '-'}</td>
                            <td className="p-3 text-slate-400">{t.frequency || '-'}</td>
                            <td className="p-3">
                              <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${badge.cls}`}>{badge.label}</span>
                            </td>
                            <td className="p-3 max-w-[310px]">
                              {(() => {
                                const entries = getTaskHistoryEntries(m, t);
                                const latest = entries.length > 0 ? entries[entries.length - 1] : null;
                                return (
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="min-w-0 flex-1 space-y-1">
                                      {t.nextDate && t.status !== 'closed' && (
                                        <span className="inline-block text-[10px] font-bold text-amber-300 bg-amber-950/50 border border-amber-800/50 px-1.5 py-0.5 rounded">
                                          Next: {formatDDMMYYYY(t.nextDate)}
                                        </span>
                                      )}
                                      {latest ? (
                                        <div className="text-[11px] text-slate-300 leading-snug line-clamp-2" title="Click More Info to read full summary">
                                          <span className="text-sky-400 font-semibold mr-1">{formatDDMMYYYY(latest.date)}:</span>
                                          {stripMarkdown(latest.discussion || 'Status updated')}
                                        </div>
                                      ) : !t.nextDate ? (
                                        <span className="text-slate-500 text-[11px]">-</span>
                                      ) : null}
                                    </div>
                                    {entries.length > 0 && (
                                      <button
                                        type="button"
                                        onClick={() => setHistoryTarget({ meeting: m, task: t })}
                                        title="Open full readable summary & history"
                                        className="shrink-0 bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-300 text-[10px] font-bold px-2.5 py-1.5 rounded-md flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                      >
                                        <History size={11} /> More Info ({entries.length})
                                      </button>
                                    )}
                                  </div>
                                );
                              })()}
                            </td>
                            <td className="p-3">
                              <div className="flex items-center gap-1.5">
                                {t.status !== 'closed' ? (
                                  <button onClick={() => openTaskUpdateModal(m, t)} className="bg-amber-500/20 text-amber-300 border border-amber-600/50 px-2 py-1 rounded text-[11px] font-semibold cursor-pointer">Update</button>
                                ) : (
                                  <span className="text-[11px] text-emerald-400 font-semibold">Closed</span>
                                )}
                                <button onClick={() => handleDeleteTaskItem(m.id, t.id)} className="text-red-400 hover:text-red-300 p-1 cursor-pointer"><Trash2 size={13} /></button>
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
        <div className="space-y-4">
          {filteredMeetings.length === 0 ? (
            <div className="bg-[#1e293b] border border-slate-800 rounded-xl p-12 text-center text-slate-400 text-sm">
              No Workspace meetings or tasks yet. Click <strong>Schedule / Assign</strong> to create one.
            </div>
          ) : filteredMeetings.map((m) => {
            const isClosed = m.status === 'closed';
            return (
              <div key={m.id} className="bg-[#1e293b] border border-slate-800 rounded-xl p-4 sm:p-5 space-y-3">
                <div className="flex flex-col lg:flex-row justify-between items-start gap-3 border-b border-slate-800 pb-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full border ${isClosed ? 'bg-emerald-950/60 text-emerald-300 border-emerald-700/60' : m.status === 'follow_up' ? 'bg-amber-950/60 text-amber-300 border-amber-700/60' : 'bg-sky-950/60 text-sky-300 border-sky-700/60'}`}>
                        {isClosed ? 'Goal Achieved (Closed)' : m.status === 'follow_up' ? 'Continuing / Follow-Up' : 'Scheduled'}
                      </span>
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-900 text-slate-300 border border-slate-700">
                        {m.meetingMode || 'Google Meet'}
                      </span>
                      {m.region && (
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-950/60 text-emerald-300 border border-emerald-800/60">
                          {m.region}{m.createdByName ? ` • By ${m.createdByName}` : ''}
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-white">{m.title}</h3>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-300">
                      <span><strong className="text-slate-400">Assigned To:</strong> {m.assignedTo}</span>
                      <span><strong className="text-slate-400">With:</strong> {m.meetingWith}</span>
                      <span className="text-amber-300 font-semibold flex items-center gap-1"><Calendar size={12} /> {formatDDMMYYYY(m.meetingDate)}</span>
                      <span className="text-amber-300 font-semibold flex items-center gap-1"><Clock size={12} /> {m.meetingTime}</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {!isClosed ? (
                      <button onClick={() => setUpdateTarget(m)} className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs px-3 py-1.5 rounded-lg flex items-center gap-1 cursor-pointer">
                        <MessageSquarePlus size={13} /> Update / Close
                      </button>
                    ) : (
                      <button onClick={() => handleReopen(m)} className="bg-slate-800 text-slate-200 text-xs font-semibold px-3 py-1.5 rounded-lg flex items-center gap-1 cursor-pointer">
                        <RotateCcw size={13} /> Reopen
                      </button>
                    )}
                    <button onClick={() => openNotesModal(m)} className="bg-emerald-950/60 hover:bg-emerald-900/70 text-emerald-300 border border-emerald-700/60 text-xs font-semibold px-3 py-1.5 rounded-lg flex items-center gap-1 cursor-pointer">
                      <FileText size={13} /> Notes &amp; Actions
                    </button>
                    <button onClick={() => openReschedule(m)} className="bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 text-xs font-semibold px-3 py-1.5 rounded-lg flex items-center gap-1 cursor-pointer">
                      <Edit3 size={13} /> Reschedule
                    </button>
                    <button onClick={() => handleCopyInvite(m)} className="bg-slate-900 border border-slate-700 text-slate-300 text-xs px-2.5 py-1.5 rounded-lg flex items-center gap-1 cursor-pointer">
                      {copiedId === m.id ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                    </button>
                    <button onClick={() => handleDelete(m.id)} className="bg-red-950/40 hover:bg-red-600 text-red-400 hover:text-white border border-red-900/40 p-1.5 rounded-lg cursor-pointer">
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                {m.meetLink && (
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900/60 border border-slate-800 rounded-lg px-3 py-2 text-xs">
                    <a href={m.meetLink} target="_blank" rel="noreferrer" className="text-emerald-400 font-mono truncate hover:underline">{m.meetLink}</a>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <a href={buildWhatsAppShareUrl(m)} target="_blank" rel="noreferrer" className="bg-green-700 hover:bg-green-600 text-white text-[11px] font-bold px-2.5 py-1 rounded flex items-center gap-1">
                        <Share2 size={11} /> WhatsApp
                      </a>
                      <a href={buildGoogleCalendarUrl(m)} target="_blank" rel="noreferrer" className="bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-[11px] font-semibold px-2.5 py-1 rounded flex items-center gap-1">
                        <Calendar size={11} /> Google Calendar
                      </a>
                      <a href={m.meetLink} target="_blank" rel="noreferrer" className="bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold px-2.5 py-1 rounded flex items-center gap-1">
                        <ExternalLink size={11} /> Join Meet
                      </a>
                    </div>
                  </div>
                )}

                {/* Numbered Task Items */}
                <div className="space-y-1.5">
                  {(m.taskItems || []).map((t: any, idx: number) => {
                    const badge = getTaskBadge(t.status);
                    const entries = getTaskHistoryEntries(m, t);
                    return (
                      <div key={t.id} className="bg-slate-900/40 border border-slate-800/80 rounded-lg px-3 py-2 space-y-1.5 text-xs">
                        <div className="flex flex-wrap justify-between items-center gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-slate-500">{idx + 1}.</span>
                            <span className="text-white font-medium">{t.title}</span>
                            <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${badge.cls}`}>{badge.label}</span>
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-slate-400">
                            <span>{t.frequency || formatDDMMYYYY(t.followUpDate)}</span>
                            {entries.length > 0 && (
                              <button onClick={() => setHistoryTarget({ meeting: m, task: t })} className="bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-300 px-2 py-0.5 rounded font-semibold flex items-center gap-1 cursor-pointer">
                                <History size={11} /> More Info ({entries.length})
                              </button>
                            )}
                            {t.status !== 'closed' ? (
                              <button onClick={() => openTaskUpdateModal(m, t)} className="text-amber-300 hover:underline font-semibold cursor-pointer">Update</button>
                            ) : (
                              <span className="text-emerald-400 font-semibold">Closed</span>
                            )}
                          </div>
                        </div>
                        {(() => {
                          const latest = entries.length > 0 ? entries[entries.length - 1] : null;
                          if (!latest && !(t.nextDate && t.status !== 'closed')) return null;
                          return (
                            <div
                              onClick={() => entries.length > 0 && setHistoryTarget({ meeting: m, task: t })}
                              className={`bg-slate-950/70 border border-slate-800/80 rounded px-2.5 py-1.5 flex items-center justify-between gap-2 ${entries.length > 0 ? 'cursor-pointer hover:border-sky-500/40' : ''}`}
                              title={entries.length > 0 ? 'Click to read full remarks & history' : ''}
                            >
                              <div className="min-w-0 flex-1 text-[11px] text-slate-300 leading-snug line-clamp-2">
                                {t.nextDate && t.status !== 'closed' && (
                                  <span className="inline-block text-[10px] font-bold text-amber-300 bg-amber-950/50 border border-amber-800/50 px-1.5 py-0.5 rounded mr-2">
                                    Next: {formatDDMMYYYY(t.nextDate)}
                                  </span>
                                )}
                                {latest && (
                                  <>
                                    <span className="text-amber-300 font-bold mr-1.5">{formatDDMMYYYY(latest.date)}</span>
                                    {latest.author && <span className="text-slate-400 mr-1.5">({latest.author}):</span>}
                                    <span>{stripMarkdown(latest.discussion || 'Status updated')}</span>
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    );
                  })}
                </div>

                {m.updatesLog?.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <h4 className="text-[10px] font-bold uppercase text-slate-400">Discussion &amp; Progression Log ({m.updatesLog.length})</h4>
                    <div className="space-y-1.5 max-h-44 overflow-y-auto">
                      {m.updatesLog.map((log: any) => (
                        <div key={log.id} className="bg-slate-900/40 border border-slate-800 rounded-lg p-2.5 text-xs">
                          <div className="flex justify-between text-[10px] text-slate-400 mb-0.5">
                            <span className="font-bold text-white">{log.author} ({log.actionType})</span>
                            <span>{new Date(log.timestamp).toLocaleString('en-IN')}</span>
                          </div>
                          <p className="text-slate-300 whitespace-pre-line">{log.discussion}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* CREATE MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-start justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-[#1e293b] border border-slate-700 rounded-xl w-full max-w-2xl p-4 sm:p-5 space-y-3 shadow-2xl my-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <Video size={18} className="text-amber-400" /> Schedule Meeting &amp; Assign Tasks
              </h3>
              <button onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-white cursor-pointer"><X size={20} /></button>
            </div>

            <form onSubmit={handleCreateSubmit} noValidate className="space-y-3.5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="md:col-span-2 space-y-1">
                  <label className="text-[11px] font-bold text-slate-400 uppercase">Meeting / Assignment Title *</label>
                  <input value={newForm.title} onChange={(e) => setNewForm({ ...newForm, title: e.target.value })} placeholder="e.g. Monthly Field Review & Collection Follow-up" className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white" />
                </div>

                {/* Mode selector preserving Google Meet, Concall, Only Mail */}
                <div className="md:col-span-2 grid grid-cols-3 gap-2">
                  {(['Google Meet', 'Concall', 'Only Mail'] as const).map((mode) => (
                    <button key={mode} type="button" onClick={() => setNewForm({ ...newForm, meetingMode: mode })} className={`py-2 px-2 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${newForm.meetingMode === mode ? 'bg-emerald-600/20 border-emerald-500 text-white' : 'bg-slate-900 border-slate-700 text-slate-400'}`}>
                      {mode === 'Google Meet' ? <Video size={13} /> : mode === 'Concall' ? <PhoneCall size={13} /> : <Mail size={13} />} {mode}
                    </button>
                  ))}
                </div>

                {/* Auto-filled Assigned By / Assignee from Portal Login */}
                <div className="md:col-span-2 bg-slate-900/60 border border-slate-800 rounded-lg px-3 py-2 flex flex-wrap justify-between items-center gap-2 text-xs">
                  <span><strong className="text-slate-400 uppercase text-[10px]">Assigned By:</strong> <span className="text-white font-semibold">{newForm.assignedTo || loggedInUser.name}</span></span>
                  { (newForm.assignedToEmail || loggedInUser.email) && (
                    <span className="text-emerald-300 font-mono text-[11px]">{newForm.assignedToEmail || loggedInUser.email}</span>
                  )}
                </div>

                {/* Inline Search & Multi-select Participants (Individual or All) */}
                <div className="md:col-span-2 relative space-y-1.5">
                  <div className="flex justify-between items-center">
                    <label className="text-[11px] font-bold text-amber-400 uppercase">Select Participants / Employees (Individual or All)</label>
                    {selectedUserIds.length > 0 && (
                      <span className="text-[10px] font-bold text-emerald-300">{selectedUserIds.length} selected</span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      value={userSearch}
                      onFocus={() => setUserDropdownOpen(true)}
                      onChange={(e) => { setUserSearch(e.target.value); setUserDropdownOpen(true); }}
                      placeholder="Type name or email to search & tick participants..."
                      className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                    />
                    <button type="button" onClick={toggleSelectAllUsers} className="bg-slate-800 hover:bg-slate-700 border border-slate-600 text-amber-300 text-[11px] font-bold px-2.5 py-2 rounded-lg cursor-pointer whitespace-nowrap">
                      {filteredUsers.length > 0 && filteredUsers.every((u) => selectedUserIds.includes(getUserKey(u))) ? 'Clear All' : 'Select All'}
                    </button>
                    {userDropdownOpen && (
                      <button type="button" onClick={() => setUserDropdownOpen(false)} className="bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold px-3 py-2 rounded-lg cursor-pointer whitespace-nowrap">
                        Done
                      </button>
                    )}
                  </div>
                  {userDropdownOpen && (
                    <div className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 max-h-40 overflow-y-auto shadow-xl space-y-1">
                      {filteredUsers.length === 0 ? (
                        <div className="text-xs text-slate-500 px-2 py-1">No matching employees</div>
                      ) : filteredUsers.map((u) => {
                        const uid = getUserKey(u);
                        const checked = selectedUserIds.includes(uid);
                        return (
                          <label key={uid} className="flex items-center gap-2 px-2 py-1 rounded hover:bg-slate-800 text-xs cursor-pointer">
                            <input type="checkbox" checked={checked} onChange={() => toggleUserSelection(u)} />
                            <span className="text-white font-medium">{getUserDisplayName(u)}</span>
                            <span className="text-slate-400 text-[11px] truncate">{u.email}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-400 uppercase">Participant Name(s)</label>
                  <input value={newForm.meetingWith} onChange={(e) => setNewForm({ ...newForm, meetingWith: e.target.value })} placeholder="Selected participants..." className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white" />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-400 uppercase">Participant Email(s)</label>
                  <input value={newForm.meetingWithEmail} onChange={(e) => setNewForm({ ...newForm, meetingWithEmail: e.target.value })} placeholder="Auto-filled participant emails..." className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white" />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-400 uppercase">Assigned Date (Auto)</label>
                  <input type="date" value={todayStr} readOnly className="w-full bg-slate-900/60 border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-slate-300 cursor-not-allowed" title="Automatically set to today's date" />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-400 uppercase">Meeting Time *</label>
                  <input type="time" value={newForm.meetingTime} onChange={(e) => setNewForm({ ...newForm, meetingTime: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white" />
                </div>

                {/* Tasks Assigned */}
                <div className="md:col-span-2 space-y-2 bg-slate-900/50 border border-slate-800 p-3 rounded-lg">
                  <div className="flex flex-wrap justify-between items-center gap-2">
                    <label className="text-[11px] font-bold text-amber-400 uppercase">Tasks Assigned (1, 2, 3...)</label>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-slate-400">Apply Follow-Up Dt to all:</span>
                      <input
                        type="date"
                        title="Set Follow-Up Date for all task rows"
                        onChange={(e) => {
                          const val = e.target.value;
                          if (!val) return;
                          setNewForm({ ...newForm, taskItems: newForm.taskItems.map((t) => ({ ...t, followUpDate: val })) });
                        }}
                        className="bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-[11px] text-amber-300"
                      />
                      <button type="button" onClick={() => setNewForm({ ...newForm, taskItems: [...newForm.taskItems, { title: '', followUpDate: '', frequency: '' }] })} className="text-[11px] text-emerald-400 hover:underline font-semibold cursor-pointer">+ Add Task Row</button>
                    </div>
                  </div>
                  <div className="hidden sm:grid grid-cols-12 gap-2 text-[10px] font-bold uppercase text-slate-400 px-0.5">
                    <span className="col-span-1">#</span>
                    <span className="col-span-5">Task Description</span>
                    <span className="col-span-3 text-amber-300">Follow-Up Date</span>
                    <span className="col-span-2">Freq</span>
                  </div>
                  {newForm.taskItems.map((item, idx) => (
                    <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                      <span className="sm:col-span-1 text-xs font-mono text-slate-400">{idx + 1}.</span>
                      <input value={item.title} onChange={(e) => { const u = [...newForm.taskItems]; u[idx].title = e.target.value; setNewForm({ ...newForm, taskItems: u }); }} placeholder="Task description..." className="sm:col-span-5 bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-white" />
                      <input type="date" value={item.followUpDate} onChange={(e) => { const u = [...newForm.taskItems]; u[idx].followUpDate = e.target.value; setNewForm({ ...newForm, taskItems: u }); }} className="sm:col-span-3 bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-xs text-white" />
                      <select
                        value={item.frequency}
                        onChange={(e) => { const u = [...newForm.taskItems]; u[idx].frequency = e.target.value; setNewForm({ ...newForm, taskItems: u }); }}
                        className="sm:col-span-2 bg-slate-950 border border-slate-700 rounded px-2 py-1.5 text-xs text-white"
                      >
                        <option value="">Once</option>
                        <option value="Daily">Daily</option>
                        <option value="Weekly">Weekly</option>
                        <option value="Bi-Weekly">Bi-Weekly</option>
                        <option value="Monthly">Monthly</option>
                      </select>
                      {newForm.taskItems.length > 1 && (
                        <button type="button" onClick={() => setNewForm({ ...newForm, taskItems: newForm.taskItems.filter((_, i) => i !== idx) })} className="sm:col-span-1 text-red-400 cursor-pointer flex justify-center"><Trash2 size={13} /></button>
                      )}
                    </div>
                  ))}
                </div>

                {newForm.meetingMode === 'Google Meet' && (
                  <div className="md:col-span-2 space-y-2 bg-slate-900/50 border border-slate-800 p-3 rounded-lg">
                    <div className="flex flex-wrap justify-between items-center gap-2">
                      <label className="text-[11px] font-bold text-slate-300 uppercase">Google Meet Link (Saved Default)</label>
                      <div className="flex items-center gap-2">
                        <button type="button" onClick={handleSaveDefaultMeetLink} disabled={savingDefaultLink} className="bg-slate-800 hover:bg-slate-700 border border-slate-600 text-emerald-300 text-[11px] font-bold px-2.5 py-1 rounded cursor-pointer">
                          {savingDefaultLink ? 'Saving...' : savedLinkNotice ? '✓ Saved' : 'Save as Default'}
                        </button>
                        <a href="https://meet.google.com/new" target="_blank" rel="noreferrer" className="bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold px-2.5 py-1 rounded flex items-center gap-1">
                          <Video size={12} /> Create Instant Meet
                        </a>
                      </div>
                    </div>
                    <input value={newForm.meetLink} onChange={(e) => setNewForm({ ...newForm, meetLink: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-emerald-300 font-mono" />
                  </div>
                )}

                <div className="md:col-span-2 flex items-center gap-2">
                  <input id="xla-send-invite" type="checkbox" checked={newForm.sendInvite} onChange={(e) => setNewForm({ ...newForm, sendInvite: e.target.checked })} />
                  <label htmlFor="xla-send-invite" className="text-xs text-slate-300 cursor-pointer">Forward Google Meet link &amp; assigned tasks via Email immediately</label>
                </div>
              </div>

              {createError && <div className="bg-red-950/60 border border-red-800 text-red-200 px-3 py-2 rounded-lg text-xs">{createError}</div>}

              <div className="flex justify-end gap-2 border-t border-slate-800 pt-3">
                <button type="button" onClick={() => setShowCreateModal(false)} className="px-4 py-2 text-xs text-slate-400 cursor-pointer">Cancel</button>
                <button type="submit" disabled={savingNew} className="bg-emerald-600 hover:bg-emerald-500 text-white px-5 py-2 rounded-lg text-xs font-bold uppercase cursor-pointer">
                  {savingNew ? 'Saving...' : 'Save Meeting & Tasks'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TASK UPDATE MODAL */}
      {taskUpdateTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-start justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-[#1e293b] border border-slate-700 rounded-xl w-full max-w-xl p-4 sm:p-6 space-y-4 shadow-2xl my-auto">
            <div className="flex justify-between items-center border-b border-slate-800 pb-2.5">
              <div>
                <span className="text-[10px] font-bold uppercase text-amber-400">Task Flow Update</span>
                <h3 className="text-base font-bold text-white">{taskUpdateTarget.task.title}</h3>
              </div>
              <button onClick={() => setTaskUpdateTarget(null)} className="text-slate-400 hover:text-white cursor-pointer"><X size={18} /></button>
            </div>
            <form onSubmit={handleTaskUpdateSubmit} className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { key: 'scheduled', label: 'Scheduled' },
                  { key: 'continuing', label: 'Continuing' },
                  { key: 'postponed', label: 'Postponed' },
                  { key: 'closed', label: 'Complete & Closed' },
                ].map((opt) => (
                  <button key={opt.key} type="button" onClick={() => setTaskUpdateForm({ ...taskUpdateForm, status: opt.key })} className={`py-2 px-2 rounded-lg border text-[11px] font-bold cursor-pointer ${taskUpdateForm.status === opt.key ? 'bg-emerald-600/20 border-emerald-500 text-white' : 'bg-slate-900 border-slate-700 text-slate-400'}`}>{opt.label}</button>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div><label className="text-[10px] font-bold text-slate-400 uppercase">Follow Up Dt</label><input type="date" value={taskUpdateForm.followUpDate} onChange={(e) => setTaskUpdateForm({ ...taskUpdateForm, followUpDate: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-xs text-white mt-1" /></div>
                <div><label className="text-[10px] font-bold text-slate-400 uppercase">Freq</label><input value={taskUpdateForm.frequency} onChange={(e) => setTaskUpdateForm({ ...taskUpdateForm, frequency: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-xs text-white mt-1" /></div>
                <div><label className="text-[10px] font-bold text-amber-400 uppercase">Next Dt</label><input type="date" value={taskUpdateForm.nextDate} onChange={(e) => setTaskUpdateForm({ ...taskUpdateForm, nextDate: e.target.value })} className="w-full bg-slate-900 border border-amber-700/60 rounded px-2 py-1.5 text-xs text-white mt-1" /></div>
              </div>
              <textarea rows={3} value={taskUpdateForm.discussion} onChange={(e) => setTaskUpdateForm({ ...taskUpdateForm, discussion: e.target.value })} placeholder="Discussion / Accomplishment Note..." className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white" />
              <div className="flex items-center gap-2">
                <input id="xla-task-email" type="checkbox" checked={taskUpdateForm.sendEmail} onChange={(e) => setTaskUpdateForm({ ...taskUpdateForm, sendEmail: e.target.checked })} />
                <label htmlFor="xla-task-email" className="text-xs text-slate-300 cursor-pointer">Email update to participants</label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setTaskUpdateTarget(null)} className="px-4 py-2 text-xs text-slate-400 cursor-pointer">Cancel</button>
                <button type="submit" disabled={savingTaskUpdate} className="bg-emerald-600 text-white px-5 py-2 rounded-lg text-xs font-bold uppercase cursor-pointer">{savingTaskUpdate ? 'Saving...' : 'Save Task Update'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TASK VERTICAL ACTIVITY HISTORY MODAL */}
      {historyTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-start justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-[#1e293b] border border-slate-700 rounded-2xl w-full max-w-4xl p-5 sm:p-7 space-y-4 shadow-2xl my-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-800 pb-2.5">
              <div>
                <span className="text-[10px] font-bold uppercase text-sky-400">Complete Task Activity &amp; Discussion Log</span>
                <h3 className="text-sm sm:text-base font-bold text-white">{historyTarget.task.title}</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {historyTarget.meeting.title} • Follow-Up: {formatDDMMYYYY(historyTarget.task.followUpDate || historyTarget.meeting.meetingDate)}
                  {historyTarget.task.nextDate && historyTarget.task.status !== 'closed' && (
                    <span className="ml-2 text-amber-300 font-semibold">• Next Follow-Up: {formatDDMMYYYY(historyTarget.task.nextDate)}</span>
                  )}
                </p>
              </div>
              <button onClick={() => setHistoryTarget(null)} className="text-slate-400 hover:text-white cursor-pointer"><X size={18} /></button>
            </div>
            <div className="space-y-2.5">
              {(() => {
                const entries = getTaskHistoryEntries(historyTarget.meeting, historyTarget.task);
                if (entries.length === 0) {
                  return <p className="text-xs text-slate-400 py-6 text-center">No discussions recorded yet for this task.</p>;
                }
                return entries.map((h: any, idx: number) => {
                  const st = getTaskBadge(h.status || 'continuing');
                  return (
                    <div key={h.id || idx} className="bg-slate-900/80 border border-slate-800 rounded-lg p-3 space-y-1">
                      <div className="flex flex-wrap justify-between items-center gap-2">
                        <span className="text-xs font-bold text-amber-300">
                          #{idx + 1} • {formatDDMMYYYY(h.date)}
                        </span>
                        <div className="flex items-center gap-2">
                          {h.author && <span className="text-[10px] text-slate-400">By {h.author}</span>}
                          <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${st.cls}`}>{st.label}</span>
                        </div>
                      </div>
                      <div className="text-sm text-slate-200 leading-relaxed space-y-1.5 pt-1">
                        {formatReadableLines(h.discussion || 'Status updated').map((line, lIdx) => (
                          <p key={lIdx} className="whitespace-pre-line">
                            {line.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1')}
                          </p>
                        ))}
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-800 pt-3">
              {historyTarget.task.status !== 'closed' && (
                <button
                  type="button"
                  onClick={() => {
                    const target = historyTarget;
                    setHistoryTarget(null);
                    openTaskUpdateModal(target.meeting, target.task);
                  }}
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                >
                  + Add New Update
                </button>
              )}
              <button type="button" onClick={() => setHistoryTarget(null)} className="bg-slate-800 text-slate-200 px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer">Close</button>
            </div>
          </div>
        </div>
      )}

      {/* DISCUSSION UPDATE MODAL */}
      {updateTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-start justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-[#1e293b] border border-slate-700 rounded-xl w-full max-w-xl p-4 sm:p-6 space-y-4 shadow-2xl my-auto">
            <div className="flex justify-between items-center border-b border-slate-800 pb-2.5">
              <h3 className="text-base font-bold text-white">Update Discussion — {updateTarget.title}</h3>
              <button onClick={() => setUpdateTarget(null)} className="text-slate-400 hover:text-white cursor-pointer"><X size={18} /></button>
            </div>
            <form onSubmit={handleDiscussionSubmit} className="space-y-3">
              <textarea required rows={3} value={updateForm.discussion} onChange={(e) => setUpdateForm({ ...updateForm, discussion: e.target.value })} placeholder="Discussion summary..." className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white" />
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setUpdateForm({ ...updateForm, outcome: 'continue' })} className={`py-2 rounded-lg border text-xs font-bold cursor-pointer ${updateForm.outcome === 'continue' ? 'bg-amber-950/50 border-amber-500 text-amber-300' : 'bg-slate-900 border-slate-700 text-slate-400'}`}>Assign Follow-Up Task</button>
                <button type="button" onClick={() => setUpdateForm({ ...updateForm, outcome: 'close' })} className={`py-2 rounded-lg border text-xs font-bold cursor-pointer ${updateForm.outcome === 'close' ? 'bg-emerald-950/60 border-emerald-500 text-emerald-300' : 'bg-slate-900 border-slate-700 text-slate-400'}`}>Goal Achieved — Close</button>
              </div>
              {updateForm.outcome === 'continue' && (
                <div className="grid grid-cols-3 gap-2">
                  <input value={updateForm.nextTask} onChange={(e) => setUpdateForm({ ...updateForm, nextTask: e.target.value })} placeholder="Next Follow-Up Task (optional)" className="col-span-2 bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white" />
                  <input type="date" value={updateForm.nextDate} onChange={(e) => setUpdateForm({ ...updateForm, nextDate: e.target.value })} className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-2 text-xs text-white" />
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setUpdateTarget(null)} className="px-4 py-2 text-xs text-slate-400 cursor-pointer">Cancel</button>
                <button type="submit" disabled={savingUpdate} className="bg-emerald-600 text-white px-5 py-2 rounded-lg text-xs font-bold uppercase cursor-pointer">{savingUpdate ? 'Saving...' : 'Save Update'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RESCHEDULE MODAL */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-start justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-[#1e293b] border border-slate-700 rounded-xl w-full max-w-lg p-4 sm:p-6 space-y-4 shadow-2xl my-auto">
            <div className="flex justify-between items-center border-b border-slate-800 pb-2.5">
              <h3 className="text-base font-bold text-white">Reschedule &amp; Forward</h3>
              <button onClick={() => setRescheduleTarget(null)} className="text-slate-400 hover:text-white cursor-pointer"><X size={18} /></button>
            </div>
            <form onSubmit={handleRescheduleSubmit} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div><label className="text-[11px] font-bold text-slate-400 uppercase">New Date</label><input type="date" required value={rescheduleForm.meetingDate} onChange={(e) => setRescheduleForm({ ...rescheduleForm, meetingDate: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white mt-1" /></div>
                <div><label className="text-[11px] font-bold text-slate-400 uppercase">New Time</label><input type="time" required value={rescheduleForm.meetingTime} onChange={(e) => setRescheduleForm({ ...rescheduleForm, meetingTime: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white mt-1" /></div>
              </div>
              <div><label className="text-[11px] font-bold text-slate-400 uppercase">Google Meet Link</label><input value={rescheduleForm.meetLink} onChange={(e) => setRescheduleForm({ ...rescheduleForm, meetLink: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-emerald-300 font-mono mt-1" /></div>
              <div><label className="text-[11px] font-bold text-slate-400 uppercase">Extra Emails</label><input value={rescheduleForm.extraEmails} onChange={(e) => setRescheduleForm({ ...rescheduleForm, extraEmails: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white mt-1" /></div>
              <div className="flex justify-end gap-2 border-t border-slate-800 pt-3">
                <button type="button" onClick={() => setRescheduleTarget(null)} className="px-3.5 py-2 text-xs text-slate-400 cursor-pointer">Cancel</button>
                <button type="submit" disabled={savingReschedule} className="bg-emerald-600 text-white px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"><Send size={13} /> {savingReschedule ? 'Saving...' : 'Save & Forward'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* NOTES & ACTION ITEMS MODAL */}
      {notesTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-start justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-[#1e293b] border border-slate-700 rounded-xl w-full max-w-2xl p-4 sm:p-5 space-y-3.5 shadow-2xl my-auto">
            <div className="flex justify-between items-center border-b border-slate-800 pb-2.5">
              <div>
                <span className="text-[10px] font-bold uppercase text-emerald-400">Built-In Meeting Notes &amp; Action Extractor</span>
                <h3 className="text-sm sm:text-base font-bold text-white">{notesTarget.title}</h3>
              </div>
              <button onClick={() => { stopVoiceCapture(); setNotesTarget(null); }} className="text-slate-400 hover:text-white cursor-pointer"><X size={18} /></button>
            </div>
            <form onSubmit={handleSaveNotes} className="space-y-3">
              <div className="flex flex-wrap justify-between items-center gap-2">
                <label className="text-[11px] font-bold text-slate-300 uppercase">Dictate or Paste Notes / Transcript</label>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={toggleVoiceCapture} className={`text-[11px] font-bold px-2.5 py-1 rounded flex items-center gap-1 cursor-pointer ${isListening ? 'bg-red-600 text-white animate-pulse' : 'bg-slate-800 text-emerald-300 border border-slate-600'}`}>
                    {isListening ? <><MicOff size={12} /> Stop Mic</> : <><Mic size={12} /> Start Live Mic</>}
                  </button>
                  <button type="button" onClick={handleExtractNotes} disabled={extractingNotes} className="bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold px-2.5 py-1 rounded flex items-center gap-1 cursor-pointer">
                    <Sparkles size={12} /> {extractingNotes ? 'Extracting...' : 'Extract Summary & Tasks'}
                  </button>
                </div>
              </div>
              <textarea rows={4} value={notesRaw} onChange={(e) => setNotesRaw(e.target.value)} placeholder="Click 'Start Live Mic' or paste notes/action items..." className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white" />
              {(notesSummary || notesActionItems.length > 0) && (
                <div className="space-y-2 bg-slate-900/60 border border-slate-800 rounded-lg p-3">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase">Summary</label>
                    <textarea rows={2} value={notesSummary} onChange={(e) => setNotesSummary(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-xs text-slate-200 mt-1" />
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex justify-between items-center">
                      <label className="text-[10px] font-bold text-amber-400 uppercase">Extracted Action Items</label>
                      <button type="button" onClick={() => setNotesActionItems([...notesActionItems, { selected: true, title: '', followUpDate: notesTarget.meetingDate || todayStr, frequency: '' }])} className="text-[11px] text-emerald-400 hover:underline font-semibold cursor-pointer">+ Add Row</button>
                    </div>
                    {notesActionItems.map((item, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                        <input type="checkbox" checked={item.selected !== false} onChange={(e) => { const u = [...notesActionItems]; u[idx].selected = e.target.checked; setNotesActionItems(u); }} className="col-span-1" />
                        <input value={item.title} onChange={(e) => { const u = [...notesActionItems]; u[idx].title = e.target.value; setNotesActionItems(u); }} className="col-span-6 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-white" />
                        <input type="date" value={item.followUpDate || ''} onChange={(e) => { const u = [...notesActionItems]; u[idx].followUpDate = e.target.value; setNotesActionItems(u); }} className="col-span-3 bg-slate-950 border border-slate-700 rounded px-1.5 py-1 text-[11px] text-white" />
                        <input value={item.frequency || ''} onChange={(e) => { const u = [...notesActionItems]; u[idx].frequency = e.target.value; setNotesActionItems(u); }} placeholder="Weekly" className="col-span-2 bg-slate-950 border border-slate-700 rounded px-1.5 py-1 text-[11px] text-white" />
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div className="flex items-center gap-2">
                <input id="xla-notes-email" type="checkbox" checked={notesSendEmail} onChange={(e) => setNotesSendEmail(e.target.checked)} />
                <label htmlFor="xla-notes-email" className="text-xs text-slate-300 cursor-pointer">Email summary &amp; added tasks to participants</label>
              </div>
              {notesError && <div className="bg-red-950/60 border border-red-800 text-red-200 px-3 py-2 rounded-lg text-xs">{notesError}</div>}
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button type="button" onClick={() => { stopVoiceCapture(); setNotesTarget(null); }} className="px-3.5 py-1.5 text-xs text-slate-400 cursor-pointer">Cancel</button>
                <button type="submit" disabled={savingNotes} className="bg-emerald-600 text-white px-4 py-1.5 rounded-lg text-xs font-bold uppercase cursor-pointer">{savingNotes ? 'Saving...' : 'Save Notes & Add Tasks'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
