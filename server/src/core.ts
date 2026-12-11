import { getDb } from './db.js';
import { addDays, daysBetween, dow, fromMin, todayIso, toMin, weekStart } from './time.js';

export type Cadence = 'once' | 'daily' | 'weekly' | 'biweekly' | 'monthly';
export type Category = 'one-on-one' | 'team-sync' | 'planning' | 'external' | 'interview' | 'review' | 'social';
export const CATEGORIES: Category[] = ['one-on-one', 'team-sync', 'planning', 'review', 'external', 'interview', 'social'];
export const GUEST_RATE = 75; // USD/hour assumed for people outside the team
export const DAY_START = 9 * 60; export const DAY_END = 17 * 60 + 30; // working day 09:00-17:30
export const FOCUS_MIN = 120; // a gap of 2h+ counts as a focus block
export const PER_YEAR: Record<Cadence, number> = { once: 0, daily: 250, weekly: 50, biweekly: 25, monthly: 12 };

export interface Member { id: number; name: string; role: string; email: string; rate: number; budget_h: number; color: string; is_me: number }
export interface Series {
  id: number; title: string; category: Category; minutes: number; cadence: Cadence; weekday: number; time: string; start_date: string;
  organizer: number; attendees: number[]; guests: number; active: number; source: string;
}
export interface Occurrence { seriesId: number; title: string; category: Category; date: string; start: number; end: number; attendees: number[]; guests: number; cost: number; cadence: Cadence }

export class AppError extends Error { constructor(message: string, public status = 422) { super(message); } }

type Row = Record<string, unknown>;
const toSeries = (r: Row): Series => ({ ...(r as unknown as Series), attendees: JSON.parse(String(r.attendees)) as number[] });

export function members(ws: string): Member[] {
  return getDb().prepare('SELECT id, name, role, email, rate, budget_h, color, is_me FROM members WHERE ws = ? ORDER BY is_me DESC, id').all(ws) as unknown as Member[];
}
export function allSeries(ws: string, includeInactive = false): Series[] {
  return (getDb().prepare(`SELECT * FROM series WHERE ws = ? ${includeInactive ? '' : 'AND active = 1'} ORDER BY id`).all(ws) as Row[]).map(toSeries);
}
function seriesById(ws: string, id: number): Series {
  const r = getDb().prepare('SELECT * FROM series WHERE ws = ? AND id = ?').get(ws, id) as Row | undefined;
  if (!r) throw new AppError('Meeting not found', 404);
  return toSeries(r);
}

/** Cost of one sitting: every invited teammate's hourly rate plus guests at a flat rate. */
export function sittingCost(minutes: number, attendees: number[], guests: number, rates: Map<number, number>): number {
  const perHour = attendees.reduce((s, id) => s + (rates.get(id) ?? 0), 0) + guests * GUEST_RATE;
  return Math.round(perHour * (minutes / 60) * 100) / 100;
}

/** Does a series meet on this date? */
export function meetsOn(s: Pick<Series, 'cadence' | 'weekday' | 'start_date'>, date: string): boolean {
  if (date < s.start_date) return false;
  const d = dow(date);
  switch (s.cadence) {
    case 'once': return date === s.start_date;
    case 'daily': return d >= 1 && d <= 5;
    case 'weekly': return d === s.weekday;
    case 'biweekly': return d === s.weekday && Math.round(daysBetween(weekStart(s.start_date), weekStart(date)) / 7) % 2 === 0;
    case 'monthly': return d === s.weekday && Number(date.slice(8, 10)) <= 7; // first <weekday> of the month
  }
}

export function occurrences(ws: string, from: string, days: number): Occurrence[] {
  const rates = new Map(members(ws).map((m) => [m.id, m.rate]));
  const list: Occurrence[] = [];
  const series = allSeries(ws);
  for (let i = 0; i < days; i++) {
    const date = addDays(from, i);
    for (const s of series) if (meetsOn(s, date)) {
      const start = toMin(s.time);
      list.push({ seriesId: s.id, title: s.title, category: s.category, date, start, end: start + s.minutes, attendees: s.attendees, guests: s.guests, cadence: s.cadence, cost: sittingCost(s.minutes, s.attendees, s.guests, rates) });
    }
  }
  return list.sort((a, b) => (a.date === b.date ? a.start - b.start : a.date < b.date ? -1 : 1));
}

