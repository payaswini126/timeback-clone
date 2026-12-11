import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { HeroOrbit } from '../components/HeroOrbit';
import { Footer } from '../components/Footer';
import { CountUp, Marquee, Reveal, TextEffect, Tilt, useMagnetic } from '../motion';
import { usd } from '../api';

function CostTicker() {
  const [people, setPeople] = useState(7);
  const [minutes, setMinutes] = useState(60);
  const [rate, setRate] = useState(88);
  const sitting = Math.round(people * rate * (minutes / 60));
  return (
    <div className="ticker">
      <div className="ticker__controls">
        <label>People in the room <output>{people}</output><input type="range" min={2} max={16} value={people} onChange={(e) => setPeople(+e.target.value)} /></label>
        <label>Length <output>{minutes} min</output><input type="range" min={15} max={120} step={15} value={minutes} onChange={(e) => setMinutes(+e.target.value)} /></label>
        <label>Blended hourly rate <output>{usd(rate)}</output><input type="range" min={30} max={200} step={2} value={rate} onChange={(e) => setRate(+e.target.value)} /></label>
      </div>
      <div className="ticker__out" aria-live="polite">
        <p className="hud">ONE SITTING</p><p className="ticker__big">{usd(sitting)}</p>
        <p className="hud">EVERY WEEK, FOR A YEAR</p><p className="ticker__mid">{usd(sitting * 50)}</p>
        <p className="ticker__note">{Math.round(people * minutes / 60 * 50)} person-hours a year. That is {Math.round(people * minutes / 60 * 50 / 40)} full work weeks.</p>
      </div>
    </div>
  );
}

