import { motion, useMotionValue, useSpring, useTransform } from 'motion/react';
import Lenis from 'lenis';
import { useEffect, useRef, useState, type CSSProperties, type ElementType, type ReactNode } from 'react';
import { flushSync } from 'react-dom';

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Fade + rise + blur-in when scrolled into view (Framer "appear" style). */
export function Reveal({ children, as: Tag = 'div', delay = 0, className = '', style, variant = 'rise' }: {
  children: ReactNode; as?: ElementType; delay?: number; className?: string; style?: CSSProperties; variant?: 'rise' | 'wipe' | 'pop';
}) {
  const ref = useRef<HTMLElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    // a clip-path wipe hides the element from IntersectionObserver, so watch its parent instead
    const el = variant === 'wipe' ? ref.current?.parentElement : ref.current;
    if (!el) return;
    if (prefersReducedMotion() || !('IntersectionObserver' in window)) { setShown(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setShown(true); io.disconnect(); } }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [variant]);
  return (
    <Tag ref={ref} className={`reveal reveal--${variant} ${shown ? 'is-in' : ''} ${className}`} style={{ ...style, transitionDelay: `${delay}ms` }}>
      {children}
    </Tag>
  );
}

/** Count-up number that starts when visible. */
export function CountUp({ to, duration = 1200, suffix = '', decimals = 0 }: { to: number; duration?: number; suffix?: string; decimals?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [v, setV] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (prefersReducedMotion()) { setV(to); return; }
    let raf = 0; let started = false;
    const run = () => {
      const t0 = performance.now();
      const from = 0;
      const tick = (t: number) => {
        const k = Math.min(1, (t - t0) / duration);
        const e = 1 - Math.pow(1 - k, 3);
        setV(from + (to - from) * e);
        if (k < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting && !started) { started = true; run(); } });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [to, duration]);
  return <span ref={ref}>{v.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}{suffix}</span>;
}

/** Run a state update inside a View Transition when supported. */
export function withViewTransition(update: () => void) {
  const d = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (d.startViewTransition && !prefersReducedMotion()) d.startViewTransition(() => flushSync(update));
  else update();
}

/** Magnetic hover for pill buttons. */
export function useMagnetic<T extends HTMLElement>(strength = 0.25) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion() || !window.matchMedia('(hover: hover)').matches) return;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * strength}px, ${(e.clientY - r.top - r.height / 2) * strength}px)`;
    };
    const leave = () => { el.style.transform = ''; };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); };
  }, [strength]);
  return ref;
}

/* ---------- Motion (framer-motion) effects, adapted from motion-primitives patterns (MIT) ---------- */

/** Per-word fade + rise + blur-in headline (motion-primitives "TextEffect" idea, own implementation). */
export function TextEffect({ text, className = '', delay = 0 }: { text: string; className?: string; delay?: number }) {
  const reduce = prefersReducedMotion();
  const words = text.split(' ');
  return (
    <span className={className} aria-label={text} role="text">
      {words.map((w, i) => (
        <motion.span
          key={i}
          aria-hidden="true"
          style={{ display: 'inline-block', whiteSpace: 'pre' }}
          initial={reduce ? false : { opacity: 0, y: 18, filter: 'blur(8px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{ delay: delay + i * 0.06, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        >
          {w}{i < words.length - 1 ? ' ' : ''}
        </motion.span>
      ))}
    </span>
  );
}

/** Spring tilt card (motion-primitives "Tilt" idea). */
export function Tilt({ children, className = '', max = 8, style }: { children: ReactNode; className?: string; max?: number; style?: CSSProperties }) {
  const x = useMotionValue(0.5); const y = useMotionValue(0.5);
  const rx = useSpring(useTransform(y, [0, 1], [max, -max]), { stiffness: 220, damping: 18 });
  const ry = useSpring(useTransform(x, [0, 1], [-max, max]), { stiffness: 220, damping: 18 });
  const reduce = prefersReducedMotion();
  return (
    <motion.div
      className={className}
      style={reduce ? style : { ...style, rotateX: rx, rotateY: ry, transformPerspective: 900 }}
      onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); x.set((e.clientX - r.left) / r.width); y.set((e.clientY - r.top) / r.height); }}
      onPointerLeave={() => { x.set(0.5); y.set(0.5); }}
    >
      {children}
    </motion.div>
  );
}

/** Lenis smooth scroll for the whole app (disabled for reduced motion). */
export function useLenis() {
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const lenis = new Lenis({ duration: 1.1, easing: (t) => 1 - Math.pow(1 - t, 4), anchors: { offset: -80 } });
    (window as unknown as { __lenis?: Lenis }).__lenis = lenis;
    let raf = 0;
    const loop = (t: number) => { lenis.raf(t); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); lenis.destroy(); };
  }, []);
}

/** Infinite marquee strip. */
export function Marquee({ items, className = '' }: { items: string[]; className?: string }) {
  const row = items.map((t, i) => <span key={i} className="marquee__item"><span aria-hidden="true">✦</span> {t}</span>);
  return (
    <div className={`marquee ${className}`} aria-label={items.join(', ')} role="region">
      <div className="marquee__track" aria-hidden="true">{row}{row}</div>
    </div>
  );
}

/** Frosted nav that shrinks on scroll. */
export function useScrolled(px = 40) {
  const [s, setS] = useState(false);
  useEffect(() => {
    const on = () => setS(window.scrollY > px);
    on(); window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, [px]);
  return s;
}

/** A number that pops (scale + fade) whenever its value changes. */
export function Pop({ v }: { v: number }) {
  const shown = Math.round(v * 100) / 100;
  return <span key={shown} className="pop">{shown}</span>;
}
