import { useEffect } from 'react';

/** What fits on a page in landscape, A4 as well as Letter, in CSS pixels. */
const PAGE = { width: 990, height: 725 };

/** Prints the window as it looks, on one page. The charts keep their size on paper, so everything gets smaller together. */
export function usePrint() {
  useEffect(() => {
    const prepare = () => {
      const { style } = document.documentElement;
      const { offsetWidth: width, offsetHeight: height } = document.querySelector('main')!;
      style.setProperty('--print-width', `${width}px`);
      style.setProperty('--print-height', `${height}px`);
      style.setProperty('--print-zoom', `${Math.min(PAGE.width / width, PAGE.height / height)}`);
    };
    window.addEventListener('beforeprint', prepare);
    return () => window.removeEventListener('beforeprint', prepare);
  }, []);
}
