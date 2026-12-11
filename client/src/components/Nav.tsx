import { Link, NavLink, useLocation } from 'react-router-dom';
import { Logo } from './Logo';
import { useMagnetic, useScrolled } from '../motion';

export function Nav() {
  const small = useScrolled();
  const inApp = useLocation().pathname.startsWith('/app');
  const cta = useMagnetic<HTMLAnchorElement>(0.2);
  return (
    <header className={`nav ${small || inApp ? 'nav--small' : ''} ${inApp ? 'nav--app' : ''}`}>
      <nav className="nav__inner" aria-label="Main">
        <Link to="/" className="nav__brand" aria-label="Minutely home"><Logo /> <span>Minutely</span></Link>
        {!inApp ? (
          <ul className="nav__links">
            <li><a href="#cost">True cost</a></li><li><a href="#focus">Focus</a></li><li><a href="#audit">Audit</a></li>
          </ul>
        ) : (
          <ul className="nav__links">
            <li><NavLink to="/app" end>Week</NavLink></li><li><NavLink to="/app/audit">Audit</NavLink></li><li><NavLink to="/app/import">Import</NavLink></li><li><NavLink to="/app/team">Team</NavLink></li>
          </ul>
        )}
        {!inApp && <Link ref={cta} to="/app" className="btn btn--lime nav__cta">Open my week <span aria-hidden="true">↗</span></Link>}
      </nav>
    </header>
  );
}