/** Merge busy intervals and return free gaps inside the working day. */
export function focusGaps(busy: { start: number; end: number }[]): { start: number; end: number }[] {
  const iv = busy.map((b) => ({ start: Math.max(DAY_START, b.start), end: Math.min(DAY_END, b.end) })).filter((b) => b.end > b.start).sort((a, b) => a.start - b.start);
  const merged: { start: number; end: number }[] = [];
  for (const b of iv) { const last = merged[merged.length - 1]; if (last && b.start <= last.end) last.end = Math.max(last.end, b.end); else merged.push({ ...b }); }
  const gaps: { start: number; end: number }[] = []; let cur = DAY_START;
  for (const b of merged) { if (b.start > cur) gaps.push({ start: cur, end: b.start }); cur = Math.max(cur, b.end); }
  if (DAY_END > cur) gaps.push({ start: cur, end: DAY_END });
  return gaps;
}

export interface PersonWeek {
  member: Member; meetingMin: number; focusMin: number; focusBlocks: number; cost: number; backToBack: number; afterHours: number; overBudgetH: number;
  days: { date: string; meetingMin: number; focus: { start: string; end: string }[] }[]; capacityPct: number;
}

export function analyseWeek(ws: string, anyDay: string) {
  const week = weekStart(anyDay);
  const team = members(ws);
  const occ = occurrences(ws, week, 7);
  const workdays = [0, 1, 2, 3, 4].map((i) => addDays(week, i));
  const people: PersonWeek[] = team.map((m) => {
    const mine = occ.filter((o) => o.attendees.includes(m.id));
    let backToBack = 0; let afterHours = 0;
    const days = workdays.map((date) => {
      const today = mine.filter((o) => o.date === date);
      for (let i = 1; i < today.length; i++) { const gap = today[i].start - today[i - 1].end; if (gap >= 0 && gap <= 5) backToBack++; }
      afterHours += today.filter((o) => o.start < DAY_START || o.end > DAY_END).length;
      const gaps = focusGaps(today);
      return { date, meetingMin: today.reduce((s, o) => s + (o.end - o.start), 0), focus: gaps.filter((g) => g.end - g.start >= FOCUS_MIN).map((g) => ({ start: fromMin(g.start), end: fromMin(g.end) })) };
    });
    const meetingMin = days.reduce((s, d) => s + d.meetingMin, 0);
    const focusMin = days.reduce((s, d) => s + d.focus.reduce((t, f) => t + toMin(f.end) - toMin(f.start), 0), 0);
    return {
      member: m, meetingMin, focusMin, focusBlocks: days.reduce((s, d) => s + d.focus.length, 0), backToBack, afterHours,
      cost: Math.round(mine.reduce((s, o) => s + (m.rate * (o.end - o.start)) / 60, 0)),
      overBudgetH: Math.max(0, Math.round((meetingMin / 60 - m.budget_h) * 10) / 10),
      capacityPct: Math.round((meetingMin / (5 * (DAY_END - DAY_START))) * 100), days,
    };
  });
  const totalCost = Math.round(occ.reduce((s, o) => s + o.cost, 0));
  const personMin = people.reduce((s, p) => s + p.meetingMin, 0);
  const categories = CATEGORIES.map((c) => {
    const os = occ.filter((o) => o.category === c);
    return { category: c, count: os.length, personHours: Math.round(os.reduce((s, o) => s + ((o.end - o.start) * (o.attendees.length + o.guests)) / 60, 0) * 10) / 10, cost: Math.round(os.reduce((s, o) => s + o.cost, 0)) };
  }).filter((c) => c.count > 0);
  const byDay = workdays.map((date) => { const os = occ.filter((o) => o.date === date); return { date, meetings: os.length, cost: Math.round(os.reduce((s, o) => s + o.cost, 0)) }; });
  const capacityPct = Math.round((personMin / (team.length * 5 * (DAY_END - DAY_START))) * 100);
  return { week, today: todayIso(), occurrences: occ, people, totals: { meetings: occ.length, totalCost, personHours: Math.round((personMin / 60) * 10) / 10, capacityPct, focusHours: Math.round(people.reduce((s, p) => s + p.focusMin, 0) / 6) / 10 }, categories, byDay };
}

