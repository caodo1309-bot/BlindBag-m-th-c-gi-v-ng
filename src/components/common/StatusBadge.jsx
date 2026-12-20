const STYLES = {
  available: 'bg-white text-slate-900',
  low: 'bg-accent text-white',
  upcoming: 'bg-slate-900 text-white',
  sold_out: 'bg-slate-600 text-white',
  closed: 'bg-slate-600 text-white',
  ended: 'bg-slate-600 text-white',
  hidden: 'bg-slate-600 text-white',
};


export default function StatusBadge({ status, low, children, className = '' }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[13px] font-bold ${STYLES[low ? 'low' : status]} ${className}`}>{children}</span>
  );
}
