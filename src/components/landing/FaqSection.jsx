import { Plus } from 'lucide-react';
import { FAQ } from './landingContent.js';

/**
 * Hỏi đáp dạng accordion (details/summary: dùng được cả khi chưa chạy JavaScript, tìm được bằng Ctrl+F).
 * Nội dung lấy từ landingContent.js — cùng nguồn với JSON-LD FAQPage sinh lúc build.
 */
export default function FaqSection({ supportEmail }) {
  return (
    <section id="cau-hoi" className="band scroll-mt-20 bg-surface py-16" aria-labelledby="lp-faq-title">
      <div className="container-app grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <div>
          <h2 id="lp-faq-title" className="text-[clamp(26px,3.4vw,40px)] font-extrabold leading-tight">Câu hỏi thường gặp</h2>
          {supportEmail && (
            <p className="mt-2 text-muted">
              Chưa thấy câu trả lời? Gửi email cho <a className="font-semibold text-brand-text underline" href={`mailto:${supportEmail}`}>{supportEmail}</a>.
            </p>
          )}
        </div>
        <div className="divide-y divide-line rounded-3xl border border-line bg-bg" data-testid="faq">
          {FAQ.map(([q, a], i) => (
            <details key={q} name="lp-faq" className="group" open={i === 0}>
              <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 [&::-webkit-details-marker]:hidden">
                <h3 className="font-bold">{q}</h3>
                <Plus size={20} className="shrink-0 text-muted transition-transform group-open:rotate-45" aria-hidden="true" />
              </summary>
              <p className="px-5 pb-5 text-muted">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
