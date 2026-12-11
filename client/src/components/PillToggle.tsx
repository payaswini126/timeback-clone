import { motion } from 'motion/react';

/** Segmented pill toggle with a sliding indicator (shared layout animation). */
export function PillToggle<T extends string | number>({ options, value, onChange, label, id }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string; id: string }) {
  return (
    <div className="pills" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.value)} type="button" role="radio" aria-checked={o.value === value} className={`pills__b ${o.value === value ? 'is-on' : ''}`} onClick={() => onChange(o.value)}>
          {o.value === value && <motion.span layoutId={`pill-${id}`} className="pills__ind" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
          <span className="pills__t">{o.label}</span>
        </button>
      ))}
    </div>
  );
}
