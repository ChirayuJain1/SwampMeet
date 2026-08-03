import React from 'react';
import { Bell, TrendingDown, PackageX } from 'lucide-react';

export function WishlistNoticeBanner({ notice }) {
  if (!notice) return null;

  const { priceDrops, unavailable, hint } = notice;

  return (
    <div
      role="alert"
      aria-live="polite"
      className="mb-6 overflow-hidden rounded-xl border border-purple-100 bg-gradient-to-br from-purple-50/90 via-white to-white shadow-sm"
    >
      <div className="flex gap-3 p-4 sm:gap-4 sm:p-5">
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-purple-100 ring-4 ring-purple-50"
          aria-hidden
        >
          <Bell className="h-5 w-5 text-purple-600" />
        </div>

        <div className="min-w-0 flex-1 space-y-2.5">
          <p className="text-sm font-semibold text-gray-900 sm:text-base">New since your last visit</p>

          <div className="flex flex-wrap gap-2">
            {priceDrops > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-green-200 bg-green-50 px-2.5 py-1 text-xs font-medium text-green-800">
                <TrendingDown className="h-3.5 w-3.5 shrink-0" aria-hidden />
                {priceDrops} price {priceDrops === 1 ? 'drop' : 'drops'}
              </span>
            )}
            {unavailable > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900">
                <PackageX className="h-3.5 w-3.5 shrink-0" aria-hidden />
                {unavailable} sold or removed
              </span>
            )}
          </div>

          <ul className="space-y-1 text-xs text-gray-600 sm:text-sm">
            {priceDrops > 0 && (
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-green-500" aria-hidden />
                <span>Look for <span className="font-medium text-green-700">green prices</span> under Available</span>
              </li>
            )}
            {unavailable > 0 && (
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" aria-hidden />
                <span>Check <span className="font-medium text-amber-800">No Longer Available</span> below</span>
              </li>
            )}
            <li className="flex items-start gap-2 text-gray-500">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gray-300" aria-hidden />
              <span>{hint}</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
