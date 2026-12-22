// Chỉ chạy lúc build (scripts/prerender.mjs): dựng sẵn HTML của Trang chủ
// để công cụ tìm kiếm và mạng xã hội đọc được nội dung ngay cả khi không chạy JavaScript.
import { renderToStaticMarkup } from 'react-dom/server';
import { BlindBagContext } from '../../hooks/useBlindBagStore.js';
import { createSeedState } from '../../data/mockData.js';
import { normalizeLandingSettings } from '../../config/landing.js';
import LandingPage from '../../pages/LandingPage.jsx';
import { FAQ } from './landingContent.js';

const noop = () => {};

/** @param landingConfig BLINDBAG_CONFIG.landing đọc từ index.html (scripts/prerender.mjs) để HTML dựng sẵn khớp bản chạy. */
export function renderLanding(landingConfig) {
  // actions: mọi hành động đều là noop (HTML tĩnh, không có tương tác lúc build).
  const actions = new Proxy({}, { get: () => noop });
  const value = { state: createSeedState(), actions, toast: noop, confirm: noop, resetAll: noop, storage: {}, openCenter: noop };
  return renderToStaticMarkup(
    <BlindBagContext.Provider value={value}>
      <LandingPage settings={normalizeLandingSettings(landingConfig)} />
    </BlindBagContext.Provider>,
  );
}

export function faqJsonLd(site) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    '@id': `${site}#faq`,
    mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  };
}
