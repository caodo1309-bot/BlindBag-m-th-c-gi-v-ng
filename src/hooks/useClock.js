// Đồng hồ của app (giờ mô phỏng hoặc giờ thực), chạy từng giây và tách riêng khỏi state chính
// để chỉ các component đếm ngược re-render mỗi giây. File .js nên dùng createElement thay cho JSX.
import { createContext, createElement, useContext, useEffect, useMemo, useState } from 'react';
import { PICKUP_WARN_SEC, nowSec, pickupPhase, remainingSec } from '../utils/timeAndFormat.js';
import { noticeKey } from '../utils/notices.js';
import { useBlindBagStore } from './useBlindBagStore.js';

const ClockContext = createContext(0);

/**
 * Mỗi giây: (1) sang phút mới thì báo clockTick (neo lại giờ mô phỏng, cập nhật trạng thái suất túi);
 * (2) kiểm tra đơn đang chờ chạm mốc 15 phút cuối / quá giờ → pickupAlert (reducer chống trùng bằng khóa).
 */
export function ClockProvider({ children }) {
  const { state, actions } = useBlindBagStore();
  const { time, clock, orders, notifiedKeys, businessDate } = state;
  const { clockTick, pickupAlert } = actions;
  const [now, setNow] = useState(() => nowSec(time));

  useEffect(() => {
    const update = () => setNow(nowSec(time));
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [time]);

  // Tính lại giờ ngay tại đây (không dùng `now` của lần render trước): ngay sau khi đặt giờ mô phỏng,
  // `now` cũ còn là giờ trước đó và sẽ kéo đồng hồ lùi lại nếu dùng để neo.
  useEffect(() => {
    const ms = Date.now();
    const fresh = nowSec(time, ms);
    const minute = Math.floor(fresh / 60);
    // Ngày kinh doanh theo lịch của máy: sang ngày mới → túi "Lặp lại mỗi ngày" tự về số lượng mặc định.
    const d = new Date(ms);
    const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (minute !== clock || date !== businessDate) clockTick(minute, fresh, ms, date);
  }, [now, time, clock, businessDate, clockTick]);

  // Khóa đã phát được kiểm tra trước khi báo, reducer kiểm tra lần nữa → không bao giờ trùng.
  const sent = useMemo(() => new Set(notifiedKeys), [notifiedKeys]);
  useEffect(() => {
    const fresh = nowSec(time);
    for (const o of orders) {
      if (o.status !== 'pending') continue;
      const left = remainingSec(o, fresh);
      if (left <= 0) {
        if (!sent.has(noticeKey.pickupExpired(o))) pickupAlert(o.id, 'expired');
      } else if (left <= PICKUP_WARN_SEC && !sent.has(noticeKey.pickupSoon(o))) {
        pickupAlert(o.id, 'soon', left);
      }
    }
  }, [now, time, orders, sent, pickupAlert]);

  return createElement(ClockContext.Provider, { value: now }, children);
}

/** Giây hiện tại trong ngày (theo đồng hồ mô phỏng hoặc giờ thực tế). */
export const useNow = () => useContext(ClockContext);

/** Giai đoạn nhận túi của một đơn đang chờ, cập nhật mỗi giây: before | open | soon | critical | expired. */
export function usePickupPhase(order) {
  return pickupPhase(order, useNow());
}
