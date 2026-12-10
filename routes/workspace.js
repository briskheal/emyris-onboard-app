const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const {
  ensureWorkspaceTable,
  serializeWorkspaceTask,
  getSavedDefaultMeetLink,
  sendWorkspaceMail,
  extractNotesLocally,
  extractNotesWithGemini,
  managerMatchesWorkspaceTask,
} = require('../utils/workspaceHelper');

const SECRET = process.env.JWT_SECRET || process.env.SESSION_SECRET || 'emyris_workspace_secret_2026';

function signToken(payload) {
  const data = Buffer.from(JSON.stringify({ ...payload, iat: Date.now() })).toString('base64url');
  const sig = crypto.createHmac('sha256', SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token) {
  if (!token || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', SECRET).update(data).digest('base64url');
  if (sig !== expected) return null;
  try {
    return JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

function getManagerFromReq(req) {
  const authHeader = req.headers.authorization || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const cookieMatch = (req.headers.cookie || '').match(/emyris_ws_token=([^;]+)/);
  const token = bearer || (cookieMatch ? decodeURIComponent(cookieMatch[1]) : '');
  return verifyToken(token);
}

async function resolveManagerReportees(manager) {
  const { XlUser, Applicant } = require('../db');
  const mName = String(manager.name || '').toLowerCase().trim();
  const mEmail = String(manager.email || '').toLowerCase().trim();
  const mCode = String(manager.empCode || '').toLowerCase().trim();
  const mRegion = String(manager.region || '').toLowerCase().trim();

  const [xlUsers, applicants] = await Promise.all([
    XlUser ? XlUser.findAll({ raw: true }).catch(() => []) : [],
    Applicant ? Applicant.find({}).catch(() => []) : [],
  ]);

  const byEmail = new Map();
  const addPerson = (p) => {
    const email = String(p.email || '').toLowerCase().trim();
    const fullName = [p.firstName, p.middleName, p.lastName].filter(Boolean).join(' ').trim();
    const displayName = String(p.name || p.fullName || fullName || '').trim() || email || String(p.uid || p.employeeId || p.empCode || '');
    const key = email || String(p.uid || p.employeeId || p.empCode || p._id || displayName).toLowerCase();
    if (!key) return;
    if (!byEmail.has(key)) {
      byEmail.set(key, {
        id: String(p.uid || p.employeeId || p.empCode || p._id || key),
        name: displayName,
        firstName: p.firstName || '',
        middleName: p.middleName || '',
        lastName: p.lastName || '',
        email: p.email || '',
        empCode: p.employeeId || p.empCode || p.uid || '',
        designation: p.designation || p.role || '',
        region: p.hq || p.headquarter || p.state || p.workLocation || '',
      });
    }
  };

  const matchesManager = (repRaw, hqRaw, stateRaw) => {
    const rep = String(repRaw || '').toLowerCase().trim();
    const hq = String(hqRaw || '').toLowerCase().trim();
    const st = String(stateRaw || '').toLowerCase().trim();
    if (mName && mName.length > 2 && rep && (rep === mName || rep.includes(mName) || mName.includes(rep))) return true;
    if (mEmail && rep === mEmail) return true;
    if (mCode && rep === mCode) return true;
    if (mRegion && (hq === mRegion || st === mRegion)) return true;
    return false;
  };

  for (const u of xlUsers) {
    const st = String(u.status || '').toLowerCase();
    if (st === 'deactivated' || st === 'de-activated' || st === 'inactive' || st === 'blocked' || u.isLocked) continue;
    addPerson(u);
  }

  for (const a of applicants) {
    if (a.canLogin === false || String(a.status || '').toLowerCase() === 'rejected') continue;
    addPerson(a);
  }

  return Array.from(byEmail.values()).sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
}

// POST /api/workspace/login
router.post('/login', async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '').trim();
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    const { XlUser, XlAdmin, Applicant } = require('../db');
    let matchedUser = null;

    if (XlAdmin) {
      const adm = await XlAdmin.findOne({ where: { email }, raw: true }).catch(() => null);
      if (adm && (adm.password === password || adm.pin === password)) {
        matchedUser = {
          name: adm.name || 'Admin',
          email: adm.email,
          empCode: adm.employeeId || 'ADMIN',
          designation: 'Admin',
          region: 'All Regions',
          role: 'admin',
        };
      }
    }

    if (!matchedUser && XlUser) {
      const xlUsers = await XlUser.findAll({ raw: true }).catch(() => []);
      const u = xlUsers.find((x) => String(x.email || '').toLowerCase().trim() === email);
      if (u && (String(u.password || '').trim() === password || String(u.pin || '').trim() === password)) {
        matchedUser = {
          name: u.name || u.fullName || email,
          email: u.email,
          empCode: u.employeeId || '',
          designation: u.designation || u.role || 'Regional Manager',
          region: u.hq || u.headquarter || u.state || u.division || 'Regional',
          role: String(u.role || '').toLowerCase().includes('admin') ? 'admin' : 'manager',
        };
      }
    }

    if (!matchedUser && Applicant) {
      const app = await Applicant.findOne({ email }).catch(() => null);
      if (app && app.password && String(app.password).trim() === password && app.canLogin !== false) {
        matchedUser = {
          name: app.fullName || email,
          email: app.email,
          empCode: app.empCode || '',
          designation: app.designation || 'Regional Manager',
          region: app.headquarter || app.state || app.workLocation || 'Regional',
          role: 'manager',
        };
      }
    }

    if (!matchedUser) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const token = signToken(matchedUser);
    res.cookie('emyris_ws_token', token, { httpOnly: true, sameSite: 'lax', maxAge: 7 * 24 * 60 * 60 * 1000 });
    res.json({ success: true, user: matchedUser, token });
  } catch (e) {
    console.error('[Workspace Manager Login Error]', e);
    res.status(500).json({ success: false, message: 'Login failed.' });
  }
});

// POST /api/workspace/logout
router.post('/logout', (req, res) => {
  res.clearCookie('emyris_ws_token');
  res.json({ success: true });
});

// GET /api/workspace/me
router.get('/me', (req, res) => {
  const user = getManagerFromReq(req);
  if (!user) return res.status(401).json({ success: false, message: 'Unauthorized' });
  res.json({ success: true, user });
});

// GET /api/workspace/tasks
router.get('/tasks', async (req, res) => {
  try {
    const user = getManagerFromReq(req);
    if (!user) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const { XlWorkspaceTask } = require('../db');
    await ensureWorkspaceTable();

    const [rows, defaultMeetLink, reportees] = await Promise.all([
      XlWorkspaceTask.findAll({ order: [['meetingDate', 'DESC'], ['meetingTime', 'DESC'], ['createdAt', 'DESC']] }),
      getSavedDefaultMeetLink(user.region),
      resolveManagerReportees(user),
    ]);

    const reporteeEmails = reportees.map((r) => r.email).filter(Boolean);
    const allSerialized = rows.map(serializeWorkspaceTask);
    const meetings = user.role === 'admin'
      ? allSerialized
      : allSerialized.filter((t) => managerMatchesWorkspaceTask({
          email: user.email,
          name: user.name,
          region: user.region,
          reporteeEmails,
        }, t));

    res.json({ success: true, meetings, reportees, defaultMeetLink, user });
  } catch (e) {
    console.error('[Workspace Manager GET Error]', e);
    res.status(500).json({ success: false, message: e.message });
  }
});

// PUT /api/workspace/settings (Save regional Google Meet link)
router.put('/settings', async (req, res) => {
  try {
    const user = getManagerFromReq(req);
    if (!user) return res.status(401).json({ success: false, message: 'Unauthorized' });
    const { saveDefaultMeetLink } = require('../utils/workspaceHelper');
    const saved = await saveDefaultMeetLink(req.body?.defaultMeetLink, req.body?.region || user.region);
    res.json({ success: true, defaultMeetLink: saved });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

// POST /api/workspace/tasks (Auto-marks Admin by default)
router.post('/tasks', async (req, res) => {
  try {
    const user = getManagerFromReq(req);
    if (!user) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const { XlWorkspaceTask } = require('../db');
    await ensureWorkspaceTable();

    const body = req.body || {};
    const {
      title,
      meetingType = 'team',
      meetingMode = 'Google Meet',
      assignedTo,
      assignedToEmail = '',
      assignedToUserId = '',
      meetingWith,
      meetingWithEmail = '',
      meetingDate,
      meetingTime,
      meetLink = '',
      agenda = '',
      taskItems = [],
      sendInvite = true,
    } = body;

    if (!title || !assignedTo || !meetingWith || !meetingDate || !meetingTime) {
      return res.status(400).json({ success: false, message: 'Title, Assigned To, Meeting With, Date, and Time are required.' });
    }

    const markedTo = Array.from(new Set(['Admin', 'Manager', ...(Array.isArray(body.markedTo) ? body.markedTo : [])]));
    const region = String(body.region || user.region || 'Regional').trim();
    const finalMeetLink = meetingMode === 'Google Meet'
      ? (String(meetLink || '').trim() || await getSavedDefaultMeetLink())
      : '';

    const normalizedTasks = Array.isArray(taskItems) && taskItems.length > 0 && taskItems.some((t) => t.title && t.title.trim())
      ? taskItems.filter((t) => t.title && t.title.trim()).map((t, idx) => ({
          id: t.id || `task-${Date.now()}-${idx + 1}`,
          title: t.title.trim(),
          followUpDate: t.followUpDate || meetingDate,
          frequency: String(t.frequency || '').trim(),
          status: 'scheduled',
          nextDate: '',
          discussion: '',
          markedTo,
          updatedAt: new Date().toISOString(),
        }))
      : [{
          id: `task-${Date.now()}-1`,
          title: (agenda || title).trim(),
          followUpDate: meetingDate,
          frequency: '',
          status: 'scheduled',
          nextDate: '',
          discussion: '',
          markedTo,
          updatedAt: new Date().toISOString(),
        }];

    const initialLog = [{
      id: `log-${Date.now()}`,
      timestamp: new Date().toISOString(),
      author: user.name || 'Manager',
      actionType: 'scheduled',
      discussion: agenda || `[${region}] Regional assignment by ${user.name} (Marked to Admin).`,
      markedTo,
      meetingDate,
      meetingTime,
      meetLink: finalMeetLink,
    }];

    const created = await XlWorkspaceTask.create({
      title: title.trim(),
      meetingType,
      meetingMode,
      assignedTo: assignedTo.trim(),
      assignedToEmail: String(assignedToEmail || '').trim(),
      assignedToUserId: String(assignedToUserId || '').trim(),
      meetingWith: meetingWith.trim(),
      meetingWithEmail: String(meetingWithEmail || '').trim(),
      meetingDate,
      meetingTime,
      meetLink: finalMeetLink,
      agenda: String(agenda || '').trim(),
      status: 'scheduled',
      markedTo: JSON.stringify(markedTo),
      updatesLog: JSON.stringify(initialLog),
      taskItems: JSON.stringify(normalizedTasks),
      region,
      createdByName: user.name || 'Manager',
      createdByEmail: user.email || '',
      createdByRole: user.role || 'manager',
    });

    let emailResult = { sent: false };
    if (sendInvite) {
      emailResult = await sendWorkspaceMail({
        toEmails: [assignedToEmail, meetingWithEmail, process.env.ADMIN_EMAIL || process.env.EMAIL_USER || ''],
        subject: `[${region}] Regional Meeting & Tasks: ${title} (${meetingDate} at ${meetingTime})`,
        htmlBody: `
          <p><strong>Region:</strong> ${region}</p>
          <p><strong>Assigned By:</strong> ${user.name} (Marked to Admin)</p>
          <p><strong>Assigned To:</strong> ${assignedTo}</p>
          <p><strong>Date &amp; Time:</strong> ${meetingDate} at ${meetingTime}</p>
          ${finalMeetLink ? `<p><strong>Google Meet:</strong> <a href="${finalMeetLink}">${finalMeetLink}</a></p>` : ''}
          <p><strong>Tasks:</strong></p>
          <ol>${normalizedTasks.map((t) => `<li>${t.title} (${t.frequency || t.followUpDate})</li>`).join('')}</ol>
          <p>Employees can update tasks at <a href="https://emyrishr.in">emyrishr.in</a>.</p>
        `,
      });
    }

    res.status(201).json({ success: true, meeting: serializeWorkspaceTask(created), emailResult });
  } catch (e) {
    console.error('[Workspace Manager POST Error]', e);
    res.status(500).json({ success: false, message: e.message });
  }
});

// PUT /api/workspace/tasks/:id (Always keeps Admin in markedTo)
router.put('/tasks/:id', async (req, res) => {
  try {
    const user = getManagerFromReq(req);
    if (!user) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const { XlWorkspaceTask } = require('../db');
    await ensureWorkspaceTable();
    const row = await XlWorkspaceTask.findByPk(req.params.id);
    if (!row) return res.status(404).json({ success: false, message: 'Meeting not found' });

    const body = req.body || {};
    const serialized = serializeWorkspaceTask(row);
    const markedTo = Array.from(new Set(['Admin', ...(Array.isArray(body.markedTo) ? body.markedTo : serialized.markedTo)]));
    const actorName = user.name || 'Manager';

    if (body.action === 'delete_task_item') {
      const updatedTasks = serialized.taskItems.filter((t) => t.id !== body.taskId);
      if (updatedTasks.length === 0) {
        await row.destroy();
        return res.json({ success: true, deletedMeeting: true, meetingId: row._id });
      }
      await row.update({ taskItems: JSON.stringify(updatedTasks) });
      return res.json({ success: true, meeting: serializeWorkspaceTask(row) });
    }

    if (body.action === 'update_task_item') {
      const nextStatus = body.status || 'continuing';
      const entryDate = body.nextDate || body.followUpDate || row.meetingDate;
      const entryNote = String(body.discussion || '').trim();
      const updatedTasks = serialized.taskItems.map((t) => {
        if (t.id !== body.taskId) return t;
        let prevHistory = Array.isArray(t.history) ? t.history : [];
        if (prevHistory.length === 0 && (t.discussion || t.nextDate)) {
          prevHistory = [{
            id: `th-seed-${Date.now() - 1}`,
            date: t.nextDate || t.followUpDate || row.meetingDate,
            status: t.status || 'continuing',
            discussion: t.discussion || '',
            author: actorName,
            timestamp: t.updatedAt || new Date().toISOString(),
          }];
        }
        const newEntry = {
          id: `th-${Date.now()}`,
          date: entryDate || t.followUpDate || row.meetingDate,
          status: nextStatus,
          discussion: entryNote,
          author: actorName,
          timestamp: new Date().toISOString(),
        };
        return {
          ...t,
          status: nextStatus,
          followUpDate: body.followUpDate !== undefined ? body.followUpDate : t.followUpDate,
          frequency: body.frequency !== undefined ? body.frequency : t.frequency,
          nextDate: body.nextDate !== undefined ? body.nextDate : t.nextDate,
          discussion: body.discussion !== undefined ? body.discussion : t.discussion,
          history: [...prevHistory, newEntry],
          markedTo,
          updatedAt: new Date().toISOString(),
        };
      });
      const allClosed = updatedTasks.length > 0 && updatedTasks.every((t) => t.status === 'closed');
      const targetTask = updatedTasks.find((t) => t.id === body.taskId);
      const logEntry = {
        id: `log-${Date.now()}`,
        timestamp: new Date().toISOString(),
        author: actorName,
        actionType: nextStatus === 'closed' ? 'closed' : 'task_update',
        discussion: `[${targetTask?.title || 'Task'}] (${nextStatus.toUpperCase()}) ${body.discussion || ''}`.trim(),
        markedTo,
      };
      await row.update({
        taskItems: JSON.stringify(updatedTasks),
        status: allClosed ? 'closed' : 'follow_up',
        closedAt: allClosed ? new Date() : null,
        markedTo: JSON.stringify(markedTo),
        updatesLog: JSON.stringify([logEntry, ...serialized.updatesLog]),
      });
      return res.json({ success: true, meeting: serializeWorkspaceTask(row) });
    }

    if (body.action === 'reschedule') {
      const nextDate = body.meetingDate ?? row.meetingDate;
      const nextTime = body.meetingTime ?? row.meetingTime;
      const nextLink = body.meetLink !== undefined ? String(body.meetLink).trim() : row.meetLink;
      const logEntry = {
        id: `log-${Date.now()}`,
        timestamp: new Date().toISOString(),
        author: actorName,
        actionType: 'rescheduled',
        discussion: `Rescheduled to ${nextDate} at ${nextTime}.`,
        markedTo,
      };
      await row.update({
        meetingDate: nextDate,
        meetingTime: nextTime,
        meetLink: nextLink,
        markedTo: JSON.stringify(markedTo),
        updatesLog: JSON.stringify([logEntry, ...serialized.updatesLog]),
      });
      return res.json({ success: true, meeting: serializeWorkspaceTask(row) });
    }

    // Discussion update / close
    const isClosing = body.outcome === 'close';
    const logEntry = {
      id: `log-${Date.now()}`,
      timestamp: new Date().toISOString(),
      author: actorName,
      actionType: isClosing ? 'closed' : 'follow_up',
      discussion: String(body.discussion || '').trim(),
      markedTo,
    };
    let updatedTasks = serialized.taskItems;
    if (isClosing) {
      updatedTasks = serialized.taskItems.map((t) => ({ ...t, status: 'closed', updatedAt: new Date().toISOString() }));
    } else if (body.nextTask && String(body.nextTask).trim()) {
      updatedTasks = [...serialized.taskItems, {
        id: `task-${Date.now()}`,
        title: String(body.nextTask).trim(),
        followUpDate: body.nextDate || row.meetingDate,
        frequency: '',
        status: 'scheduled',
        nextDate: '',
        discussion: '',
        markedTo,
        updatedAt: new Date().toISOString(),
      }];
    }
    await row.update({
      status: isClosing ? 'closed' : 'follow_up',
      closedAt: isClosing ? new Date() : null,
      markedTo: JSON.stringify(markedTo),
      taskItems: JSON.stringify(updatedTasks),
      updatesLog: JSON.stringify([logEntry, ...serialized.updatesLog]),
    });
    res.json({ success: true, meeting: serializeWorkspaceTask(row) });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

// POST /api/workspace/tasks/:id/notes
router.post('/tasks/:id/notes', async (req, res) => {
  try {
    const user = getManagerFromReq(req);
    if (!user) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const { XlWorkspaceTask } = require('../db');
    await ensureWorkspaceTable();
    const row = await XlWorkspaceTask.findByPk(req.params.id);
    if (!row) return res.status(404).json({ success: false, message: 'Meeting not found' });

    const body = req.body || {};
    const defaultDate = row.meetingDate || new Date().toISOString().split('T')[0];

    if (body.mode === 'extract') {
      const rawNotes = String(body.rawNotes || '').trim();
      if (!rawNotes) return res.status(400).json({ success: false, message: 'Please dictate or paste notes first.' });
      const aiResult = await extractNotesWithGemini(rawNotes, row.title, defaultDate);
      return res.json({ success: true, ...(aiResult || extractNotesLocally(rawNotes, defaultDate)) });
    }

    const serialized = serializeWorkspaceTask(row);
    const markedTo = Array.from(new Set(['Admin', ...serialized.markedTo]));
    const summary = String(body.summary || '').trim();
    const rawNotes = String(body.rawNotes || '').trim();
    const incoming = Array.isArray(body.actionItems) ? body.actionItems : [];
    const newTasks = incoming
      .filter((t) => t && t.selected !== false && String(t.title || '').trim())
      .map((t, idx) => ({
        id: `task-${Date.now()}-${idx + 1}`,
        title: String(t.title).trim(),
        followUpDate: t.followUpDate || defaultDate,
        frequency: String(t.frequency || '').trim(),
        status: 'scheduled',
        nextDate: '',
        discussion: '',
        markedTo,
        updatedAt: new Date().toISOString(),
      }));

    const parts = [];
    if (summary) parts.push(`Summary:\n${summary}`);
    if (newTasks.length > 0) parts.push(`Added ${newTasks.length} Action Item(s):\n${newTasks.map((t, i) => `${i + 1}. ${t.title}`).join('\n')}`);
    if (rawNotes && rawNotes !== summary) parts.push(`Notes:\n${rawNotes}`);

    const logEntry = {
      id: `log-${Date.now()}`,
      timestamp: new Date().toISOString(),
      author: user.name || 'Manager',
      actionType: 'meeting_notes',
      discussion: parts.join('\n\n'),
      markedTo,
    };

    await row.update({
      taskItems: JSON.stringify([...serialized.taskItems, ...newTasks]),
      updatesLog: JSON.stringify([logEntry, ...serialized.updatesLog]),
      markedTo: JSON.stringify(markedTo),
    });

    res.json({ success: true, meeting: serializeWorkspaceTask(row), addedTasksCount: newTasks.length });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

module.exports = router;
