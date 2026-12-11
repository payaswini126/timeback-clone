import { useEffect, useState } from 'react';
import { api, usd, type Member, type State } from '../api';

function Row({ m, onSaved }: { m: Member; onSaved: (msg: string) => void }) {
  const [rate, setRate] = useState(m.rate); const [budget, setBudget] = useState(m.budget_h);
  const dirty = rate !== m.rate || budget !== m.budget_h;
  const save = async () => { await api(`/api/members/${m.id}`, { method: 'PATCH', json: { rate, budget_h: budget } }); onSaved(`Saved ${m.name.split(' ')[0]}: ${usd(rate)}/h, ${budget}h meeting budget`); };
  return (
    <li className="team__row">
      <span className="cap__dot" style={{ background: m.color }} aria-hidden="true" />
      <span className="cap__n">{m.name}{m.is_me ? ' (you)' : ''}<small>{m.role} · {m.email}</small></span>
      <label className="field field--sm">Hourly rate (USD)<input type="number" min={0} max={1000} value={rate} onChange={(e) => setRate(+e.target.value)} /></label>
      <label className="field field--sm">Weekly meeting budget (h)<input type="number" min={0} max={40} step={0.5} value={budget} onChange={(e) => setBudget(+e.target.value)} /></label>
      <button className="btn btn--lime btn--sm" disabled={!dirty} onClick={save}>Save</button>
    </li>
  );
}

export function Team() {
  const [s, setS] = useState<State | null>(null); const [msg, setMsg] = useState('');
  const load = () => api<State>('/api/state').then(setS).catch((e) => setMsg((e as Error).message));
  useEffect(() => { document.title = 'Team settings · Minutely'; load(); }, []);
  const reset = async () => { await api('/api/reset', { method: 'POST' }); setMsg('Demo workspace reset to the sample team and calendar.'); load(); };
  return (
    <main id="main" className="app">
      <div className="app__head"><div><p className="hud">RATES · BUDGETS · DEMO DATA</p><h1 className="h2">Your <span className="serif">team</span></h1></div></div>
      <div className="card">
        <p>Rates turn minutes into dollars: use a loaded hourly cost (salary plus benefits divided by about 1,800 working hours). The weekly meeting budget is the most time each person wants in meetings; going over it raises a nudge. Guests outside the team are priced at $75/h.</p>
        {s && <ul className="team">{s.members.map((m) => <Row key={`${m.id}-${m.rate}-${m.budget_h}`} m={m} onSaved={(t) => { setMsg(t); load(); }} />)}</ul>}
        {msg && <p className="toast toast--static" role="status">{msg}</p>}
      </div>
      <div className="card card--coral">
        <h2 className="h3">Start over</h2>
        <p>Reset this browser's demo workspace: the sample team, its 18 meetings and an empty change log. The team and data are synthetic.</p>
        <button className="btn btn--ink" onClick={reset}>Reset demo data</button>
      </div>
    </main>
  );
}
