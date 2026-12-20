/** Ảnh mẫu: "sample:<danh mục>:<tông a|b|c>" → minh họa SVG của danh mục trên một tông nền (không tải ảnh ngoài). */
export const parseSample = (image) => {
  const m = /^sample:([a-z]+):([abc])$/.exec(image ?? '');
  return m ? { category: m[1], tone: m[2] } : null;
};
/** Ảnh thật của quán: data URL (bản demo) hoặc URL Supabase Storage. */
export const isPhoto = (image) => typeof image === 'string' && /^(data:image\/|https:\/\/)/.test(image);
