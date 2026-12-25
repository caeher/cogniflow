/** Tres conceptos conectados: la ruta que recorre el estudiante. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill="none">
      <path d="M5 18 11 7l8 6" stroke="currentColor" strokeWidth="1.75" opacity="0.55" />
      <circle cx="5" cy="18" r="2.75" fill="currentColor" />
      <circle cx="11" cy="7" r="2.75" fill="currentColor" />
      <circle cx="19" cy="13" r="3.5" fill="#d58ac0" />
    </svg>
  );
}
