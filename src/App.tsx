/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {useEffect} from 'react';

export default function App() {
  useEffect(() => {
    const syncAppHeight = () => {
      const vv = window.visualViewport;
      const height = Math.round(vv && vv.height ? vv.height : window.innerHeight);
      if (height > 0) {
        document.documentElement.style.setProperty('--app-height', `${height}px`);
      }
    };

    syncAppHeight();
    window.addEventListener('resize', syncAppHeight);
    window.addEventListener('orientationchange', syncAppHeight);
    window.visualViewport?.addEventListener('resize', syncAppHeight);

    return () => {
      window.removeEventListener('resize', syncAppHeight);
      window.removeEventListener('orientationchange', syncAppHeight);
      window.visualViewport?.removeEventListener('resize', syncAppHeight);
    };
  }, []);

  return (
    <main className="w-full h-full overflow-hidden bg-[#0b0914]">
      <iframe
        src="/assets/aistudio/Fix_and_Restore_Every_Item_in_Player_214c71a6.html"
        title="GlassKit Audio Player"
        allow="autoplay; microphone"
        className="w-full h-full border-0 block"
      />
    </main>
  );
}
