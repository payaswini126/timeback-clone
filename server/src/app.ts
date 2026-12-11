import express, { type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { getDb } from './db.js';
import { AppError, CATEGORIES, addMeeting, analyseWeek, applyAction, audit, ensureWorkspace, members, nudges, removeMeeting, resetWorkspace, undoChange, updateMember, type Category } from './core.js';
import { parseIcs } from './ics.js';
import { addDays, isDate, isTime, todayIso, weekStart } from './time.js';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '300kb' }));

/** Each browser gets its own seeded workspace (x-workspace header). */
const ws = (req: Request) => { const h = String(req.header('x-workspace') ?? ''); return /^[a-z0-9-]{6,48}$/i.test(h) ? h.toLowerCase() : 'public'; };
const wrap = (fn: (req: Request, res: Response) => unknown) => (req: Request, res: Response, next: NextFunction) => { try { getDb(); ensureWorkspace(ws(req)); fn(req, res); } catch (e) { next(e); } };
const bad = (res: Response, err: z.ZodError) => res.status(400).json({ error: err.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`).join('; ') });
const day = z.string().refine(isDate, 'must be a YYYY-MM-DD date');

app.get('/api/health', wrap((_req, res) => res.json({ ok: true, service: 'minutely-api', storage: 'sqlite', today: todayIso(), time: new Date().toISOString() })));

app.get('/api/state', wrap((req, res) => {
  const w = ws(req);
  const week = typeof req.query.week === 'string' && isDate(req.query.week) ? req.query.week : todayIso();
  const member = Number(req.query.member) || undefined;
  const a = analyseWeek(w, week);
  res.json({ team: 'Kestrel Labs', members: members(w), ...a, nudges: nudges(a, member), prevWeek: addDays(a.week, -7), nextWeek: addDays(a.week, 7), thisWeek: weekStart(todayIso()) });
}));

app.get('/api/audit', wrap((req, res) => res.json(audit(ws(req)))));
app.post('/api/audit/apply', wrap((req, res) => {
  const p = z.object({ seriesId: z.number().int().positive(), action: z.enum(['shorten', 'biweekly', 'trim', 'cancel']) }).safeParse(req.body);
  if (!p.success) return bad(res, p.error);
  res.status(201).json(applyAction(ws(req), p.data.seriesId, p.data.action));
}));
app.post('/api/changes/:id/undo', wrap((req, res) => res.json(undoChange(ws(req), Number(req.params.id)))));

const MeetingIn = z.object({
  title: z.string().trim().min(1).max(80), category: z.enum(CATEGORIES as [Category, ...Category[]]).optional(), minutes: z.number().int().min(5).max(480),
  cadence: z.enum(['once', 'daily', 'weekly', 'biweekly', 'monthly']), date: day, time: z.string().refine(isTime, 'must be HH:MM'),
  attendees: z.array(z.number().int().positive()).min(1).max(40), guests: z.number().int().min(0).max(50).default(0),
});
app.post('/api/meetings', wrap((req, res) => {
  const p = MeetingIn.safeParse(req.body); if (!p.success) return bad(res, p.error);
  res.status(201).json(addMeeting(ws(req), p.data));
}));
app.delete('/api/meetings/:id', wrap((req, res) => {
  if (!removeMeeting(ws(req), Number(req.params.id))) return res.status(404).json({ error: 'Meeting not found' });
  res.json({ ok: true });
}));

app.patch('/api/members/:id', wrap((req, res) => {
  const p = z.object({ rate: z.number().min(0).max(1000).optional(), budget_h: z.number().min(0).max(40).optional() }).safeParse(req.body);
  if (!p.success) return bad(res, p.error);
  res.json(updateMember(ws(req), Number(req.params.id), p.data));
}));

/** Import an .ics export (Google Calendar, Outlook, Apple). Teammates are matched by e-mail; other addresses count as guests. */
app.post('/api/import', wrap((req, res) => {
  const p = z.object({ ics: z.string().min(20).max(280_000), dryRun: z.boolean().default(false) }).safeParse(req.body);
  if (!p.success) return bad(res, p.error);
  let parsed;
  try { parsed = parseIcs(p.data.ics); } catch (e) { throw new AppError((e as Error).message, 400); }
  const w = ws(req); const team = members(w); const byEmail = new Map(team.map((m) => [m.email.toLowerCase(), m.id]));
  const me = team.find((m) => m.is_me)!; const today = todayIso();
  const out = []; const skipped = [...parsed.skipped];
  for (const ev of parsed.events) {
    if (ev.until && ev.until < today) { skipped.push({ title: ev.title, reason: 'series already ended' }); continue; }
    if (ev.cadence === 'once' && ev.date < addDays(weekStart(today), -28)) { skipped.push({ title: ev.title, reason: 'older than 4 weeks' }); continue; }
    const ids = ev.emails.map((e) => byEmail.get(e)).filter((x): x is number => !!x);
    const attendees = [...new Set([me.id, ...ids])];
    const guests = ev.emails.filter((e) => !byEmail.has(e)).length;
    const item = { title: ev.title.slice(0, 80), minutes: ev.minutes, cadence: ev.cadence, date: ev.date, time: ev.time, attendees, guests, source: 'ics' };
    out.push(p.data.dryRun ? item : addMeeting(w, item));
    if (out.length >= 300) break;
  }
  res.status(p.data.dryRun ? 200 : 201).json({ imported: out.length, dryRun: p.data.dryRun, meetings: out, skipped });
}));

/** A sample calendar export to try the importer with. */
app.get('/api/sample.ics', (_req, res) => {
  const mon = weekStart(todayIso()).replace(/-/g, '');
  const tue = addDays(weekStart(todayIso()), 1).replace(/-/g, ''); const thu = addDays(weekStart(todayIso()), 3).replace(/-/g, '');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Minutely//Sample//EN',
    'BEGIN:VEVENT', 'UID:s1@minutely', `DTSTART:${mon}T120000`, `DTEND:${mon}T130000`, 'SUMMARY:Pricing working group', 'RRULE:FREQ=WEEKLY', 'ORGANIZER:mailto:maya@kestrel.dev', 'ATTENDEE:mailto:lena@kestrel.dev', 'ATTENDEE:mailto:ana@kestrel.dev', 'ATTENDEE:mailto:dev@kestrel.dev', 'ATTENDEE:mailto:cfo@finchcapital.com', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:s2@minutely', `DTSTART:${tue}T153000`, 'DURATION:PT45M', 'SUMMARY:Customer onboarding review: Juniper', 'ORGANIZER:mailto:maya@kestrel.dev', 'ATTENDEE:mailto:sam@kestrel.dev', 'ATTENDEE:mailto:ops@juniper.io', 'ATTENDEE:mailto:cto@juniper.io', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:s3@minutely', `DTSTART:${thu}T090000`, `DTEND:${thu}T091500`, 'SUMMARY:Incident review huddle', 'RRULE:FREQ=WEEKLY;INTERVAL=2', 'ORGANIZER:mailto:maya@kestrel.dev', 'ATTENDEE:mailto:priya@kestrel.dev', 'ATTENDEE:mailto:dev@kestrel.dev', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:s4@minutely', `DTSTART;VALUE=DATE:${thu}`, 'SUMMARY:Company offsite (all day)', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:s5@minutely', `DTSTART:${tue}T100000`, `DTEND:${tue}T110000`, 'SUMMARY:Old vendor sync', 'STATUS:CANCELLED', 'END:VEVENT',
    'END:VCALENDAR'].join('\r\n');
  res.set({ 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'attachment; filename="minutely-sample.ics"' }).send(ics);
});

app.post('/api/reset', wrap((req, res) => { resetWorkspace(ws(req)); res.json({ ok: true }); }));

app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));
// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: Error & { status?: number; type?: string }, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof AppError) return res.status(err.status).json({ error: err.message });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Calendar file is too large (max 300 KB)' });
  console.error(err); res.status(500).json({ error: 'Something went wrong' });
});

export default app;
