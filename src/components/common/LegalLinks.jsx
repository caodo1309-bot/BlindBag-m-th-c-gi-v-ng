import { LEGAL_LINKS } from '../../utils/legal.js';

export default function LegalLinks({ className = '' }) {
  return (
    <p className={`flex flex-wrap gap-x-4 gap-y-1 ${className}`}>
      {LEGAL_LINKS.map((l) => (
        <a key={l.href} href={l.href} className="inline-flex min-h-[44px] items-center gap-1 font-semibold text-brand-text underline">
          {l.label}
        </a>
      ))}
    </p>
  );
}

