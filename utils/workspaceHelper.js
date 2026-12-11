const nodemailer = require('nodemailer');

const DEFAULT_MEET_LINK = 'https://meet.google.com/gzo-dhjh-okf';

let synced = false;
async function ensureWorkspaceTable() {
  const { XlWorkspaceTask } = require('../db');
  if (!synced) {
    await XlWorkspaceTask.sync({ alter: true }).catch((err) => {
      console.error('[Workspace sync warning]', err.message);
    });
    if (XlWorkspaceTask.sequelize && XlWorkspaceTask.sequelize.getDialect() === 'postgres') {
      const rawTbl = XlWorkspaceTask.getTableName();
      const tbl = typeof rawTbl === 'object'
        ? `"${rawTbl.schema || 'public'}"."${rawTbl.tableName}"`
        : `"${rawTbl}"`;
      const textCols = [
        'title', 'assignedTo', 'assignedToEmail',
        'meetingWith', 'meetingWithEmail', 'meetLink',
        'region', 'createdByName', 'createdByEmail',
      ];
      for (const col of textCols) {
        try {
          await XlWorkspaceTask.sequelize.query(
            `ALTER TABLE ${tbl} ALTER COLUMN "${col}" TYPE TEXT USING "${col}"::text;`
          );
        } catch (err) {
          console.error(`[Workspace ALTER COLUMN ${tbl}.${col}]`, err.message);
        }
      }
    }
    synced = true;
  }
}

function serializeWorkspaceTask(row) {
  const plain = row.get ? row.get({ plain: true }) : row;
  const markedTo = (() => { try { return JSON.parse(plain.markedTo || '[]'); } catch { return []; } })();
  const updatesLog = (() => { try { return JSON.parse(plain.updatesLog || '[]'); } catch { return []; } })();
  let taskItems = (() => { try { return JSON.parse(plain.taskItems || '[]'); } catch { return []; } })();

  if (!Array.isArray(taskItems) || taskItems.length === 0) {
    taskItems = [
      {
        id: `task-${plain._id}-1`,
        title: plain.agenda || plain.title,
        followUpDate: plain.meetingDate,
        frequency: '',
        status: plain.status === 'closed' ? 'closed' : plain.status === 'follow_up' ? 'continuing' : 'scheduled',
        nextDate: '',
        discussion: '',
        markedTo,
        updatedAt: plain.updatedAt,
      },
    ];
  }

  return {
    ...plain,
    id: plain._id,
    markedTo,
    updatesLog,
    taskItems,
  };
}

async function getSavedDefaultMeetLink(region) {
  try {
    const { XlGlobalSettings } = require('../db');
    const gSet = await XlGlobalSettings.findOne();
    const regKey = String(region || '').trim().toLowerCase();
    if (regKey && gSet?.settings?.regionMeetLinks?.[regKey]) {
      return gSet.settings.regionMeetLinks[regKey];
    }
    if (gSet?.settings?.defaultGoogleMeetLink) {
      return gSet.settings.defaultGoogleMeetLink;
    }
  } catch {}
  return DEFAULT_MEET_LINK;
}

async function saveDefaultMeetLink(link, region) {
  const { XlGlobalSettings } = require('../db');
  const cleanLink = String(link || '').trim() || DEFAULT_MEET_LINK;
  const regKey = String(region || '').trim().toLowerCase();
  let gSet = await XlGlobalSettings.findOne();
  if (!gSet) {
    const initSettings = regKey && regKey !== 'all regions'
      ? { regionMeetLinks: { [regKey]: cleanLink } }
      : { defaultGoogleMeetLink: cleanLink };
    await XlGlobalSettings.create({ settings: initSettings });
  } else {
    const nextSettings = { ...(gSet.settings || {}) };
    if (regKey && regKey !== 'all regions') {
      nextSettings.regionMeetLinks = { ...(nextSettings.regionMeetLinks || {}), [regKey]: cleanLink };
    } else {
      nextSettings.defaultGoogleMeetLink = cleanLink;
    }
    await gSet.update({ settings: nextSettings });
  }
  return cleanLink;
}

function formatDateDDMMYYYY(text) {
  return String(text || '').replace(/\b(20\d{2})-(\d{2})-(\d{2})\b/g, '$3-$2-$1');
}

