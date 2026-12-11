/** Naive calendar maths on YYYY-MM-DD strings (UTC under the hood so time zones never shift a day). */
export const parse = (s: string) => new Date(`${s}T00:00:00Z`);
export const iso = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (s: string, n: number) => { const d = parse(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
export const dow = (s: string) => parse(s).getUTCDay(); // 0 = Sun
export const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(parse(s).getTime()) && iso(parse(s)) === s;
export const isTime = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
export const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
export const fromMin = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const daysBetween = (a: string, b: string) => Math.round((parse(b).getTime() - parse(a).getTime()) / 86400000);
/** Monday of the week containing s. */
export const weekStart = (s: string) => addDays(s, -((dow(s) + 6) % 7));
export function todayIso(): string {
  const t = process.env.MINUTELY_TODAY;
  return t && isDate(t) ? t : iso(new Date());
}