/** Plain-language nudges for one person (or the team when member is undefined). */
export function nudges(a: ReturnType<typeof analyseWeek>, memberId?: number): { tone: 'warn' | 'tip' | 'good'; text: string }[] {
  const out: { tone: 'warn' | 'tip' | 'good'; text: string }[] = [];
  const people = memberId ? a.people.filter((p) => p.member.id === memberId) : a.people;
  for (const p of people) {
    const first = p.member.name.split(' ')[0];
    if (p.overBudgetH > 0) out.push({ tone: 'warn', text: `${first} is ${p.overBudgetH}h over a ${p.member.budget_h}h weekly meeting budget.` });
    const noFocus = p.days.filter((d) => d.focus.length === 0);
    if (noFocus.length >= 2) out.push({ tone: 'warn', text: `${first} has no 2-hour focus block on ${noFocus.length} of 5 days.` });
    if (p.backToBack >= 3) out.push({ tone: 'tip', text: `${first} has ${p.backToBack} back-to-back hand-offs. Try 25/50-minute defaults.` });
    if (p.afterHours > 0) out.push({ tone: 'tip', text: `${first} has ${p.afterHours} meeting${p.afterHours > 1 ? 's' : ''} outside 09:00-17:30.` });
  }
  const quiet = a.byDay.reduce((m, d) => (d.meetings < m.meetings ? d : m), a.byDay[0]);
  if (!memberId && quiet) out.push({ tone: 'tip', text: `${new Date(`${quiet.date}T00:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' })} is the lightest day (${quiet.meetings} meetings). Protect it as a no-meeting day.` });
  if (!out.some((n) => n.tone === 'warn')) out.push({ tone: 'good', text: 'Healthy week: every budget is met and focus time is protected.' });
  return out.slice(0, memberId ? 6 : 8);
}

export type Action = 'shorten' | 'biweekly' | 'trim' | 'cancel';
export interface Suggestion { action: Action; label: string; why: string; hoursYear: number; dollarsYear: number }

function yearly(s: Series, rates: Map<number, number>) {
  const n = PER_YEAR[s.cadence];
  return { hours: Math.round(((s.minutes / 60) * (s.attendees.length + s.guests) * n) * 10) / 10, dollars: Math.round(sittingCost(s.minutes, s.attendees, s.guests, rates) * n) };
}
function after(s: Series, action: Action): Series {
  switch (action) {
    case 'shorten': return { ...s, minutes: s.cadence === 'daily' ? 15 : s.minutes >= 90 ? 60 : s.minutes >= 60 ? 45 : 25 };
    case 'biweekly': return { ...s, cadence: 'biweekly' };
    case 'trim': return { ...s, attendees: [s.organizer, ...s.attendees.filter((a) => a !== s.organizer)].slice(0, 5) };
    case 'cancel': return { ...s, active: 0 };
  }
}
const ACTION_LABEL = (s: Series, a: Action) => ({
  shorten: `Shorten to ${after(s, 'shorten').minutes} min`, biweekly: 'Meet every other week', trim: 'Trim to 5 teammates', cancel: 'Cancel the series',
}[a]);

export function suggestions(s: Series, rates: Map<number, number>): Suggestion[] {
  if (s.cadence === 'once' || !s.active) return [];
  const base = yearly(s, rates);
  const saved = (a: Action) => { const y = a === 'cancel' ? { hours: 0, dollars: 0 } : yearly(after(s, a), rates); return { hoursYear: Math.round((base.hours - y.hours) * 10) / 10, dollarsYear: base.dollars - y.dollars }; };
  const out: Suggestion[] = [];
  const n = s.attendees.length + s.guests;
  if ((s.cadence === 'daily' && s.minutes > 15) || (s.cadence !== 'daily' && s.minutes >= 60 && n >= 4))
    out.push({ action: 'shorten', label: ACTION_LABEL(s, 'shorten'), why: s.cadence === 'daily' ? 'Stand-ups past 15 minutes turn into status meetings.' : `${n} people for ${s.minutes} minutes: most agendas fit in less.`, ...saved('shorten') });
  if (s.cadence === 'weekly' && ['team-sync', 'review', 'planning'].includes(s.category) && n >= 6)
    out.push({ action: 'biweekly', label: ACTION_LABEL(s, 'biweekly'), why: `A ${n}-person ${s.category.replace('-', ' ')} rarely needs a weekly slot. Async notes can cover the off weeks.`, ...saved('biweekly') });
  if (n >= 8 && s.attendees.length > 5) out.push({ action: 'trim', label: ACTION_LABEL(s, 'trim'), why: `${n} invitees: past 7 people, decision-making slows down (Bain's "rule of 7"). Share notes instead.`, ...saved('trim') });
  out.push({ action: 'cancel', label: ACTION_LABEL(s, 'cancel'), why: 'Cancel it and see who notices. You can always undo.', ...saved('cancel') });
  return out;
}

export function audit(ws: string) {
  const team = members(ws); const rates = new Map(team.map((m) => [m.id, m.rate]));
  const list = allSeries(ws).filter((s) => s.cadence !== 'once').map((s) => {
    const y = yearly(s, rates);
    return { ...s, sitting: sittingCost(s.minutes, s.attendees, s.guests, rates), hoursYear: y.hours, dollarsYear: y.dollars, suggestions: suggestions(s, rates) };
  }).sort((a, b) => b.dollarsYear - a.dollarsYear);
  const changes = getDb().prepare('SELECT id, series_id, action, label, hours_year, dollars_year, created_at, undone FROM changes WHERE ws = ? ORDER BY id DESC').all(ws) as Row[];
  const live = changes.filter((c) => !c.undone);
  return {
    series: list, changes,
    reclaimed: { hoursYear: Math.round(live.reduce((s, c) => s + Number(c.hours_year), 0) * 10) / 10, dollarsYear: Math.round(live.reduce((s, c) => s + Number(c.dollars_year), 0)), changes: live.length },
    totals: { hoursYear: Math.round(list.reduce((s, x) => s + x.hoursYear, 0)), dollarsYear: list.reduce((s, x) => s + x.dollarsYear, 0) },
  };
}

function writeSeries(ws: string, s: Series) {
  getDb().prepare('UPDATE series SET minutes = ?, cadence = ?, attendees = ?, active = ? WHERE ws = ? AND id = ?').run(s.minutes, s.cadence, JSON.stringify(s.attendees), s.active, ws, s.id);
}

export function applyAction(ws: string, seriesId: number, action: Action) {
  const s = seriesById(ws, seriesId);
  const rates = new Map(members(ws).map((m) => [m.id, m.rate]));
  const sug = suggestions(s, rates).find((x) => x.action === action);
  if (!sug) throw new AppError(`"${action}" does not apply to ${s.title}`);
  writeSeries(ws, after(s, action));
  const r = getDb().prepare('INSERT INTO changes (ws, series_id, action, label, before_json, hours_year, dollars_year, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(ws, s.id, action, `${s.title}: ${sug.label}`, JSON.stringify(s), sug.hoursYear, sug.dollarsYear, new Date().toISOString());
  return { changeId: Number(r.lastInsertRowid), ...sug };
}

export function undoChange(ws: string, changeId: number) {
  const c = getDb().prepare('SELECT * FROM changes WHERE ws = ? AND id = ? AND undone = 0').get(ws, changeId) as Row | undefined;
  if (!c) throw new AppError('Change not found or already undone', 404);
  const later = getDb().prepare('SELECT id FROM changes WHERE ws = ? AND series_id = ? AND id > ? AND undone = 0').get(ws, c.series_id as number, changeId);
  if (later) throw new AppError('Undo the newer change to this meeting first');
  writeSeries(ws, JSON.parse(String(c.before_json)) as Series);
  getDb().prepare('UPDATE changes SET undone = 1 WHERE id = ?').run(changeId);
  return { ok: true };
}

export interface NewMeeting { title: string; category?: Category; minutes: number; cadence: Cadence; date: string; time: string; attendees: number[]; guests: number; source?: string }
export function addMeeting(ws: string, m: NewMeeting): Series {
  const team = members(ws); const ids = new Set(team.map((t) => t.id));
  const attendees = [...new Set(m.attendees.filter((a) => ids.has(a)))];
  if (!attendees.length) throw new AppError('Invite at least one teammate');
  const r = getDb().prepare('INSERT INTO series (ws, title, category, minutes, cadence, weekday, time, start_date, organizer, attendees, guests, source) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(ws, m.title, m.category ?? classify(m.title, m.guests, attendees.length), m.minutes, m.cadence, dow(m.date), m.time, m.date, attendees[0], JSON.stringify(attendees), m.guests, m.source ?? 'manual');
  return seriesById(ws, Number(r.lastInsertRowid));
}
export function removeMeeting(ws: string, id: number) {
  return getDb().prepare('DELETE FROM series WHERE ws = ? AND id = ?').run(ws, id).changes > 0;
}
export function updateMember(ws: string, id: number, patch: { rate?: number; budget_h?: number }) {
  const m = members(ws).find((x) => x.id === id); if (!m) throw new AppError('Teammate not found', 404);
  getDb().prepare('UPDATE members SET rate = ?, budget_h = ? WHERE ws = ? AND id = ?').run(patch.rate ?? m.rate, patch.budget_h ?? m.budget_h, ws, id);
  return members(ws).find((x) => x.id === id)!;
}

/** Keyword classifier used for imported events. */
export function classify(title: string, guests = 0, attendees = 2): Category {
  const t = title.toLowerCase();
  if (/interview|screen|onsite|candidate/.test(t)) return 'interview';
  if (/1:1|1-1|one[- ]on[- ]one|1on1|catch[- ]?up/.test(t)) return 'one-on-one';
  if (/planning|roadmap|okr|kickoff|kick-off|grooming|refinement/.test(t)) return 'planning';
  if (/review|crit|retro|demo day|postmortem|post-mortem/.test(t)) return 'review';
  if (/coffee|lunch|social|happy hour|birthday|offsite fun|games/.test(t)) return 'social';
  if (guests > 0 || /customer|client|vendor|partner|sales|investor|demo/.test(t)) return 'external';
  if (attendees === 2) return 'one-on-one';
  return 'team-sync';
}

/* ---------------------------------- seed ---------------------------------- */
const TEAM: Omit<Member, 'id'>[] = [
  { name: 'Maya Ortiz', role: 'Engineering manager', email: 'maya@kestrel.dev', rate: 98, budget_h: 14, color: '#DFFF3A', is_me: 1 },
  { name: 'Dev Raman', role: 'Staff engineer', email: 'dev@kestrel.dev', rate: 112, budget_h: 8, color: '#A99BF0', is_me: 0 },
  { name: 'Lena Brooks', role: 'Product manager', email: 'lena@kestrel.dev', rate: 90, budget_h: 16, color: '#F26B5B', is_me: 0 },
  { name: 'Theo Kim', role: 'Product designer', email: 'theo@kestrel.dev', rate: 78, budget_h: 10, color: '#F7A8D8', is_me: 0 },
  { name: 'Priya Shah', role: 'Backend engineer', email: 'priya@kestrel.dev', rate: 84, budget_h: 8, color: '#6FA8F5', is_me: 0 },
  { name: 'Sam Okafor', role: 'Frontend engineer', email: 'sam@kestrel.dev', rate: 80, budget_h: 8, color: '#BDEFD5', is_me: 0 },
  { name: 'Ana Ruiz', role: 'Data analyst', email: 'ana@kestrel.dev', rate: 72, budget_h: 9, color: '#F9D65C', is_me: 0 },
];
// [title, category, minutes, cadence, weekday, time, attendee indexes, guests, weekOffset (once only)]
type SeedRow = [string, Category, number, Cadence, number, string, number[], number, number?];
const SERIES: SeedRow[] = [
  ['Daily stand-up', 'team-sync', 30, 'daily', 0, '09:30', [0, 1, 4, 5, 6], 0],
  ['Product sync', 'team-sync', 60, 'weekly', 2, '11:00', [2, 0, 1, 3, 4, 5, 6], 0],
  ['Sprint planning', 'planning', 90, 'biweekly', 1, '10:00', [2, 0, 1, 3, 4, 5, 6], 0],
  ['Sprint retro', 'review', 60, 'biweekly', 5, '15:00', [0, 1, 2, 3, 4, 5, 6], 0],
  ['Roadmap review', 'planning', 90, 'weekly', 4, '13:00', [2, 0, 1, 3, 6], 2],
  ['Design crit', 'review', 60, 'weekly', 3, '14:00', [3, 2, 5, 0, 1, 4], 0],
  ['1:1 Maya / Dev', 'one-on-one', 30, 'weekly', 1, '14:00', [0, 1], 0],
  ['1:1 Maya / Priya', 'one-on-one', 30, 'weekly', 2, '15:00', [0, 4], 0],
  ['1:1 Maya / Sam', 'one-on-one', 30, 'weekly', 3, '11:30', [0, 5], 0],
  ['1:1 Maya / Ana', 'one-on-one', 30, 'weekly', 4, '16:00', [0, 6], 0],
  ['Leadership sync', 'team-sync', 45, 'weekly', 1, '16:30', [0, 2], 3],
  ['Metrics deep-dive', 'review', 60, 'weekly', 3, '16:00', [6, 2, 0, 1, 4, 5, 3], 1],
  ['All-hands', 'team-sync', 60, 'monthly', 4, '17:00', [0, 1, 2, 3, 4, 5, 6], 12],
  ['Coffee roulette', 'social', 30, 'biweekly', 5, '12:30', [3, 5, 6], 0],
  ['Customer call: Brightline', 'external', 45, 'once', 2, '10:00', [2, 0], 2, 0],
  ['Interview: senior frontend', 'interview', 60, 'once', 3, '10:00', [0, 5], 1, 0],
  ['Vendor demo: observability', 'external', 30, 'once', 5, '11:00', [1, 4], 2, 0],
  ['Partner kickoff: Northwind', 'external', 60, 'once', 1, '11:30', [2, 0, 6], 3, 1],
];

export function ensureWorkspace(ws: string) {
  const db = getDb();
  if (db.prepare('SELECT 1 FROM workspaces WHERE ws = ?').get(ws)) return;
  db.exec('BEGIN');
  try {
    db.prepare('INSERT INTO workspaces (ws, team, created_at) VALUES (?, ?, ?)').run(ws, 'Kestrel Labs', new Date().toISOString());
    const ins = db.prepare('INSERT INTO members (ws, name, role, email, rate, budget_h, color, is_me) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    const ids = TEAM.map((m) => Number(ins.run(ws, m.name, m.role, m.email, m.rate, m.budget_h, m.color, m.is_me).lastInsertRowid));
    const thisWeek = weekStart(todayIso()); const origin = addDays(thisWeek, -56);
    const sIns = db.prepare('INSERT INTO series (ws, title, category, minutes, cadence, weekday, time, start_date, organizer, attendees, guests) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    for (const [title, cat, minutes, cadence, weekday, time, att, guests, wk] of SERIES) {
      const a = att.map((i) => ids[i]);
      const start = cadence === 'once' ? addDays(thisWeek, (wk ?? 0) * 7 + weekday - 1) : origin;
      sIns.run(ws, title, cat, minutes, cadence, cadence === 'daily' ? 1 : weekday, time, start, a[0], JSON.stringify(a), guests);
    }
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
}

export function resetWorkspace(ws: string) {
  const db = getDb();
  for (const t of ['changes', 'series', 'members', 'workspaces']) db.prepare(`DELETE FROM ${t} WHERE ws = ?`).run(ws);
  ensureWorkspace(ws);
}
