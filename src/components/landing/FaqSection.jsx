import { FAQ } from './landingContent.js';

/** Hỏi đáp: nội dung lấy từ landingContent.js — cùng nguồn với JSON-LD FAQPage sinh lúc build. */
export default function FaqSection() {
  return (
    <section id="cau-hoi" className="band scroll-mt-20 py-14" aria-labelledby="lp-faq-title">
      <div className="container-app max-w-[860px]">
        <h2 id="lp-faq-title" className="text-[clamp(26px,3.4vw,38px)] font-extrabold leading-tight">Câu hỏi thường gặp</h2>
        <div className="mt-6 divide-y divide-line rounded-2xl border border-line bg-surface">
          {FAQ.map(([q, a], i) => (
            <details key={q} className="group p-5" open={i === 0}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
                <h3 className="font-bold">{q}</h3><span className="text-xl text-muted group-open:rotate-45" aria-hidden="true">+</span>
              </summary>
              <p className="mt-2 text-muted">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
