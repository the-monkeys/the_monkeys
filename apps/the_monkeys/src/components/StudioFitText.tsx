'use client';

import { CSSProperties, useEffect, useRef } from 'react';

// Fit the actual glyphs, including wide characters and unbroken names, at export size.
export function StudioFitText({
  text,
  max,
  height,
  style,
  wrap = false,
}: {
  text: string;
  max: number;
  height: number;
  style?: CSSProperties;
  wrap?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let width = 0;
    const fit = () => {
      width = el.clientWidth;
      if (!width) return;
      el.style.fontSize = max + 'px';
      if (el.scrollWidth <= el.clientWidth && el.scrollHeight <= height) return;
      let low = 1,
        high = Math.floor(max);
      while (low < high) {
        const mid = Math.ceil((low + high) / 2);
        el.style.fontSize = mid + 'px';
        if (el.scrollWidth > el.clientWidth || el.scrollHeight > height)
          high = mid - 1;
        else low = mid;
      }
      el.style.fontSize = low + 'px';
    };
    fit();
    // Fixed-size exports are scaled outside the label. Only refit if its
    // actual space changes (for example when a QR code appears).
    const observer = new ResizeObserver(() => {
      if (el.clientWidth !== width) fit();
    });
    observer.observe(el);
    document.fonts?.addEventListener('loadingdone', fit);
    return () => {
      observer.disconnect();
      document.fonts?.removeEventListener('loadingdone', fit);
    };
  }, [
    text,
    max,
    height,
    wrap,
    style?.fontFamily,
    style?.fontWeight,
    style?.fontStyle,
    style?.letterSpacing,
    style?.textTransform,
    style?.lineHeight,
  ]);
  if (!text.trim()) return null;
  return (
    <div
      ref={ref}
      style={{
        fontFamily: 'inherit',
        fontSize: max,
        lineHeight: 1.06,
        whiteSpace: wrap ? 'pre-line' : 'nowrap',
        overflowWrap: 'anywhere',
        ...style,
      }}
    >
      {text}
    </div>
  );
}
