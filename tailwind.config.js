/** Màu dùng biến CSS để tự đổi theo giao diện sáng/tối */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['"Be Vietnam Pro"', '"Be Vietnam Pro Fallback"', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'] },
      colors: {
        bg: 'var(--bg)',
        surface: 'var(--surface)',
        surface2: 'var(--surface-2)',
        line: 'var(--line)',
        ink: 'var(--ink)',
        muted: 'var(--muted)',
        brand: { DEFAULT: 'var(--brand)', deep: 'var(--brand-deep)', ink: 'var(--brand-ink)', text: 'var(--brand-text)', soft: 'var(--brand-soft)' },
        accent: { DEFAULT: '#EA580C', dark: '#C2410C', text: 'var(--accent-text)', soft: 'var(--accent-soft)' },
        gold: '#F59E0B',
        danger: { text: 'var(--danger-text)', soft: 'var(--danger-soft)' },
        ok: 'var(--ok)',
      },
      boxShadow: { card: '0 1px 2px rgb(15 23 42 / .06), 0 8px 24px -12px rgb(15 23 42 / .18)' },
    },
  },
};
