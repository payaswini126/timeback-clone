export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="14.5" fill="#DFFF3A" stroke="#0F0F13" strokeWidth="2" />
      <path d="M16 16 L16 6 A10 10 0 0 1 25.5 13 Z" fill="#0F0F13" />
      <circle cx="16" cy="16" r="2.4" fill="#F26B5B" stroke="#0F0F13" strokeWidth="1.4" />
      <path d="M16 16 L9 21" stroke="#0F0F13" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
