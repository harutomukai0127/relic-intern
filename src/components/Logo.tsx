export function LogoMark({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="9" fill="var(--accent)" />
      <circle cx="12" cy="13" r="5" fill="white" opacity="0.95" />
      <circle cx="20" cy="13" r="5" fill="white" opacity="0.6" />
      <circle cx="16" cy="20" r="5" fill="white" opacity="0.8" />
    </svg>
  );
}
