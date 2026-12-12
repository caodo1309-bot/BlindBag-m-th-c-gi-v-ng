// Minh họa túi giấy "bí ẩn" bằng SVG, không tải ảnh ngoài. Mỗi danh mục có món ló ra khỏi miệng túi.
const PEEK = {
  bakery: (
    <>
      <path d="M56 44c6-16 42-16 48 0-7-4-14-5-24-5s-17 1-24 5z" fill="#E7A953" />
      <path d="M66 38l4 6M80 34v8M94 38l-4 6" stroke="#B7742A" strokeWidth="2.5" strokeLinecap="round" />
    </>
  ),
  drink: (
    <>
      <path d="M60 30h22v14H60z" fill="#F6C98E" />
      <rect x="88" y="16" width="20" height="30" rx="3" fill="#fff" />
      <rect x="86" y="12" width="24" height="7" rx="2" fill="#6B3E26" />
      <path d="M100 4v9" stroke="#0F766E" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  meal: (
    <>
      <rect x="56" y="26" width="36" height="20" rx="3" fill="#fff" />
      <path d="M60 31h28" stroke="#EA580C" strokeWidth="3" />
      <path d="M98 6l-14 36M104 8l-12 35" stroke="#7C4A1E" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  fresh: (
    <>
      <circle cx="68" cy="36" r="12" fill="#F59E0B" />
      <circle cx="90" cy="34" r="11" fill="#DC2626" />
      <path d="M90 23c2-7 9-9 13-8-1 6-7 9-13 8z" fill="#16A34A" />
      <path d="M106 44c-2-14 4-24 10-28" stroke="#16A34A" strokeWidth="5" strokeLinecap="round" fill="none" />
    </>
  ),
};

export default function BagArt({ category, className = '' }) {
  return (
    <svg viewBox="0 0 160 120" className={className} aria-hidden="true" preserveAspectRatio="xMidYMid meet">
      <circle cx="128" cy="26" r="40" fill="#fff" opacity=".22" />
      <ellipse cx="82" cy="110" rx="46" ry="6" fill="#000" opacity=".12" />
      {PEEK[category]}
      <path d="M44 44h72l6 63H38z" fill="#D9A86C" />
      <path d="M102 44h14l6 63h-17z" fill="#C08B4F" />
      <path d="M44 44h72l-3 8H47z" fill="#B87F42" />
      <circle cx="76" cy="78" r="15" fill="#EA580C" />
      <circle cx="76" cy="78" r="15" fill="none" stroke="#fff" strokeWidth="2" strokeDasharray="3 3" />
      <text x="76" y="84.5" textAnchor="middle" fontSize="18" fontWeight="800" fill="#fff" fontFamily="Be Vietnam Pro, sans-serif">?</text>
    </svg>
  );
}
