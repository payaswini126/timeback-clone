import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../motion';

/**
 * "Meeting orbit": a week of meetings circles a sundial. Bubble size = cost of one sitting, colour = meeting type.
 * Hover reads a bubble's price on the HUD; click or drag across bubbles to pop them and take the time back.
 * Scrolling tilts the orbit plane.
 */
const MEETINGS: [string, number, number, string][] = [
  ['Stand-up', 30, 5, '#A99BF0'], ['Product sync', 60, 7, '#A99BF0'], ['Sprint planning', 90, 7, '#F9D65C'], ['Retro', 60, 7, '#6FA8F5'],
  ['Roadmap review', 90, 7, '#F9D65C'], ['Design crit', 60, 6, '#6FA8F5'], ['1:1', 30, 2, '#F7A8D8'], ['1:1', 30, 2, '#F7A8D8'], ['1:1', 30, 2, '#F7A8D8'],
  ['Leadership sync', 45, 5, '#A99BF0'], ['Metrics deep-dive', 60, 8, '#6FA8F5'], ['Customer call', 45, 4, '#F26B5B'], ['Interview', 60, 3, '#BDEFD5'],
  ['Vendor demo', 30, 4, '#F26B5B'], ['Coffee roulette', 30, 3, '#DFFF3A'], ['All-hands', 60, 12, '#A99BF0'], ['Stand-up', 30, 5, '#A99BF0'], ['Partner kickoff', 60, 6, '#F26B5B'],
];
const RATE = 88; // blended USD/hour

interface Bubble { name: string; minutes: number; people: number; color: string; ring: number; angle: number; speed: number; r: number; alive: number; popAt: number }
interface Spark { x: number; y: number; vx: number; vy: number; life: number; color: string }

