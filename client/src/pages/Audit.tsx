import { useCallback, useEffect, useState } from 'react';
import { api, CAT, CADENCE, WD, usd, type Audit as AuditT, type Action, type Member, type State } from '../api';
import { CountUp, Reveal, withViewTransition } from '../motion';

export function Audit() {
  const [a, setA] = useState<AuditT | null>(null);
  const [team, setTeam] = useState<Member[]>([]);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(0);
  useEffect(() => { document.title = 'Meeting audit · Minutely'; api<State>('/api/state').then((s) => setTeam(s.members)).catch(() => {}); }, []);
  const load = useCallback(async () => { const d = await api<AuditT>('/api/audit'); withViewTransition(() => setA(d)); }, []);
  useEffect(() => { load().catch((e) => setMsg((e as Error).message)); }, [load]);
  const apply = async (seriesId: number, action: Action, label: string) => {
    setBusy(seriesId);
    try { const r = await api<{ hoursYear: number; dollarsYear: number }>('/api/audit/apply', { json: { seriesId, action } }); setMsg(`${label}: ${r.hoursYear} person-hours and ${usd(r.dollarsYear)} a year taken back.`); await load(); }
    catch (e) { setMsg((e as Error).message); } finally { setBusy(0); }
  };
  const undo = async (id: number) => { try { await api(`/api/changes/${id}/undo`, { method: 'POST' }); setMsg('Undone.'); await load(); } catch (e) { setMsg((e as Error).message); } };
  if (!a) return <main id="main" className="app"><p className="hud">AUDITING…</p>{msg && <p className="err" role="alert">{msg}</p>}</main>;
  const max = Math.max(1, ...a.series.map((s) => s.dollarsYear));
  const names = (ids: number[]) => ids.map((id) => team.find((m) => m.id === id)?.name.split(' ')[0]).filter(Boolean).join(', ');
  return (
    <main id="main" className="app">
      <div className="app__head">
        <div><p className="hud">RECURRING MEETINGS · RANKED BY ANNUAL COST</p><h1 className="h2">The meeting <span className="serif">audit</span></h1></div>
      </div>
      <div className="kpis">
        <div className="kpi tile--lime"><span className="kpi__n"><CountUp to={a.reclaimed.hoursYear} decimals={1} />h</span><span className="kpi__l">person-hours taken back a year</span></div>
        <div className="kpi tile--yellow"><span className="kpi__n">$<CountUp to={a.reclaimed.dollarsYear} /></span><span className="kpi__l">saved a year · {a.reclaimed.changes} change{a.reclaimed.changes === 1 ? '' : 's'}</span></div>
        <div className="kpi tile--lilac"><span className="kpi__n"><CountUp to={a.totals.hoursYear} />h</span><span className="kpi__l">person-hours a year still booked</span></div>
        <div className="kpi tile--coral"><span className="kpi__n">$<CountUp to={a.totals.dollarsYear} /></span><span className="kpi__l">recurring meeting spend a year</span></div>
      </div>
      {msg && <p className="toast toast--static" role="status">{msg}</p>}
      <ol className="audit">
        {a.series.map((s, i) => (
          <Reveal as="li" key={s.id} delay={Math.min(i, 6) * 50} className="card audit__row">
            <div className="audit__top">
              <span className="audit__rank hud">#{i + 1}</span>
              <div className="audit__info">
                <h2 className="h3">{s.title}</h2>
                <p className="audit__meta"><span className="tag" style={{ background: CAT[s.category].color }}>{CAT[s.category].label}</span> {CADENCE[s.cadence]}{s.cadence !== 'daily' ? ` · ${WD[s.weekday]}` : ''} {s.time} · {s.minutes} min · {s.attendees.length} teammates{s.guests ? ` + ${s.guests} guests` : ''}</p>
                <p className="audit__who">{names(s.attendees)}</p>
              </div>
              <div className="audit__cost"><strong>{usd(s.dollarsYear)}</strong><span>/ year · {usd(s.sitting)} a sitting</span></div>
            </div>
            <span className="audit__bar" aria-hidden="true"><span style={{ width: `${(s.dollarsYear / max) * 100}%`, background: CAT[s.category].color }} /></span>
            <ul className="sugs">
              {s.suggestions.map((g) => (
                <li key={g.action}>
                  <button className={`sug sug--${g.action}`} disabled={busy === s.id} onClick={() => apply(s.id, g.action, g.label)} title={g.why}>
                    <span className="sug__l">{g.label}</span><span className="sug__v">−{g.hoursYear}h · −{usd(g.dollarsYear)}</span>
                  </button>
                  <p className="sug__why">{g.why}</p>
                </li>
              ))}
            </ul>
          </Reveal>
        ))}
      </ol>
      <section className="card" aria-labelledby="log-h">
        <h2 id="log-h" className="h3">Change log</h2>
        {a.changes.length === 0 ? <p>No changes yet. Apply a suggestion above and it shows up here, with undo.</p> : (
          <ul className="log">{a.changes.map((c) => (
            <li key={c.id} className={c.undone ? 'is-undone' : ''}><span>{c.label}</span><span className="log__v">−{c.hours_year}h · −{usd(c.dollars_year)}/yr</span>
              {c.undone ? <span className="badge">undone</span> : <button className="btn btn--ghost btn--sm" onClick={() => undo(c.id)}>Undo</button>}</li>
          ))}</ul>
        )}
      </section>
    </main>
  );
}
