/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {useEffect} from 'react';

export default function App() {
  useEffect(() => {
    const syncAppHeight = () => {
      const vv = window.visualViewport;
      const isUnzoomed = !vv || !vv.scale || Math.abs(vv.scale - 1) < 0.05;
      const height = Math.round(isUnzoomed && vv && vv.height ? vv.height : window.innerHeight);
      if (height > 0) {
        document.documentElement.style.setProperty('--app-height', `${height}px`);
      }
    };

    const preventGesture = (e: Event) => {
      e.preventDefault();
    };
    const preventPinchTouch = (e: TouchEvent) => {
      if (e.touches && e.touches.length > 1) {
        e.preventDefault();
      }
    };
    const preventWheelZoom = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
      }
    };
    const preventKeyZoom = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && ['+', '=', '-', '_', '0'].includes(e.key)) {
        e.preventDefault();
      }
    };

    syncAppHeight();
    window.addEventListener('resize', syncAppHeight);
    window.addEventListener('orientationchange', syncAppHeight);
    window.visualViewport?.addEventListener('resize', syncAppHeight);
    document.addEventListener('gesturestart', preventGesture, {passive: false});
    document.addEventListener('gesturechange', preventGesture, {passive: false});
    document.addEventListener('gestureend', preventGesture, {passive: false});
    document.addEventListener('touchmove', preventPinchTouch, {passive: false});
    window.addEventListener('wheel', preventWheelZoom, {passive: false});
    window.addEventListener('keydown', preventKeyZoom);

    return () => {
      window.removeEventListener('resize', syncAppHeight);
      window.removeEventListener('orientationchange', syncAppHeight);
      window.visualViewport?.removeEventListener('resize', syncAppHeight);
      document.removeEventListener('gesturestart', preventGesture);
      document.removeEventListener('gesturechange', preventGesture);
      document.removeEventListener('gestureend', preventGesture);
      document.removeEventListener('touchmove', preventPinchTouch);
      window.removeEventListener('wheel', preventWheelZoom);
      window.removeEventListener('keydown', preventKeyZoom);
    };
  }, []);

  return (
    <main className="fixed inset-0 w-full h-full overflow-hidden bg-[#0b0914]">
      <iframe
        src="/assets/aistudio/Fix_and_Restore_Every_Item_in_Player_214c71a6.html"
        title="GlassKit Audio Player"
        allow="autoplay; microphone; display-capture"
        scrolling="no"
        className="w-full h-full border-0 block"
      />
    </main>
  );
}
