import { useMemo, useState } from 'react';
import { api, CADENCE, GUEST_RATE, usd, type Cadence, type Member } from '../api';

const PER_YEAR: Record<Cadence, number> = { once: 1, daily: 250, weekly: 50, biweekly: 25, monthly: 12 };

export function AddMeeting({ members, week, onDone }: { members: Member[]; week: string; onDone: (msg: string) => void }) {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(week);
  const [time, setTime] = useState('10:00');
  const [minutes, setMinutes] = useState(30);
  const [cadence, setCadence] = useState<Cadence>('weekly');
  const [att, setAtt] = useState<number[]>(members.filter((m) => m.is_me).map((m) => m.id));
  const [guests, setGuests] = useState(0);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const sitting = useMemo(() => Math.round((att.reduce((s, id) => s + (members.find((m) => m.id === id)?.rate ?? 0), 0) + guests * GUEST_RATE) * minutes / 60), [att, guests, minutes, members]);
  const toggle = (id: number) => setAtt((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try { await api('/api/meetings', { json: { title, date, time, minutes, cadence, attendees: att, guests } }); setTitle(''); onDone(`Added “${title}”`); }
    catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  return (
    <form className="card addm" onSubmit={submit} aria-labelledby="addm-h">
      <h2 id="addm-h" className="h3">Add a meeting</h2>
      <div className="grid2">
        <label className="field field--wide">Title<input required maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Pricing review" /></label>
        <label className="field">First date<input type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label className="field">Start<input type="time" required value={time} onChange={(e) => setTime(e.target.value)} /></label>
        <label className="field">Minutes<input type="number" min={5} max={480} step={5} required value={minutes} onChange={(e) => setMinutes(+e.target.value)} /></label>
        <label className="field">Repeats<select value={cadence} onChange={(e) => setCadence(e.target.value as Cadence)}>{Object.entries(CADENCE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className="field">Guests (outside team)<input type="number" min={0} max={50} value={guests} onChange={(e) => setGuests(+e.target.value)} /></label>
      </div>
      <fieldset className="chips"><legend>Teammates invited</legend>
        {members.map((m) => (
          <label key={m.id} className={`chip ${att.includes(m.id) ? 'is-on' : ''}`} style={{ ['--c' as string]: m.color }}>
            <input type="checkbox" className="sr-only" checked={att.includes(m.id)} onChange={() => toggle(m.id)} />{m.name.split(' ')[0]}
          </label>
        ))}
      </fieldset>
      <div className="addm__foot">
        <p className="addm__cost" aria-live="polite"><span className="hud">LIVE COST</span> <strong>{usd(sitting)}</strong> per sitting · <strong>{usd(sitting * PER_YEAR[cadence])}</strong>{cadence === 'once' ? ' total' : ' a year'}</p>
        <button className="btn btn--lime" disabled={busy || !att.length}>{busy ? 'Adding…' : 'Add to calendar'}</button>
      </div>
      {err && <p className="err" role="alert">{err}</p>}
    </form>
  );
}
