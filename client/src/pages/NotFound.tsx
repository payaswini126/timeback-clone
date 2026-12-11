import { useEffect } from 'react';
import { Link } from 'react-router-dom';

export function NotFound() {
  useEffect(() => {
    document.title = 'Page not found · Minutely';
    const m = document.createElement('meta'); m.name = 'robots'; m.content = 'noindex'; document.head.appendChild(m);
    return () => { m.remove(); };
  }, []);
  return (
    <main id="main" className="notfound">
      <p className="hud">404 · THIS MEETING WAS CANCELLED</p>
      <h1 className="h2">Nothing booked <span className="serif">here.</span></h1>
      <p>The page you were looking for doesn't exist. Enjoy the free time.</p>
      <Link to="/" className="btn btn--lime">Back to Minutely</Link>
    </main>
  );
}
