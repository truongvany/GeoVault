/**
 * M21 — Mobile Touch Detection & Auto-Landscape Fullscreen Lock Helper.
 * Safely invokes Fullscreen + Screen Orientation Lock (`landscape`) inside user gestures
 * (Android Chrome / Edge / PWA), with graceful fallback for iOS Safari.
 */

import { useEffect, useState } from 'react';

export function isTouchMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const hasTouch =
    (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) ||
    'ontouchstart' in window;
  const coarsePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const shortSide = Math.min(window.innerWidth, window.innerHeight);
  // Treat touch phones & compact tablets (< 920px short edge) as mobile touch devices
  return (hasTouch || coarsePointer) && shortSide <= 920;
}

/**
 * Must be called inside a click / tap user gesture for browsers to permit Fullscreen + Orientation Lock.
 */
export async function requestGameLandscape(): Promise<boolean> {
  if (typeof window === 'undefined' || !isTouchMobileDevice()) return false;

  // 1. Request Fullscreen first (Android Chrome requires Fullscreen before orientation.lock succeeds)
  try {
    const docEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    if (!document.fullscreenElement) {
      if (typeof docEl.requestFullscreen === 'function') {
        await docEl.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
      } else if (typeof docEl.webkitRequestFullscreen === 'function') {
        await docEl.webkitRequestFullscreen();
      }
    }
  } catch {
    // Ignore if browser blocks fullscreen (e.g. iOS Safari)
  }

  // 2. Lock orientation to landscape
  try {
    const orientation = window.screen?.orientation as
      | (ScreenOrientation & { lock?: (orientation: string) => Promise<void> })
      | undefined;
    if (orientation && typeof orientation.lock === 'function') {
      await orientation.lock('landscape');
      return true;
    }
  } catch {
    // iOS Safari or non-fullscreen desktop browsers reject lock — handled gracefully by MobileLandscapeGuard
  }

  return false;
}

export function useMobileLandscapeState(): {
  isTouchMobile: boolean;
  isPortrait: boolean;
  isCompactLandscape: boolean;
} {
  const read = () => {
    if (typeof window === 'undefined') {
      return { isTouchMobile: false, isPortrait: false, isCompactLandscape: false };
    }
    const mobile = isTouchMobileDevice();
    const portrait = window.innerHeight > window.innerWidth;
    const compactLandscape = mobile && !portrait && window.innerHeight <= 540;
    return { isTouchMobile: mobile, isPortrait: portrait, isCompactLandscape: compactLandscape };
  };

  const [state, setState] = useState(read);

  useEffect(() => {
    const update = () => setState(read());
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  return state;
}