export function HeroOrbit() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [hud, setHud] = useState({ label: 'HOVER A MEETING', cost: 0, saved: 0, minutes: 0 });
  useEffect(() => {
    const cv = ref.current!; const ctx = cv.getContext('2d')!;
    const reduce = prefersReducedMotion();
    let w = 0, h = 0, dpr = 1, raf = 0, tilt = 0.55, saved = 0, minutes = 0, down = false;
    const mouse = { x: -999, y: -999 };
    const bubbles: Bubble[] = MEETINGS.map(([name, mins, people, color], i) => ({
      name, minutes: mins, people, color, ring: i % 3, angle: (i / MEETINGS.length) * Math.PI * 2 * 2.3, speed: 0.0016 + (i % 5) * 0.0004,
      r: 0, alive: 1, popAt: 0,
    }));
    const sparks: Spark[] = [];
    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1); const r = cv.getBoundingClientRect(); w = r.width; h = r.height;
      cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const center = () => (w > 820 ? { cx: w * 0.68, cy: h * 0.52, R: Math.min(w * 0.3, h * 0.42) } : { cx: w * 0.5, cy: h - 300, R: Math.min(w * 0.4, 160) });
    const pos = (b: Bubble) => { const { cx, cy, R } = center(); const rr = R * (0.62 + b.ring * 0.2); return { x: cx + Math.cos(b.angle) * rr, y: cy + Math.sin(b.angle) * rr * tilt }; };
    const size = (b: Bubble) => { const { R } = center(); return Math.max(6, Math.sqrt(b.minutes * b.people) * R * 0.0058) * b.alive; };
    const hit = () => { for (const b of bubbles) { if (b.alive < 0.9) continue; const p = pos(b); if (Math.hypot(p.x - mouse.x, p.y - mouse.y) < size(b) + 6) return b; } return null; };
    const pop = (b: Bubble) => {
      const p = pos(b); b.alive = 0; b.popAt = performance.now();
      saved += Math.round((b.minutes / 60) * b.people * RATE); minutes += b.minutes * b.people;
      for (let i = 0; i < 22; i++) { const a = Math.random() * Math.PI * 2; const v = 1 + Math.random() * 3.2; sparks.push({ x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, color: i % 3 ? '#DFFF3A' : b.color }); }
      setHud({ label: `POPPED: ${b.name.toUpperCase()}`, cost: Math.round((b.minutes / 60) * b.people * RATE), saved, minutes });
      if (reduce) draw(performance.now());
    };
    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      const { cx, cy, R } = center();
      // rings
      for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.ellipse(cx, cy, R * (0.62 + k * 0.2), R * (0.62 + k * 0.2) * tilt, 0, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(243,241,234,.16)'; ctx.setLineDash([3, 7]); ctx.lineWidth = 1; ctx.stroke(); }
      ctx.setLineDash([]);
      // dial
      const dr = R * 0.3;
      ctx.beginPath(); ctx.arc(cx, cy, dr, 0, Math.PI * 2); ctx.fillStyle = '#DFFF3A'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#0F0F13'; ctx.stroke();
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * dr * 0.8, cy + Math.sin(a) * dr * 0.8); ctx.lineTo(cx + Math.cos(a) * dr * 0.92, cy + Math.sin(a) * dr * 0.92); ctx.lineWidth = i % 3 ? 2 : 4; ctx.stroke(); }
      const ha = Math.atan2(mouse.y - cy, mouse.x - cx); const hand = mouse.x < -900 ? t * 0.0004 : ha;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(hand) * dr * 0.72, cy + Math.sin(hand) * dr * 0.72); ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(t * 0.00005) * dr * 0.5, cy + Math.sin(t * 0.00005) * dr * 0.5); ctx.lineWidth = 6; ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, 6, 0, Math.PI * 2); ctx.fillStyle = '#F26B5B'; ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
      // bubbles, back half first for depth
      const sorted = [...bubbles].sort((a, b) => pos(a).y - pos(b).y);
      const hov = hit();
      for (const b of sorted) {
        const p = pos(b); const s = size(b); if (s < 0.5) continue;
        ctx.beginPath(); ctx.arc(p.x + 3, p.y + 3, s, 0, Math.PI * 2); ctx.fillStyle = '#000'; ctx.fill();
        ctx.beginPath(); ctx.arc(p.x, p.y, s * (b === hov ? 1.15 : 1), 0, Math.PI * 2); ctx.fillStyle = b.color; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#0F0F13'; ctx.stroke();
        if (s > 12) { ctx.fillStyle = '#0F0F13'; ctx.font = `700 ${Math.round(s * 0.5)}px "JetBrains Mono", monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(b.people), p.x, p.y + 1); }
      }
      for (const sp of sparks) { ctx.globalAlpha = Math.max(0, sp.life); ctx.fillStyle = sp.color; ctx.fillRect(sp.x - 2, sp.y - 2, 4, 4); }
      ctx.globalAlpha = 1;
    };
    const step = (t: number) => {
      for (const b of bubbles) {
        b.angle += b.speed * (1 + window.scrollY / 600);
        if (b.alive < 1 && t - b.popAt > 2600) b.alive = Math.min(1, b.alive + 0.03);
      }
      for (const sp of sparks) { sp.x += sp.vx; sp.y += sp.vy; sp.vy += 0.06; sp.life -= 0.022; }
      while (sparks.length && sparks[0].life <= 0) sparks.shift();
      tilt = 0.55 - Math.min(0.35, window.scrollY / 1400);
      draw(t); raf = requestAnimationFrame(step);
    };
    const local = (e: PointerEvent) => { const r = cv.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; };
    const move = (e: PointerEvent) => {
      local(e); const b = hit();
      if (b && down) pop(b);
      else if (b) setHud((hd) => ({ ...hd, label: `${b.name.toUpperCase()} · ${b.people} PEOPLE · ${b.minutes} MIN`, cost: Math.round((b.minutes / 60) * b.people * RATE) }));
      cv.style.cursor = b ? 'pointer' : 'crosshair';
      if (reduce) draw(performance.now());
    };
    const press = (e: PointerEvent) => { local(e); down = true; const b = hit(); if (b) pop(b); };
    const up = () => { down = false; };
    const leave = () => { mouse.x = -999; mouse.y = -999; down = false; };
    resize(); window.addEventListener('resize', resize);
    cv.addEventListener('pointermove', move); cv.addEventListener('pointerdown', press); window.addEventListener('pointerup', up); cv.addEventListener('pointerleave', leave);
    if (reduce) draw(0); else raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); window.removeEventListener('pointerup', up); cv.removeEventListener('pointermove', move); cv.removeEventListener('pointerdown', press); cv.removeEventListener('pointerleave', leave); };
  }, []);
  return (
    <>
      <canvas ref={ref} className="hero__canvas" aria-hidden="true" />
      <div className="hero__hud hud" aria-hidden="true">
        <span>{hud.label}</span>
        <span>SITTING ≈ ${hud.cost.toLocaleString('en-US')}</span>
        <span className="hero__hud-lime">TAKEN BACK: {Math.round(hud.minutes / 60)}H · ${hud.saved.toLocaleString('en-US')}</span>
      </div>
    </>
  );
}
