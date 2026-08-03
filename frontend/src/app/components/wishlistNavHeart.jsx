import React from 'react';
import { Heart } from 'lucide-react';
import { formatWishlistNotificationCount } from '../utils/wishlistNotifications';

export function WishlistNavHeart({ count, sizeClassName = 'h-5 w-5' }) {
  const hasNotifications = count > 0;
  const displayCount = formatWishlistNotificationCount(count);
  const countIsWide = displayCount.length > 1;

  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" aria-hidden>
      <Heart
        className={`${sizeClassName} transition-colors ${
          hasNotifications ? 'fill-red-500 text-red-500' : 'text-current'
        }`}
      />
      {hasNotifications && (
        <span
          className={`pointer-events-none absolute inset-0 flex items-center justify-center font-bold leading-none text-white ${
            countIsWide ? 'text-[7px]' : 'text-[9px]'
          }`}
        >
          {displayCount}
        </span>
      )}
    </span>
  );
}
