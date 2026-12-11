import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, CAT, CADENCE, addDays, clock, fmt, hm, usd, type Occurrence, type State } from '../api';
import { CountUp, Reveal, withViewTransition } from '../motion';
import { PillToggle } from '../components/PillToggle';
import { AddMeeting } from '../components/AddMeeting';

const DAY0 = 8 * 60; const DAY1 = 18 * 60; const SPAN = DAY1 - DAY0;

/** Assign overlapping meetings to side-by-side lanes. */
function lanes(list: Occurrence[]) {
  const out: { o: Occurrence; lane: number; lanes: number }[] = []; let group: { o: Occurrence; lane: number }[] = []; let groupEnd = -1;
  const flush = () => { const n = Math.max(1, ...group.map((g) => g.lane + 1)); for (const g of group) out.push({ ...g, lanes: n }); group = []; };
  for (const o of list) {
    if (o.start >= groupEnd) { flush(); groupEnd = o.end; } else groupEnd = Math.max(groupEnd, o.end);
    const used = new Set(group.filter((g) => g.o.end > o.start).map((g) => g.lane)); let lane = 0; while (used.has(lane)) lane++;
    group.push({ o, lane });
  }
  flush(); return out;
}

export function Week() {
  const [week, setWeek] = useState<string | null>(null);
  const [member, setMember] = useState<number>(0);
  const [s, setS] = useState<State | null>(null);
  const [sel, setSel] = useState<Occurrence | null>(null);
  const [toast, setToast] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => { document.title = 'Week view · Minutely'; }, []);
  const load = useCallback(async () => {
    try { const q = new URLSearchParams(); if (week) q.set('week', week); if (member) q.set('member', String(member)); const d = await api<State>(`/api/state?${q}`); withViewTransition(() => setS(d)); }
    catch (e) { setErr((e as Error).message); }
  }, [week, member]);
  useEffect(() => { load(); }, [load]);
  const person = s?.people.find((p) => p.member.id === member);
  const occ = useMemo(() => (s ? s.occurrences.filter((o) => !member || o.attendees.includes(member)) : []), [s, member]);
  const maxCat = Math.max(1, ...(s?.categories.map((c) => c.cost) ?? [1]));
  if (err) return <main id="main" className="app"><p className="err" role="alert">{err}</p></main>;
  if (!s) return <main id="main" className="app"><p className="hud">LOADING TELEMETRY…</p></main>;
  const t = person ? { cost: person.cost, hours: Math.round(person.meetingMin / 6) / 10, cap: person.capacityPct, focus: Math.round(person.focusMin / 6) / 10, n: occ.length } : { cost: s.totals.totalCost, hours: s.totals.personHours, cap: s.totals.capacityPct, focus: s.totals.focusHours, n: s.totals.meetings };
  const del = async (o: Occurrence) => { await api(`/api/meetings/${o.seriesId}`, { method: 'DELETE' }); setSel(null); setToast(`Removed “${o.title}”${o.cadence !== 'once' ? ' (whole series)' : ''}`); load(); };
  return (
    <main id="main" className="app">
      <div className="app__head">
        <div>
          <p className="hud">{s.team.toUpperCase()} · WEEK OF {fmt(s.week, { day: 'numeric', month: 'short', year: 'numeric' }).toUpperCase()}</p>
          <h1 className="h2">{person ? <>{person.member.name.split(' ')[0]}'s <span className="serif">week</span></> : <>The team's <span className="serif">week</span></>}</h1>
        </div>
        <div className="weeknav" role="group" aria-label="Choose week">
          <button className="btn btn--ghost btn--sm" onClick={() => setWeek(s.prevWeek)} aria-label="Previous week">←</button>
          <span className="weeknav__l">{fmt(s.week)} – {fmt(addDays(s.week, 4))}</span>
          <button className="btn btn--ghost btn--sm" onClick={() => setWeek(s.nextWeek)} aria-label="Next week">→</button>
          {s.week !== s.thisWeek && <button className="btn btn--ghost btn--sm" onClick={() => setWeek(s.thisWeek)}>This week</button>}
        </div>
      </div>
      <div className="scrollx"><PillToggle id="member" label="Whose calendar" value={member} onChange={(v) => withViewTransition(() => setMember(v))} options={[{ value: 0, label: 'Team' }, ...s.members.map((m) => ({ value: m.id, label: m.name.split(' ')[0] + (m.is_me ? ' (you)' : '') }))]} /></div>

      <div className="kpis">
        <div className="kpi tile--lime"><span className="kpi__n">$<CountUp to={t.cost} /></span><span className="kpi__l">meeting cost this week</span></div>
        <div className="kpi tile--lilac"><span className="kpi__n"><CountUp to={t.hours} decimals={1} />h</span><span className="kpi__l">{person ? 'in meetings' : 'person-hours in meetings'} · {t.n} meetings</span></div>
        <div className="kpi tile--coral"><span className="kpi__n"><CountUp to={t.cap} />%</span><span className="kpi__l">of working hours in meetings</span></div>
        <div className="kpi tile--yellow"><span className="kpi__n"><CountUp to={t.focus} decimals={1} />h</span><span className="kpi__l">focus time left in 2h+ blocks</span></div>
      </div>

      <div className="weekgrid card" role="group" aria-label="Meetings this week, 08:00 to 18:00">
        <div className="weekgrid__hours" aria-hidden="true">{[8, 10, 12, 14, 16, 18].map((h) => <span key={h} style={{ top: `${((h * 60 - DAY0) / SPAN) * 100}%` }}>{String(h).padStart(2, '0')}:00</span>)}</div>
        {[0, 1, 2, 3, 4].map((i) => {
          const date = addDays(s.week, i); const list = lanes(occ.filter((o) => o.date === date));
          const pd = person?.days.find((d) => d.date === date);
          return (
            <div key={date} className={`weekgrid__day ${date === s.today ? 'is-today' : ''}`}>
              <h2 className="weekgrid__dh">{fmt(date, { weekday: 'short' })} <span>{fmt(date, { day: 'numeric' })}</span></h2>
              <div className="weekgrid__col">
                {pd?.focus.map((f) => { const a = +f.start.slice(0, 2) * 60 + +f.start.slice(3); const b = +f.end.slice(0, 2) * 60 + +f.end.slice(3); return <div key={f.start} className="focus" style={{ top: `${((a - DAY0) / SPAN) * 100}%`, height: `${((b - a) / SPAN) * 100}%` }}><span>focus {hm(b - a)}</span></div>; })}
                {list.map(({ o, lane, lanes: n }) => (
                  <button key={`${o.seriesId}-${o.date}`} type="button" className="mtg" onClick={() => setSel(o)} aria-label={`${o.title}, ${clock(o.start)} to ${clock(o.end)}, ${usd(o.cost)}`}
                    style={{ top: `${((o.start - DAY0) / SPAN) * 100}%`, height: `${((o.end - o.start) / SPAN) * 100}%`, left: `${(lane / n) * 100}%`, width: `${100 / n}%`, background: CAT[o.category].color }}>
                    <span className="mtg__t">{o.title}</span><span className="mtg__c">{usd(o.cost)}</span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      {sel && (
        <div className="card detail" role="dialog" aria-labelledby="detail-h">
          <p className="hud">{CAT[sel.category].label.toUpperCase()} · {CADENCE[sel.cadence].toUpperCase()}</p>
          <h2 id="detail-h" className="h3">{sel.title}</h2>
          <p>{fmt(sel.date, { weekday: 'long', day: 'numeric', month: 'long' })}, {clock(sel.start)}–{clock(sel.end)} · {sel.attendees.length} teammates{sel.guests ? ` + ${sel.guests} guests` : ''}</p>
          <p className="detail__who">{sel.attendees.map((id) => s.members.find((m) => m.id === id)?.name.split(' ')[0]).join(', ')}</p>
          <p className="detail__cost"><strong>{usd(sel.cost)}</strong> per sitting</p>
          <div className="row"><button className="btn btn--ghost btn--sm" onClick={() => setSel(null)}>Close</button><button className="btn btn--coral btn--sm" onClick={() => del(sel)}>Delete {sel.cadence !== 'once' ? 'series' : 'meeting'}</button></div>
        </div>
      )}
      {toast && <p className="toast" role="status" onAnimationEnd={() => setToast('')}>{toast}</p>}

      <div className="split">
        <Reveal className="card">
          <h2 className="h3">Where the money goes</h2>
          <ul className="bars">
            {[...s.categories].sort((a, b) => b.cost - a.cost).map((c) => (
              <li key={c.category}><span className="bars__l">{CAT[c.category].label}</span>
                <span className="bars__track"><span className="bars__fill" style={{ width: `${(c.cost / maxCat) * 100}%`, background: CAT[c.category].color }} /></span>
                <span className="bars__v">{usd(c.cost)} · {c.personHours}h</span></li>
            ))}
          </ul>
        </Reveal>
        <Reveal className="card" delay={80}>
          <h2 className="h3">Nudges</h2>
          <ul className="nudges">{s.nudges.map((n, i) => <li key={i} className={`nudge nudge--${n.tone}`}><span aria-hidden="true">{n.tone === 'warn' ? '⚠️' : n.tone === 'tip' ? '💡' : '✅'}</span> {n.text}</li>)}</ul>
        </Reveal>
      </div>

      <Reveal className="card">
        <h2 className="h3">Team capacity</h2>
        <ul className="cap">
          {s.people.map((p) => (
            <li key={p.member.id}>
              <span className="cap__dot" style={{ background: p.member.color }} aria-hidden="true" />
              <span className="cap__n">{p.member.name}<small>{p.member.role}</small></span>
              <span className="cap__g" role="progressbar" aria-valuenow={p.capacityPct} aria-valuemin={0} aria-valuemax={100} aria-label={`${p.member.name} capacity in meetings`}><span style={{ width: `${Math.min(100, p.capacityPct)}%`, background: p.overBudgetH ? '#F26B5B' : p.member.color }} /></span>
              <span className="cap__v">{hm(p.meetingMin)} / {p.member.budget_h}h {p.overBudgetH ? <b className="badge badge--coral">+{p.overBudgetH}h</b> : <b className="badge">ok</b>}</span>
              <span className="cap__f">{p.focusBlocks} focus blocks</span>
            </li>
          ))}
        </ul>
      </Reveal>

      <AddMeeting members={s.members} week={s.week} onDone={(m) => { setToast(m); load(); }} />
    </main>
  );
}
