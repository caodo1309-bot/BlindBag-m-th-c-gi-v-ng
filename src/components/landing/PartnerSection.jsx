import { useRef, useState } from 'react';
import { Check, Mail, Phone } from 'lucide-react';
import AppLink from './AppLink.jsx';
import PartnerSignup from './PartnerSignup.jsx';
import { PARTNER_FEATURES, PARTNER_SEGMENTS } from './landingContent.js';

/** Khối dành cho cửa hàng (MyStore): lợi ích theo loại hình, 4 tính năng chính, form đăng ký đối tác. */
export default function PartnerSection({ partnerEmail, partnerPhone }) {
  const [seg, setSeg] = useState(PARTNER_SEGMENTS[0].id);
  const tabs = useRef([]);
  const current = PARTNER_SEGMENTS.find((s) => s.id === seg);

  // Bàn phím cho tablist: ← → Home End
  const onKey = (e, i) => {
    const n = PARTNER_SEGMENTS.length;
    const next = { ArrowRight: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setSeg(PARTNER_SEGMENTS[next].id);
    tabs.current[next]?.focus();
  };

  return (
    <section id="danh-cho-cua-hang" className="band scroll-mt-20 bg-brand-ink py-16 text-white" aria-labelledby="lp-partner-title">
      <div className="container-app">
        <p className="font-bold text-amber-300">Dành cho cửa hàng · MyStore</p>
        <h2 id="lp-partner-title" className="mt-1 max-w-[22ch] text-[clamp(26px,3.6vw,42px)] font-extrabold leading-tight">Biến hàng cận date thành doanh thu và khách quen mới</h2>

        <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div>
            <div role="tablist" aria-label="Loại hình cửa hàng" className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
              {PARTNER_SEGMENTS.map((s, i) => (
                <button
                  key={s.id}
                  ref={(el) => { tabs.current[i] = el; }}
                  type="button"
                  role="tab"
                  id={`seg-tab-${s.id}`}
                  aria-selected={seg === s.id}
                  aria-controls="seg-panel"
                  tabIndex={seg === s.id ? 0 : -1}
                  onClick={() => setSeg(s.id)}
                  onKeyDown={(e) => onKey(e, i)}
                  className={`min-h-[44px] shrink-0 rounded-full px-4 font-semibold transition-colors ${seg === s.id ? 'bg-white text-[#134E4A]' : 'border border-white/30 text-white/85 hover:bg-white/10'}`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <div id="seg-panel" role="tabpanel" aria-labelledby={`seg-tab-${seg}`} className="mt-4 rounded-3xl bg-white/[.07] p-6 ring-1 ring-white/15" data-testid="partner-panel">
              <h3 className="text-xl font-bold">{current.headline}</h3>
              <ul className="mt-4 grid gap-3">
                {current.points.map((p) => (
                  <li key={p} className="flex gap-3 text-white/90"><Check size={20} className="mt-0.5 shrink-0 text-amber-300" aria-hidden="true" />{p}</li>
                ))}
              </ul>
            </div>

            <ul className="mt-6 grid gap-3 sm:grid-cols-2">
              {PARTNER_FEATURES.map(([t, d]) => (
                <li key={t} className="rounded-2xl bg-white/[.07] p-5 ring-1 ring-white/10">
                  <h3 className="font-bold text-amber-200">{t}</h3>
                  <p className="mt-1 text-white/85">{d}</p>
                </li>
              ))}
            </ul>

            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-white/85">
              <AppLink route={{ mode: 'merchant' }} className="btn border border-white/40 text-white hover:bg-white/10">Đã là đối tác? Vào MyStore</AppLink>
              {partnerEmail && <a href={`mailto:${partnerEmail}`} className="inline-flex min-h-[44px] items-center gap-2 hover:text-white"><Mail size={18} aria-hidden="true" />{partnerEmail}</a>}
              {partnerPhone && <a href={`tel:${partnerPhone.replace(/\s/g, '')}`} className="inline-flex min-h-[44px] items-center gap-2 hover:text-white"><Phone size={18} aria-hidden="true" />{partnerPhone}</a>}
            </div>
          </div>
          <PartnerSignup />
        </div>
      </div>
    </section>
  );
}
