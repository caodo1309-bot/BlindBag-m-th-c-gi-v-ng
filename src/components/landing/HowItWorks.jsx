import { STEPS } from './landingContent.js';
import DemoLink from './DemoLink.jsx';

export default function HowItWorks() {
  return (
    <section id="cach-hoat-dong" className="band scroll-mt-20 bg-surface py-14" aria-labelledby="lp-how-title">
      <div className="container-app">
        <h2 id="lp-how-title" className="text-[clamp(26px,3.4vw,38px)] font-extrabold leading-tight">Săn túi giờ vàng trong 4 bước</h2>
        <p className="mt-2 max-w-[65ch] text-muted">Toàn bộ quy trình dưới đây đều có trong bản demo tương tác, bạn có thể bấm thử từng bước.</p>
        <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="panel p-5">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-brand text-lg font-extrabold text-white" aria-hidden="true">{i + 1}</span>
              <h3 className="mt-3 text-lg font-bold">{title}</h3>
              <p className="mt-1 text-muted">{text}</p>
            </li>
          ))}
        </ol>
        <div className="mt-8 flex flex-wrap items-center gap-3 rounded-2xl bg-brand-soft p-5">
          <p className="min-w-0 flex-1 basis-[300px] font-semibold">Trải nghiệm thực tế: đặt một túi, mở “Đơn của tôi” rồi bấm đồng hồ trên thanh trên cùng để giả lập còn 10 phút và xem nhắc 15 phút cuối.</p>
          <DemoLink route={{ mode: 'customer', tab: 'explore' }} className="btn-primary">Mở Demo tương tác</DemoLink>
          <DemoLink route={{ mode: 'customer', tab: 'orders' }} className="btn-secondary">Xem đơn mẫu trong Demo</DemoLink>
        </div>
      </div>
    </section>
  );
}
