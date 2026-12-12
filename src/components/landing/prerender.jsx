// Chỉ chạy lúc build (scripts/prerender.mjs): dựng sẵn HTML của landing với dữ liệu mẫu
// để công cụ tìm kiếm và mạng xã hội đọc được nội dung ngay cả khi không chạy JavaScript.
import { renderToStaticMarkup } from 'react-dom/server';
import { BlindBagContext } from '../../hooks/useBlindBagStore.js';
import { createSeedState } from '../../data/mockData.js';
import LandingPage from './LandingPage.jsx';
import { FAQ } from './landingContent.js';

const noop = () => {};

export function renderLanding() {
  // actions: mọi hành động đều là noop (HTML tĩnh, không có tương tác lúc build).
  const actions = new Proxy({}, { get: () => noop });
  const value = { state: createSeedState(), actions, toast: noop, confirm: noop, resetAll: noop, storage: {}, openCenter: noop };
  return renderToStaticMarkup(
    <BlindBagContext.Provider value={value}>
      <LandingPage />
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