export function Landing() {
  const cta = useMagnetic<HTMLAnchorElement>(0.25);
  useEffect(() => { document.title = 'Minutely: Meeting Cost & Focus Time (Timeback Clone)'; }, []);
  return (
    <main id="main">
      <section className="hero">
        <HeroOrbit />
        <div className="hero__copy">
          <p className="hud hero__tag">2026 EDITION · PROJECT NO.021 · CALENDAR TELEMETRY</p>
          <h1 className="hero__h1"><TextEffect text="Take your" /> <span className="serif">week</span> <TextEffect text="back." delay={0.2} /></h1>
          <p className="hero__lede">Minutely reads your team's calendar, prices every meeting in real dollars, finds the focus time that's left and tells you which recurring meetings to shorten, thin out or cancel.</p>
          <div className="hero__ctas">
            <Link ref={cta} to="/app" className="btn btn--lime">Open the demo week <span aria-hidden="true">↗</span></Link>
            <Link to="/app/import" className="btn btn--ghost">Import an .ics file</Link>
          </div>
          <ol className="hud hero__directions" aria-label="How to play with the orbit">
            <li>1. Hover a meeting to read its price</li><li>2. Click or drag to pop it</li><li>3. Scroll to tilt the orbit</li>
          </ol>
        </div>
        <span className="sticker sticker--coral" aria-hidden="true">stand-up = $223/day</span>
        <span className="sticker sticker--lilac" aria-hidden="true">no focus on Wed 😵</span>
        <a href="#cost" className="hud hero__scroll">SCROLL TO CONTINUE <span aria-hidden="true">↓</span></a>
      </section>

      <Marquee className="marquee--lime" items={['Real cost per sitting', 'Focus blocks of 2h+', 'Team capacity', 'Recurring meeting audit', 'One-click shorten', 'Undo anything', '.ics import', 'Weekly meeting budgets']} />

      <section id="cost" className="section editorial">
        <Reveal><p className="hud">01 · THE TRUE COST</p></Reveal>
        <Reveal delay={80}><h2 className="h2">A one-hour sync with seven people is a <span className="serif">seven-hour</span> meeting.</h2></Reveal>
        <Reveal delay={160}><p className="lede">Calendars show meetings as one block of time. Minutely counts every chair in the room: each teammate's hourly rate plus guests, per sitting and per year. Drag the sliders.</p></Reveal>
        <Reveal variant="pop" delay={120}><CostTicker /></Reveal>
      </section>

      <section id="focus" className="section">
        <Reveal><p className="hud">02 · WHERE THE WEEK GOES</p></Reveal>
        <Reveal delay={80}><h2 className="h2">Your week, as a <span className="serif">heat map</span> you can act on.</h2></Reveal>
        <div className="bento">
          <Reveal variant="rise" className="tile tile--lime tile--wide"><Tilt className="tile__in"><span className="tile__e" aria-hidden="true">🧭</span><h3>Focus blocks</h3><p>Any free gap of 2 hours or more between 09:00 and 17:30 is a focus block. See who has none, and on which days.</p></Tilt></Reveal>
          <Reveal variant="rise" delay={80} className="tile tile--lilac"><Tilt className="tile__in"><span className="tile__e" aria-hidden="true">🔋</span><h3>Capacity</h3><p>Share of the working week each person spends in meetings, against their own weekly budget.</p></Tilt></Reveal>
          <Reveal variant="rise" delay={160} className="tile tile--coral"><Tilt className="tile__in"><span className="tile__e" aria-hidden="true">🧾</span><h3>Cost by type</h3><p>1:1s, syncs, planning, reviews, external calls and interviews, in person-hours and dollars.</p></Tilt></Reveal>
          <Reveal variant="rise" delay={60} className="tile tile--yellow"><Tilt className="tile__in"><span className="tile__e" aria-hidden="true">🔔</span><h3>Nudges</h3><p>Plain-language flags: over budget, back-to-back chains, meetings after hours, the best day to keep meeting-free.</p></Tilt></Reveal>
          <Reveal variant="rise" delay={140} className="tile tile--sky tile--wide"><Tilt className="tile__in"><span className="tile__e" aria-hidden="true">📥</span><h3>Bring your own calendar</h3><p>Import an .ics export from Google Calendar, Outlook or Apple Calendar. Recurring rules, durations and attendees are parsed, and teammates are matched by e-mail.</p></Tilt></Reveal>
        </div>
      </section>

      <section id="audit" className="section audit-teaser">
        <div className="audit-teaser__sticky">
          <Reveal><p className="hud">03 · THE AUDIT</p></Reveal>
          <Reveal delay={80}><h2 className="h2">Every recurring meeting, ranked by what it costs <span className="serif">a year.</span></h2></Reveal>
          <Reveal delay={140}><p className="lede">Each one comes with suggestions and the hours they save: shorten it, meet every other week, trim the invite list or cancel. Apply one and the time-back counter goes up. Change your mind and undo.</p></Reveal>
        </div>
        <ul className="audit-teaser__list">
          {[{ t: 'Daily stand-up', s: 'Shorten to 15 min', n: 27875, c: 'lilac' }, { t: 'Roadmap review', s: 'Meet every other week', n: 22500, c: 'yellow' }, { t: 'Metrics deep-dive', s: 'Trim to 5 teammates', n: 7900, c: 'sky' }, { t: 'Product sync', s: 'Shorten to 45 min', n: 7675, c: 'coral' }].map((x, i) => (
            <Reveal as="li" key={x.t} delay={i * 90} variant="wipe" className={`audit-chip tile--${x.c}`}>
              <span className="audit-chip__t">{x.t}</span><span className="audit-chip__s">{x.s}</span><span className="audit-chip__n">−{usd(x.n)}/yr</span>
            </Reveal>
          ))}
        </ul>
      </section>

      <section className="section stats">
        {[{ n: 7, l: 'teammates in the demo team', c: 'lime' }, { n: 18, l: 'recurring and one-off meetings seeded', c: 'lilac' }, { n: 4, l: 'audit actions, each with undo', c: 'coral' }, { n: 120, l: 'minutes: the shortest focus block', c: 'yellow' }].map((k, i) => (
          <Reveal key={k.l} delay={i * 90} variant="pop" className={`kpi tile--${k.c}`}><span className="kpi__n"><CountUp to={k.n} /></span><span className="kpi__l">{k.l}</span></Reveal>
        ))}
      </section>

      <section className="cta">
        <Reveal variant="wipe" className="cta__band">
          <h2 className="h2">Find your first <span className="serif">free afternoon.</span></h2>
          <p>A seven-person demo team and its calendar are already loaded. No sign-up, no calendar access.</p>
          <Link to="/app" className="btn btn--ink">Open the demo week <span aria-hidden="true">↗</span></Link>
        </Reveal>
      </section>
      <Footer />
    </main>
  );
}
