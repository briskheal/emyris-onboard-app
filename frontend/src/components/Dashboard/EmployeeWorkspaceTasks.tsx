import React, { useEffect, useState } from 'react';
import api from '../../api/client';
import { Calendar, Clock, Video, CheckCircle2, RefreshCw, X } from 'lucide-react';

interface EmployeeWorkspaceTasksProps {
  applicant: any;
}

function statusPillStyle(status: string) {
  switch (status) {
    case 'closed':
      return { background: 'rgba(16, 185, 129, 0.16)', color: '#6ee7b7', border: '1px solid rgba(16, 185, 129, 0.45)', label: 'Complete & Closed' };
    case 'postponed':
      return { background: 'rgba(249, 115, 22, 0.16)', color: '#fdba74', border: '1px solid rgba(249, 115, 22, 0.45)', label: 'Postponed' };
    case 'continuing':
      return { background: 'rgba(245, 158, 11, 0.16)', color: '#fcd34d', border: '1px solid rgba(245, 158, 11, 0.45)', label: 'Continuing' };
    default:
      return { background: 'rgba(14, 165, 233, 0.16)', color: '#7dd3fc', border: '1px solid rgba(14, 165, 233, 0.45)', label: 'Scheduled' };
  }
}

const EmployeeWorkspaceTasks: React.FC<EmployeeWorkspaceTasksProps> = ({ applicant }) => {
  const [meetings, setMeetings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<{ meeting: any; task: any } | null>(null);
  const [form, setForm] = useState({
    status: 'continuing',
    nextDate: '',
    discussion: '',
    sendEmail: true,
  });
  const [saving, setSaving] = useState(false);

  const loadTasks = async () => {
    setLoading(true);
    try {
      const res = await api.get('/applicant/workspace-tasks', {
        params: {
          email: applicant?.email || '',
          name: applicant?.fullName || '',
          empCode: applicant?.empCode || '',
        },
      });
      if (res.data?.success) {
        const sorted = [...(res.data.meetings || [])].sort((a: any, b: any) => {
          const dA = String(a.meetingDate || '');
          const dB = String(b.meetingDate || '');
          if (dB !== dA) return dB.localeCompare(dA);
          return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
        });
        setMeetings(sorted);
      }
    } catch (e) {
      console.error('Failed to load assigned tasks:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTasks();
  }, [applicant?.email]);

  const openUpdate = (meeting: any, task: any) => {
    setEditing({ meeting, task });
    setForm({
      status: task.status || 'continuing',
      nextDate: task.nextDate || '',
      discussion: task.discussion || '',
      sendEmail: true,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    try {
      setSaving(true);
      const res = await api.put(`/applicant/workspace-tasks/${editing.meeting.id}`, {
        taskId: editing.task.id,
        email: applicant?.email || '',
        name: applicant?.fullName || '',
        empCode: applicant?.empCode || '',
        author: applicant?.fullName || applicant?.email || 'Employee',
        ...form,
      });
      if (res.data?.meeting) {
        setMeetings((prev) => prev.map((m) => (m.id === editing.meeting.id ? res.data.meeting : m)));
      }
      setEditing(null);
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to update task');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="dash-card"
      style={{
        background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.95), rgba(30, 41, 59, 0.95))',
        border: '1px solid rgba(16, 185, 129, 0.35)',
        borderRadius: '16px',
        padding: '1.5rem',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderBottom: '1px solid var(--glass-border)',
          paddingBottom: '0.9rem',
          marginBottom: '1.1rem',
          flexWrap: 'wrap',
          gap: '0.75rem',
        }}
      >
        <div>
          <span
            style={{
              background: '#059669',
              color: '#fff',
              fontSize: '0.7rem',
              fontWeight: 800,
              padding: '3px 10px',
              borderRadius: '20px',
              textTransform: 'uppercase',
              letterSpacing: '0.5px',
            }}
          >
            Workspace • My Assigned Tasks
          </span>
          <h2 style={{ margin: '6px 0 0', color: '#f8fafc', fontSize: '1.25rem' }}>
            Assigned Meetings &amp; Tasks ({meetings.length})
          </h2>
        </div>
        <button
          type="button"
          onClick={loadTasks}
          className="btn btn-sm btn-outline"
          style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
        >
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {loading ? (
        <p style={{ color: '#94a3b8', fontSize: '0.9rem' }}>Loading your assigned tasks...</p>
      ) : meetings.length === 0 ? (
        <p style={{ color: '#94a3b8', fontSize: '0.9rem' }}>
          No tasks or meetings are assigned to you right now.
        </p>
      ) : (
        <div style={{ display: 'grid', gap: '1rem' }}>
          {meetings.map((m) => (
            <div
              key={m.id}
              style={{
                background: 'rgba(255, 255, 255, 0.03)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '12px',
                padding: '1rem',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.75rem' }}>
                <div>
                  <h3 style={{ margin: 0, color: '#fff', fontSize: '1rem' }}>{m.title}</h3>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', fontSize: '0.8rem', color: '#cbd5e1', marginTop: '4px' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#fcd34d' }}>
                      <Calendar size={13} /> {m.meetingDate}
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#fcd34d' }}>
                      <Clock size={13} /> {m.meetingTime}
                    </span>
                    <span>With: {m.meetingWith}</span>
                  </div>
                </div>
                {m.meetLink && (
                  <a
                    href={m.meetLink}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-sm btn-primary"
                    style={{ background: '#059669', border: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px', textDecoration: 'none' }}
                  >
                    <Video size={13} /> Join Google Meet
                  </a>
                )}
              </div>

              <div style={{ display: 'grid', gap: '0.5rem' }}>
                {(m.taskItems || []).map((t: any, idx: number) => {
                  const st = statusPillStyle(t.status);
                  return (
                    <div
                      key={t.id}
                      style={{
                        background: 'rgba(15, 23, 42, 0.65)',
                        border: '1px solid rgba(255, 255, 255, 0.08)',
                        borderRadius: '8px',
                        padding: '0.65rem 0.85rem',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '0.6rem',
                      }}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <span style={{ color: '#94a3b8', fontSize: '0.8rem' }}>{idx + 1}.</span>
                          <strong style={{ color: '#f8fafc', fontSize: '0.88rem' }}>{t.title}</strong>
                          <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', background: st.background, color: st.color, border: st.border }}>
                            {st.label}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.76rem', color: '#94a3b8' }}>
                          Due: {t.nextDate || t.followUpDate} {t.frequency ? `• ${t.frequency}` : ''}
                          {t.discussion ? ` • Note: ${t.discussion}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => openUpdate(m, t)}
                        className="btn btn-sm"
                        style={{ background: '#f59e0b', color: '#0f172a', fontWeight: 700, border: 'none', padding: '5px 12px', borderRadius: '6px', cursor: 'pointer' }}
                      >
                        Update Task
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            background: 'rgba(0, 0, 0, 0.72)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
          }}
        >
          <div
            style={{
              background: '#1e293b',
              border: '1px solid #334155',
              borderRadius: '14px',
              width: '100%',
              maxWidth: '480px',
              padding: '1.25rem',
              color: '#f8fafc',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem', borderBottom: '1px solid #334155', paddingBottom: '0.6rem' }}>
              <div>
                <div style={{ fontSize: '0.7rem', color: '#fbbf24', fontWeight: 700, textTransform: 'uppercase' }}>Update Assigned Task</div>
                <h3 style={{ margin: '2px 0 0', fontSize: '1rem' }}>{editing.task.title}</h3>
              </div>
              <button type="button" onClick={() => setEditing(null)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSave} style={{ display: 'grid', gap: '0.85rem' }}>
              <div>
                <label style={{ fontSize: '0.75rem', color: '#94a3b8', display: 'block', marginBottom: '6px' }}>Status</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                  {[
                    { key: 'continuing', label: 'Continuing' },
                    { key: 'postponed', label: 'Postponed' },
                    { key: 'closed', label: 'Complete & Closed' },
                  ].map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setForm({ ...form, status: opt.key })}
                      style={{
                        padding: '8px 6px',
                        borderRadius: '8px',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        border: form.status === opt.key ? '1px solid #10b981' : '1px solid #334155',
                        background: form.status === opt.key ? 'rgba(16, 185, 129, 0.2)' : '#0f172a',
                        color: '#fff',
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label style={{ fontSize: '0.75rem', color: '#94a3b8', display: 'block', marginBottom: '4px' }}>Next Follow-Up Date (if continuing/postponed)</label>
                <input
                  type="date"
                  value={form.nextDate}
                  onChange={(e) => setForm({ ...form, nextDate: e.target.value })}
                  style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #334155', background: '#0f172a', color: '#fff', fontSize: '0.85rem' }}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.75rem', color: '#94a3b8', display: 'block', marginBottom: '4px' }}>Task Update / Accomplishment Note *</label>
                <textarea
                  required
                  rows={3}
                  value={form.discussion}
                  onChange={(e) => setForm({ ...form, discussion: e.target.value })}
                  placeholder="Write what you completed or next steps..."
                  style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #334155', background: '#0f172a', color: '#fff', fontSize: '0.85rem' }}
                />
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem', color: '#cbd5e1', cursor: 'pointer' }}>
                <input type="checkbox" checked={form.sendEmail} onChange={(e) => setForm({ ...form, sendEmail: e.target.checked })} />
                Notify Admin via Email
              </label>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '6px' }}>
                <button type="button" onClick={() => setEditing(null)} className="btn btn-sm btn-outline">Cancel</button>
                <button type="submit" disabled={saving} className="btn btn-sm btn-primary" style={{ background: '#059669', border: 'none', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <CheckCircle2 size={14} /> {saving ? 'Saving...' : 'Save Update'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default EmployeeWorkspaceTasks;
