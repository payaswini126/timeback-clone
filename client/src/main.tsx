import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { Landing } from './pages/Landing';
import { Week } from './pages/Week';
import { Audit } from './pages/Audit';
import { Import } from './pages/Import';
import { Team } from './pages/Team';
import { NotFound } from './pages/NotFound';
import { Nav } from './components/Nav';
import { useLenis } from './motion';
import './base.css';
import './styles.css';

function ScrollManager() {
  useLenis();
  const { pathname, hash } = useLocation();
  useEffect(() => { if (!hash) window.scrollTo(0, 0); }, [pathname, hash]);
  return null;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <ScrollManager />
      <a href="#main" className="skip">Skip to content</a>
      <Nav />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/app" element={<Week />} />
        <Route path="/app/audit" element={<Audit />} />
        <Route path="/app/import" element={<Import />} />
        <Route path="/app/team" element={<Team />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
