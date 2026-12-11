const KEY = 'minutely-workspace';

export function workspaceId(): string {
  let id = '';
  try { id = localStorage.getItem(KEY) ?? ''; } catch { /* private mode */ }
  if (!/^[a-z0-9-]{6,48}$/.test(id)) { id = `ws-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`; try { localStorage.setItem(KEY, id); } catch { /* ignore */ } }
  return id;
}

export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, headers, ...rest } = init;
  const res = await fetch(path, {
    ...rest, method: init.method ?? (json !== undefined ? 'POST' : 'GET'),
    headers: { 'x-workspace': workspaceId(), ...(json !== undefined ? { 'content-type': 'application/json' } : {}), ...headers },
    body: json !== undefined ? JSON.stringify(json) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `Request failed (${res.status})`);
  return data as T;
}

export type Cadence = 'once' | 'daily' | 'weekly' | 'biweekly' | 'monthly';
export type Category = 'one-on-one' | 'team-sync' | 'planning' | 'external' | 'interview' | 'review' | 'social';
export interface Member { id: number; name: string; role: string; email: string; rate: number; budget_h: number; color: string; is_me: number }
export interface Occurrence { seriesId: number; title: string; category: Category; date: string; start: number; end: number; attendees: number[]; guests: number; cost: number; cadence: Cadence }
export interface PersonWeek { member: Member; meetingMin: number; focusMin: number; focusBlocks: number; cost: number; backToBack: number; afterHours: number; overBudgetH: number; capacityPct: number; days: { date: string; meetingMin: number; focus: { start: string; end: string }[] }[] }
export interface State {
  team: string; members: Member[]; week: string; today: string; thisWeek: string; prevWeek: string; nextWeek: string;
  occurrences: Occurrence[]; people: PersonWeek[]; totals: { meetings: number; totalCost: number; personHours: number; capacityPct: number; focusHours: number };
  categories: { category: Category; count: number; personHours: number; cost: number }[]; byDay: { date: string; meetings: number; cost: number }[];
  nudges: { tone: 'warn' | 'tip' | 'good'; text: string }[];
}
export type Action = 'shorten' | 'biweekly' | 'trim' | 'cancel';
export interface Suggestion { action: Action; label: string; why: string; hoursYear: number; dollarsYear: number }
export interface AuditSeries { id: number; title: string; category: Category; minutes: number; cadence: Cadence; weekday: number; time: string; attendees: number[]; guests: number; sitting: number; hoursYear: number; dollarsYear: number; suggestions: Suggestion[] }
export interface Change { id: number; series_id: number; action: Action; label: string; hours_year: number; dollars_year: number; created_at: string; undone: number }
export interface Audit { series: AuditSeries[]; changes: Change[]; reclaimed: { hoursYear: number; dollarsYear: number; changes: number }; totals: { hoursYear: number; dollarsYear: number } }

export const CAT: Record<Category, { label: string; color: string }> = {
  'one-on-one': { label: '1:1s', color: '#F7A8D8' }, 'team-sync': { label: 'Team syncs', color: '#A99BF0' }, planning: { label: 'Planning', color: '#F9D65C' },
  review: { label: 'Reviews', color: '#6FA8F5' }, external: { label: 'External', color: '#F26B5B' }, interview: { label: 'Interviews', color: '#BDEFD5' }, social: { label: 'Social', color: '#DFFF3A' },
};
export const CADENCE: Record<Cadence, string> = { once: 'One-off', daily: 'Every weekday', weekly: 'Weekly', biweekly: 'Every 2 weeks', monthly: 'Monthly' };
export const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const usd = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
export const hm = (min: number) => { const h = Math.floor(min / 60); const m = Math.round(min % 60); return h ? `${h}h${m ? ` ${m}m` : ''}` : `${m}m`; };
export const clock = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
export const fmt = (s: string, o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) => new Date(`${s}T00:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', ...o });
export const addDays = (s: string, n: number) => { const d = new Date(`${s}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const GUEST_RATE = 75;
