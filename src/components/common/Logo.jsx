export default function Logo({ className = 'h-9 w-9' }) {
  return (
    <svg viewBox="0 0 40 40" className={`shrink-0 ${className}`} aria-hidden="true">
      <rect width="40" height="40" rx="11" fill="#F59E0B" />
      <path d="M11 15h18l2 17H9z" fill="#fff" />
      <path d="M11 15h18l-1 3H12z" fill="#FDE7C8" />
      <path d="M15 15v-2a5 5 0 0 1 10 0v2" stroke="#fff" strokeWidth="2.4" fill="none" />
      <circle cx="20" cy="24" r="4" fill="#EA580C" />
    </svg>
  );
}
