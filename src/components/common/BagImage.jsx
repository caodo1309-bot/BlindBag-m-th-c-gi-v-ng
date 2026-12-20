import { useState } from 'react';
import { isPhoto, parseSample } from '../../utils/bagImageKind.js';
import BagArt from './BagArt.jsx';

/**
 * Ảnh túi: ảnh thật của quán (đã nén, từ Supabase Storage hoặc lưu cục bộ ở bản demo), ảnh mẫu theo danh mục,
 * hoặc minh họa mặc định. Lấp đầy khung cha (khung cha giữ tỉ lệ + nền `cat-<danh mục>`).
 * Ảnh hỏng / bị chặn → tự quay về minh họa.
 */
export default function BagImage({ image, category, alt = '', dimmed = false, className = '' }) {
  const [broken, setBroken] = useState(false);
  const fade = dimmed ? 'opacity-60 grayscale' : '';
  if (isPhoto(image) && !broken) {
    return <img src={image} alt={alt} loading="lazy" decoding="async" onError={() => setBroken(true)} className={`h-full w-full object-cover ${fade} ${className}`} />;
  }
  const sample = parseSample(image);
  return (
    <span className={`block h-full w-full ${sample && sample.tone !== 'a' ? `tone-${sample.tone}` : ''} ${className}`}>
      <BagArt category={sample?.category ?? category} className={`h-full w-full ${fade}`} />
    </span>
  );
}
