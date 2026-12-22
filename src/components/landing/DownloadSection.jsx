import { Globe } from 'lucide-react';
import AppLink from './AppLink.jsx';

function AppleIcon() {
  return <svg viewBox="0 0 24 24" className="h-7 w-7" fill="currentColor" aria-hidden="true"><path d="M16.4 12.6c0-2.4 2-3.5 2-3.6-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9s-1.9-.9-3.1-.8c-1.6 0-3 .9-3.8 2.3-1.6 2.8-.4 7 1.2 9.2.8 1.1 1.7 2.4 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3.1.7 2.1-1.1 2.8-2.2c.9-1.3 1.3-2.5 1.3-2.6 0 0-2.5-1-2.5-3.7zM14.1 5.6c.6-.8 1.1-1.9 1-3-.9 0-2.1.6-2.7 1.4-.6.7-1.1 1.8-1 2.9 1 .1 2.1-.5 2.7-1.3z" /></svg>;
}
function PlayIcon() {
  return <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden="true"><path d="M4 2.8v18.4c0 .4.4.6.7.4l10-9.2a.6.6 0 0 0 0-.8l-10-9.2c-.3-.2-.7 0-.7.4z" fill="#34D399" /><path d="m14.7 11.6-3.2-3L5 2.6l12.6 7.1z" fill="#FBBF24" /><path d="m14.7 12.4-3.2 3L5 21.4l12.6-7.1z" fill="#F87171" /><path d="m17.6 9.7 2.9 1.6c.6.4.6 1 0 1.4l-2.9 1.6-2.9-2.3z" fill="#60A5FA" /></svg>;
}

/** Một nút cửa hàng ứng dụng: có link thật → <a>; chưa phát hành → nút mờ "Sắp ra mắt" (không dẫn tới link giả). */
function StoreButton({ href, icon, small, big, testId }) {
  const inner = (
    <>
      {icon}
      <span className="grid text-left leading-tight"><span className="text-xs">{href ? small : 'Sắp ra mắt trên'}</span><span className="text-lg font-bold">{big}</span></span>
    </>
  );
  const cls = 'inline-flex min-h-[60px] min-w-[200px] items-center gap-3 rounded-2xl px-5';
  return href ? (
    <a href={href} target="_blank" rel="noopener" className={`${cls} bg-slate-950 text-white hover:bg-black`} data-testid={testId}>{inner}</a>
  ) : (
    <span role="link" aria-disabled="true" className={`${cls} cursor-not-allowed border border-white/25 bg-white/5 text-white/70`} data-testid={testId}>{inner}</span>
  );
}

export default function DownloadSection({ appStoreUrl, playStoreUrl }) {
  const qr = `${import.meta.env.BASE_URL}qr-tai-ung-dung.svg`;
  return (
    <section id="tai-ung-dung" className="band scroll-mt-20 bg-brand-ink py-16 text-white" aria-labelledby="lp-dl-title">
      <div className="container-app grid items-center gap-10 md:grid-cols-[minmax(0,1fr)_auto]">
        <div>
          <h2 id="lp-dl-title" className="text-[clamp(26px,3.4vw,40px)] font-extrabold leading-tight">Mang giờ vàng theo bên mình</h2>
          <p className="mt-2 max-w-[56ch] text-white/85">Ứng dụng BlindBag cho iOS và Android nhắc bạn khi túi quen mở bán và trước giờ nhận 15 phút. Chưa muốn cài? Dùng ngay bản web, cùng tài khoản và Ví BlindBag.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <StoreButton href={appStoreUrl} icon={<AppleIcon />} small="Tải về trên" big="App Store" testId="dl-ios" />
            <StoreButton href={playStoreUrl} icon={<PlayIcon />} small="Tải về trên" big="Google Play" testId="dl-android" />
            <AppLink route={{ tab: 'explore' }} className="inline-flex min-h-[60px] items-center gap-3 rounded-2xl bg-accent px-5 font-bold text-white hover:bg-accent-dark" data-testid="dl-web">
              <Globe size={26} aria-hidden="true" /><span className="grid text-left leading-tight"><span className="text-xs font-medium">Không cần cài đặt</span><span className="text-lg">Mở bản web</span></span>
            </AppLink>
          </div>
        </div>
        <figure className="hidden justify-items-center gap-2 rounded-3xl bg-white p-4 text-center text-slate-900 md:grid">
          <img src={qr} width="168" height="168" loading="lazy" decoding="async" alt="Mã QR mở ứng dụng BlindBag trên điện thoại" className="h-[168px] w-[168px]" />
          <figcaption className="max-w-[168px] text-sm font-semibold">Quét bằng camera điện thoại để mở BlindBag</figcaption>
        </figure>
      </div>
    </section>
  );
}
