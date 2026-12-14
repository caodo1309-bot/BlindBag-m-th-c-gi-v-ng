import { Navigation } from 'lucide-react';
import { directionsUrl } from '../../utils/timeAndFormat.js';

/**
 * Nút "Chỉ đường tới quán": mở Google Maps (web hoặc app trên điện thoại) ở tab mới qua Maps URLs.
 * Miễn phí 100%: không cần API key, không gọi Directions/Routes API.
 */
export default function DirectionsLink({ store, className = 'btn-secondary btn-sm', children = 'Chỉ đường tới quán' }) {
  return (
    <a
      className={className}
      href={directionsUrl(store)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Chỉ đường tới ${store.name} trên Google Maps (mở tab mới)`}
    >
      <Navigation size={18} aria-hidden="true" />
      {children}
    </a>
  );
}
