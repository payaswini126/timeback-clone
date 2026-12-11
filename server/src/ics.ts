import type { Cadence } from './core.js';
import { addDays, dow, isDate } from './time.js';

export interface IcsEvent { title: string; date: string; time: string; minutes: number; cadence: Cadence; emails: string[]; until?: string }

/** Unfold RFC 5545 content lines (continuation lines start with a space or tab). */
function unfold(text: string): string[] {
  return text.replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '').split('\n').map((l) => l.trimEnd()).filter(Boolean);
}
const unescape = (v: string) => v.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim();

/** Parse DTSTART/DTEND values: 20261214T093000, 20261214T093000Z or VALUE=DATE 20261214. Times are kept as wall-clock. */
function dt(v: string): { date: string; time: string | null } | null {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})\d{0,2}Z?)?$/.exec(v.trim());
  if (!m) return null;
  const date = `${m[1]}-${m[2]}-${m[3]}`;
  return isDate(date) ? { date, time: m[4] ? `${m[4]}:${m[5]}` : null } : null;
}
function duration(v: string): number | null {
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?$/.exec(v.trim());
  return m ? Number(m[1] ?? 0) * 1440 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : null;
}

export function parseIcs(text: string): { events: IcsEvent[]; skipped: { title: string; reason: string }[] } {
  if (!/BEGIN:VCALENDAR/i.test(text)) throw new Error('That does not look like an .ics calendar (no BEGIN:VCALENDAR)');
  const lines = unfold(text);
  const events: IcsEvent[] = []; const skipped: { title: string; reason: string }[] = [];
  let cur: Record<string, string[]> | null = null;
  for (const line of lines) {
    if (/^BEGIN:VEVENT$/i.test(line)) { cur = {}; continue; }
    if (/^END:VEVENT$/i.test(line)) {
      if (cur) {
        const title = unescape(cur.SUMMARY?.[0] ?? 'Untitled event');
        const start = dt(cur.DTSTART?.[0] ?? '');
        const end = cur.DTEND ? dt(cur.DTEND[0]) : null;
        const status = (cur.STATUS?.[0] ?? '').toUpperCase();
        let minutes: number | null = null;
        if (start?.time && end?.time && end.date === start.date) minutes = toMin(end.time) - toMin(start.time);
        else if (cur.DURATION) minutes = duration(cur.DURATION[0]);
        if (status === 'CANCELLED') skipped.push({ title, reason: 'cancelled' });
        else if (!start) skipped.push({ title, reason: 'no start date' });
        else if (!start.time) skipped.push({ title, reason: 'all-day event' });
        else if (!minutes || minutes <= 0 || minutes > 480) skipped.push({ title, reason: 'unsupported length' });
        else {
          const rule = Object.fromEntries((cur.RRULE?.[0] ?? '').split(';').filter(Boolean).map((kv) => kv.split('=') as [string, string]));
          let cadence: Cadence = 'once';
          if (rule.FREQ === 'DAILY') cadence = 'daily';
          else if (rule.FREQ === 'WEEKLY') cadence = rule.INTERVAL === '2' ? 'biweekly' : 'weekly';
          else if (rule.FREQ === 'MONTHLY') cadence = 'monthly';
          const until = rule.UNTIL ? dt(rule.UNTIL)?.date : undefined;
          const emails = (cur.ATTENDEE ?? []).concat(cur.ORGANIZER ?? []).map((a) => /mailto:([^\s;]+)/i.exec(a)?.[1]?.toLowerCase()).filter((e): e is string => !!e);
          events.push({ title, date: weekendSafe(start.date, cadence), time: start.time, minutes: Math.round(minutes), cadence, emails: [...new Set(emails)], until });
        }
      }
      cur = null; continue;
    }
    if (!cur) continue;
    const idx = line.indexOf(':'); if (idx < 0) continue;
    const name = line.slice(0, idx).split(';')[0].toUpperCase();
    (cur[name] ??= []).push(line.slice(idx + 1));
  }
  return { events, skipped };
}
const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
/** A daily series that starts on a weekend begins the next Monday. */
const weekendSafe = (date: string, c: Cadence) => (c === 'daily' && (dow(date) === 0 || dow(date) === 6) ? addDays(date, dow(date) === 6 ? 2 : 1) : date);