async function sendWorkspaceMail({ toEmails, subject, htmlBody }) {
  let recipients = Array.from(
    new Set(
      (Array.isArray(toEmails) ? toEmails : [toEmails])
        .flatMap((e) => String(e || '').split(','))
        .map((e) => e.trim())
        .filter((e) => e.includes('@'))
    )
  );

  // Exclude any applicant/employee whose Access toggle is OFF (canLogin === false) or rejected
  try {
    const { Applicant } = require('../db');
    if (Applicant && recipients.length > 0) {
      const allApps = await Applicant.find({}).catch(() => []);
      const blocked = new Set(
        allApps
          .filter((a) => a.canLogin === false || String(a.status || '').toLowerCase() === 'rejected')
          .map((a) => String(a.email || '').toLowerCase().trim())
          .filter(Boolean)
      );
      recipients = recipients.filter((e) => !blocked.has(e.toLowerCase()));
    }
  } catch {}

  if (recipients.length === 0) {
    return { sent: false, reason: 'No valid email addresses provided' };
  }
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    return { sent: false, reason: 'SMTP credentials not configured' };
  }

  const formattedSubject = formatDateDDMMYYYY(subject);
  const formattedBody = formatDateDDMMYYYY(htmlBody);

  try {
    const transporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST || 'smtppro.zoho.in',
      port: parseInt(process.env.EMAIL_PORT || '465', 10),
      secure: process.env.EMAIL_SECURE === 'true' || String(process.env.EMAIL_PORT || '465') === '465',
      auth: {
        user: process.env.EMAIL_USER,
        pass: (process.env.EMAIL_PASS || '').replace(/\s+/g, ''),
      },
    });

    const html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 12px; overflow: hidden; background-color: #ffffff;">
          <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #ecfdf5; border-bottom: 3px solid #059669;">
            <tr>
              <td style="padding: 18px 22px;">
                <div style="font-size: 11px; color: #047857; text-transform: uppercase; letter-spacing: 1px; font-weight: bold;">
                  Emyris Biolifesciences • Team Workspace
                </div>
                <h2 style="margin: 6px 0 0; font-size: 18px; color: #0f172a; line-height: 1.35;">${formattedSubject}</h2>
              </td>
            </tr>
          </table>
          <div style="padding: 20px 22px; background-color: #ffffff; color: #1e293b; font-size: 13px; line-height: 1.55;">
            ${formattedBody}
          </div>
        </div>
      `;

    if (recipients.length <= 20) {
      await transporter.sendMail({
        from: `"Emyris Workspace" <${process.env.EMAIL_USER}>`,
        to: recipients.join(', '),
        subject: formattedSubject,
        html,
      });
    } else {
      const BATCH_SIZE = 30;
      for (let i = 0; i < recipients.length; i += BATCH_SIZE) {
        const batch = recipients.slice(i, i + BATCH_SIZE);
        await transporter.sendMail({
          from: `"Emyris Workspace" <${process.env.EMAIL_USER}>`,
          to: process.env.EMAIL_USER,
          bcc: batch.join(', '),
          subject: formattedSubject,
          html,
        });
      }
    }

    return { sent: true, recipients, count: recipients.length };
  } catch (err) {
    console.error('[Workspace Email Error]', err.message);
    return { sent: false, reason: err.message };
  }
}

function extractNotesLocally(rawNotes, defaultDate) {
  const lines = String(rawNotes || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const actionPrefixes = /^(?:[-*•]|\d+[.)]|todo:|action:|action item:|task:|follow[\s-]?up:|next:)\s*/i;
  const actionVerbHint = /\b(follow[\s-]?up|review|collect|collection|send|prepare|share|check|call|visit|schedule|complete|update|submit|verify|create|finalize)\b/i;

  const actionItems = [];
  const summaryLines = [];
  const seen = new Set();

  for (const line of lines) {
    const isExplicitAction = actionPrefixes.test(line);
    const cleaned = line.replace(actionPrefixes, '').trim();
    if (!cleaned) continue;

    if (isExplicitAction || (cleaned.length <= 140 && actionVerbHint.test(cleaned))) {
      const key = cleaned.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        actionItems.push({
          selected: true,
          title: cleaned,
          followUpDate: defaultDate,
          frequency: /\bweekly\b/i.test(cleaned) ? 'Weekly' : /\bdaily\b/i.test(cleaned) ? 'Daily' : '',
        });
      }
    } else {
      summaryLines.push(cleaned);
    }
  }

  if (actionItems.length === 0 && lines.length > 0) {
    for (const line of lines.slice(0, 5)) {
      const cleaned = line.replace(actionPrefixes, '').trim();
      if (cleaned) {
        actionItems.push({
          selected: true,
          title: cleaned,
          followUpDate: defaultDate,
          frequency: '',
        });
      }
    }
  }

  const summary =
    summaryLines.length > 0
      ? summaryLines.slice(0, 6).join('\n')
      : `Captured ${lines.length} note(s) and extracted ${actionItems.length} action item(s).`;

  return { summary, actionItems, engine: 'local' };
}

async function extractNotesWithGemini(rawNotes, title, defaultDate) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  try {
    const prompt = `Return valid JSON only with shape {"summary":"2-4 concise bullets","actionItems":[{"title":"short action item","followUpDate":"${defaultDate}","frequency":""}]} for meeting "${title}".\nNotes:\n${rawNotes}`;
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return null;
    const parsed = JSON.parse(text);
    const items = Array.isArray(parsed.actionItems)
      ? parsed.actionItems
          .filter((t) => t && t.title)
          .map((t) => ({
            selected: true,
            title: String(t.title).trim(),
            followUpDate: t.followUpDate || defaultDate,
            frequency: String(t.frequency || '').trim(),
          }))
      : [];
    return { summary: String(parsed.summary || '').trim(), actionItems: items, engine: 'gemini' };
  } catch {
    return null;
  }
}

function userMatchesWorkspaceTask({ email, name, empCode }, task) {
  const e = String(email || '').toLowerCase().trim();
  const n = String(name || '').toLowerCase().trim();
  const code = String(empCode || '').toLowerCase().trim();

  if (e) {
    if (
      (task.assignedToEmail && task.assignedToEmail.toLowerCase().includes(e)) ||
      (task.meetingWithEmail && task.meetingWithEmail.toLowerCase().includes(e))
    ) {
      return true;
    }
  }
  if (n && n.length > 2) {
    if (
      (task.assignedTo && task.assignedTo.toLowerCase().includes(n)) ||
      (task.meetingWith && task.meetingWith.toLowerCase().includes(n))
    ) {
      return true;
    }
  }
  if (code && task.assignedToUserId && task.assignedToUserId.toLowerCase() === code) {
    return true;
  }
  return false;
}

function managerMatchesWorkspaceTask({ email, name, region, reporteeEmails = [] }, task) {
  const e = String(email || '').toLowerCase().trim();
  const n = String(name || '').toLowerCase().trim();
  const reg = String(region || '').toLowerCase().trim();

  if (e && task.createdByEmail && task.createdByEmail.toLowerCase() === e) return true;
  if (reg && task.region && task.region.toLowerCase() === reg) return true;
  if (userMatchesWorkspaceTask({ email, name }, task)) return true;

  const taskEmails = `${task.assignedToEmail || ''},${task.meetingWithEmail || ''}`.toLowerCase();
  return reporteeEmails.some((re) => re && taskEmails.includes(re.toLowerCase()));
}

async function getAccessEnabledEmployees() {
  const { Applicant } = require('../db');
  const applicants = Applicant ? await Applicant.find({}).catch(() => []) : [];

  const byEmail = new Map();
  for (const a of applicants) {
    if (a.canLogin !== true || String(a.status || '').toLowerCase() === 'rejected') continue;
    const email = String(a.email || '').toLowerCase().trim();
    const name = String(a.fullName || a.name || '').trim() || email || String(a.empCode || '');
    const key = email || String(a.empCode || a._id || name).toLowerCase();
    if (!key || byEmail.has(key)) continue;
    byEmail.set(key, {
      id: String(a.empCode || a._id || key),
      name,
      email: a.email || '',
      empCode: a.empCode || '',
      designation: a.designation || a.role || '',
      region: a.headquarter || a.hq || a.state || a.workLocation || '',
    });
  }

  return Array.from(byEmail.values()).sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
}

module.exports = {
  DEFAULT_MEET_LINK,
  ensureWorkspaceTable,
  serializeWorkspaceTask,
  getSavedDefaultMeetLink,
  saveDefaultMeetLink,
  sendWorkspaceMail,
  extractNotesLocally,
  extractNotesWithGemini,
  userMatchesWorkspaceTask,
  managerMatchesWorkspaceTask,
  getAccessEnabledEmployees,
};
