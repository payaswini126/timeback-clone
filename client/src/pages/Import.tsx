import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, CADENCE, workspaceId, type Cadence } from '../api';

interface Result { imported: number; dryRun: boolean; meetings: { title: string; date?: string; start_date?: string; time: string; minutes: number; cadence: Cadence; attendees: number[]; guests: number }[]; skipped: { title: string; reason: string }[] }

export function Import() {
  const [text, setText] = useState('');
  const [res, setRes] = useState<Result | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { document.title = 'Import a calendar · Minutely'; }, []);
  const file = async (f: File | undefined) => { if (!f) return; if (f.size > 280_000) { setErr('That file is over 280 KB. Export a shorter date range.'); return; } setText(await f.text()); setRes(null); setErr(''); };
  const run = async (dryRun: boolean) => {
    setBusy(true); setErr('');
    try { setRes(await api<Result>('/api/import', { json: { ics: text, dryRun } })); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const sample = async () => { const r = await fetch('/api/sample.ics', { headers: { 'x-workspace': workspaceId() } }); setText(await r.text()); setRes(null); };
  return (
    <main id="main" className="app">
      <div className="app__head"><div><p className="hud">ICS · RFC 5545 · GOOGLE / OUTLOOK / APPLE</p><h1 className="h2">Import a <span className="serif">calendar</span></h1></div></div>
      <div className="split">
        <div className="card">
          <h2 className="h3">1. Pick an .ics file</h2>
          <p>Google Calendar: Settings → Import &amp; export → Export. Outlook: Calendar → Share → Publish → ICS. Nothing leaves this demo: the file is parsed by the Minutely API and stored in this browser's demo workspace.</p>
          <label className="drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); file(e.dataTransfer.files[0]); }}>
            <input type="file" accept=".ics,text/calendar" className="sr-only" onChange={(e) => file(e.target.files?.[0])} />
            <span aria-hidden="true">📥</span> Drop an .ics file here or <u>browse</u>
          </label>
          <p className="row"><button className="btn btn--ghost btn--sm" onClick={sample}>Load the sample calendar</button> <a className="link" href="/api/sample.ics" download>Download sample.ics</a></p>
          <label className="field field--wide">Or paste the calendar text<textarea rows={9} value={text} onChange={(e) => { setText(e.target.value); setRes(null); }} placeholder="BEGIN:VCALENDAR…" spellCheck={false} /></label>
          <div className="row">
            <button className="btn btn--ghost" disabled={busy || text.length < 20} onClick={() => run(true)}>Preview</button>
            <button className="btn btn--lime" disabled={busy || text.length < 20} onClick={() => run(false)}>Import meetings</button>
          </div>
          {err && <p className="err" role="alert">{err}</p>}
        </div>
        <div className="card" aria-live="polite">
          <h2 className="h3">2. What Minutely found</h2>
          {!res ? <p>Recurring rules (daily, weekly, every 2 weeks, monthly), DTEND or DURATION, folded lines and attendees are read. All-day, cancelled and finished events are skipped. Teammates are matched by e-mail (try maya@kestrel.dev); other addresses count as guests.</p> : (
            <>
              <p className="big">{res.dryRun ? 'Ready to import' : 'Imported'} <strong>{res.imported}</strong> meeting{res.imported === 1 ? '' : 's'}{res.skipped.length ? `, skipped ${res.skipped.length}` : ''}.</p>
              <ul className="imp">{res.meetings.map((m, i) => <li key={i}><strong>{m.title}</strong><span>{CADENCE[m.cadence]} · {m.date ?? m.start_date} {m.time} · {m.minutes} min · {m.attendees.length} teammates{m.guests ? ` + ${m.guests} guests` : ''}</span></li>)}</ul>
              {res.skipped.length > 0 && <><h3 className="h4">Skipped</h3><ul className="imp imp--skip">{res.skipped.map((s, i) => <li key={i}><strong>{s.title}</strong><span>{s.reason}</span></li>)}</ul></>}
              {!res.dryRun && <p className="row"><Link to="/app" className="btn btn--lime btn--sm">See them in the week</Link><Link to="/app/audit" className="btn btn--ghost btn--sm">Audit them</Link></p>}
            </>
          )}
        </div>
      </div>
    </main>
  );
}
