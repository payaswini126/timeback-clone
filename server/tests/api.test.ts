import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../src/app.js';
import { classify, focusGaps, meetsOn } from '../src/core.js';
import { parseIcs } from '../src/ics.js';

const W = (id: string) => ({ 'x-workspace': `test-ws-${id}` });

describe('calendar rules', () => {
  it('expands cadences', () => {
    const s = { cadence: 'biweekly' as const, weekday: 1, start_date: '2026-10-12' };
    expect(meetsOn(s, '2026-10-12')).toBe(true);
    expect(meetsOn(s, '2026-10-19')).toBe(false);
    expect(meetsOn(s, '2026-10-26')).toBe(true);
    expect(meetsOn({ cadence: 'monthly', weekday: 4, start_date: '2026-01-01' }, '2026-12-03')).toBe(true);
    expect(meetsOn({ cadence: 'monthly', weekday: 4, start_date: '2026-01-01' }, '2026-12-10')).toBe(false);
    expect(meetsOn({ cadence: 'daily', weekday: 1, start_date: '2026-01-01' }, '2026-12-12')).toBe(false);
  });
  it('finds focus gaps inside the working day', () => {
    const g = focusGaps([{ start: 570, end: 600 }, { start: 660, end: 720 }, { start: 690, end: 750 }]);
    expect(g).toEqual([{ start: 540, end: 570 }, { start: 600, end: 660 }, { start: 750, end: 1050 }]);
  });
  it('classifies titles', () => {
    expect(classify('1:1 Maya / Dev')).toBe('one-on-one');
    expect(classify('Q1 roadmap planning')).toBe('planning');
    expect(classify('Interview: backend')).toBe('interview');
    expect(classify('Sync with Acme', 2, 3)).toBe('external');
  });
});

describe('week analysis', () => {
  it('prices the seeded week', async () => {
    const r = await request(app).get('/api/state?week=2026-12-09').set(W('week'));
    expect(r.status).toBe(200);
    expect(r.body.week).toBe('2026-12-07');
    expect(r.body.members).toHaveLength(7);
    expect(r.body.totals.meetings).toBeGreaterThanOrEqual(18);
    // stand-up: 5 people x 0.5h, rates 98+112+84+80+72 = 446/h -> $223 per sitting
    const su = r.body.occurrences.find((o: { title: string }) => o.title === 'Daily stand-up');
    expect(su.cost).toBe(223);
    expect(r.body.nudges.length).toBeGreaterThan(0);
  });
});

describe('audit', () => {
  it('suggests, applies and undoes a change', async () => {
    const a = await request(app).get('/api/audit').set(W('audit'));
    const su = a.body.series.find((s: { title: string }) => s.title === 'Daily stand-up');
    expect(su.dollarsYear).toBe(223 * 250);
    const shorten = su.suggestions.find((s: { action: string }) => s.action === 'shorten');
    expect(shorten.label).toBe('Shorten to 15 min');
    expect(shorten.dollarsYear).toBe(Math.round(223 * 250 / 2));
    const ap = await request(app).post('/api/audit/apply').set(W('audit')).send({ seriesId: su.id, action: 'shorten' });
    expect(ap.status).toBe(201);
    const b = await request(app).get('/api/audit').set(W('audit'));
    expect(b.body.reclaimed.dollarsYear).toBe(shorten.dollarsYear);
    expect(b.body.series.find((s: { id: number }) => s.id === su.id).minutes).toBe(15);
    const u = await request(app).post(`/api/changes/${ap.body.changeId}/undo`).set(W('audit'));
    expect(u.status).toBe(200);
    const c = await request(app).get('/api/audit').set(W('audit'));
    expect(c.body.reclaimed.dollarsYear).toBe(0);
    expect(c.body.series.find((s: { id: number }) => s.id === su.id).minutes).toBe(30);
  });
  it('rejects actions that do not apply', async () => {
    const a = await request(app).get('/api/audit').set(W('audit2'));
    const one = a.body.series.find((s: { title: string }) => s.title === '1:1 Maya / Dev');
    const r = await request(app).post('/api/audit/apply').set(W('audit2')).send({ seriesId: one.id, action: 'trim' });
    expect(r.status).toBe(422);
  });
});

describe('ics import', () => {
  it('parses folded lines, durations, rrules and skips all-day and cancelled events', () => {
    const ics = 'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART:20261214T100000\r\nDURATION:PT45M\r\nSUMMARY:Long\r\n  title\r\nRRULE:FREQ=WEEKLY;INTERVAL=2\r\nATTENDEE;CN=A:mailto:a@x.com\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nDTSTART;VALUE=DATE:20261215\r\nSUMMARY:Holiday\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nDTSTART:20261215T100000\r\nDTEND:20261215T110000\r\nSTATUS:CANCELLED\r\nSUMMARY:Gone\r\nEND:VEVENT\r\nEND:VCALENDAR';
    const r = parseIcs(ics);
    expect(r.events).toEqual([{ title: 'Long title', date: '2026-12-14', time: '10:00', minutes: 45, cadence: 'biweekly', emails: ['a@x.com'], until: undefined }]);
    expect(r.skipped.map((s) => s.reason)).toEqual(['all-day event', 'cancelled']);
  });
  it('imports the sample file end to end', async () => {
    const ics = (await request(app).get('/api/sample.ics')).text;
    const r = await request(app).post('/api/import').set(W('ics')).send({ ics });
    expect(r.status).toBe(201);
    expect(r.body.imported).toBe(3);
    const pricing = r.body.meetings.find((m: { title: string }) => m.title === 'Pricing working group');
    expect(pricing.attendees).toHaveLength(4);
    expect(pricing.guests).toBe(1);
    expect(pricing.cadence).toBe('weekly');
    const bad = await request(app).post('/api/import').set(W('ics')).send({ ics: 'hello this is not a calendar file' });
    expect(bad.status).toBe(400);
  });
});

describe('api', () => {
  it('health and 404 are JSON', async () => {
    expect((await request(app).get('/api/health')).body.ok).toBe(true);
    expect((await request(app).get('/api/nope')).status).toBe(404);
  });
});
