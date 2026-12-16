import { useEffect, useRef } from 'react';

/** Các modal đang mở (mở sau nằm cuối): Esc chỉ đóng modal trên cùng, ví dụ khung Nạp tiền mở chồng lên khung Đặt túi. */
const openStack = [];

/** Khóa cuộn nền, đóng bằng Esc và đưa focus vào phần tử đầu tiên khi mở modal/drawer. */
export function useModal(onClose) {
  const initialFocusRef = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    initialFocusRef.current?.focus();
    const token = {};
    openStack.push(token);
    const onKey = (e) => e.key === 'Escape' && openStack[openStack.length - 1] === token && closeRef.current();
    document.addEventListener('keydown', onKey);
    return () => {
      openStack.splice(openStack.indexOf(token), 1);
      document.body.style.overflow = overflow;
      document.removeEventListener('keydown', onKey);
      if (previous instanceof HTMLElement) previous.focus({ preventScroll: true });
    };
  }, []);

  return initialFocusRef;
}
