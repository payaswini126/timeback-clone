import { Link } from 'react-router-dom';
import { Logo } from './Logo';

export function Footer() {
  return (
    <footer className="footer">
      <div className="footer__inner">
        <div>
          <Link to="/" className="nav__brand" aria-label="Minutely home"><Logo /> <span>Minutely</span></Link>
          <p className="footer__note">Inspired by <a href="https://timeback.so/" rel="noopener">Timeback</a>, found on <a href="https://betalist.com/startups/timeback" rel="noopener">BetaList</a>. An educational clone with original code and copy. Not affiliated.</p>
        </div>
        <div className="footer__links">
          <Link to="/app">Week view</Link><Link to="/app/audit">Meeting audit</Link><Link to="/app/import">Import a calendar</Link>
          <a href="https://github.com/payaswini126/timeback-clone" rel="noopener">Source on GitHub</a>
          <a href="https://payaswini-portfolio-seven.vercel.app/" rel="noopener">Built by Payaswini N</a>
        </div>
      </div>
      <p className="hud footer__hud">MINUTELY · 2026 EDITION · CLONE NO.21 · EVERY MINUTE HAS A PRICE</p>
    </footer>
  );
}
