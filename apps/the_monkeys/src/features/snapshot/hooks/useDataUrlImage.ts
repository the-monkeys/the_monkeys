'use client';

import { useEffect, useState } from 'react';

/**
 * Fetches a possibly-cross-origin image URL through Next's image proxy and
 * converts it to a data URL so it can be embedded in `html-to-image` exports
 * without tainting the canvas.
 *
 * Returns the original URL unchanged for empty/undefined or already-data URLs.
 */
export const useDataUrlImage = (
  url: string | undefined,
  onError?: () => void
): string | undefined => {
  const [image, setImage] = useState<{ url: string; data: string }>();

  useEffect(() => {
    if (!url || url.startsWith('data:')) {
      setImage(undefined);
      return;
    }

    let cancelled = false;
    const isAbsolute = /^https?:\/\//i.test(url);
    const fetchUrl = isAbsolute
      ? `/api/proxy-image?url=${encodeURIComponent(url)}`
      : url;

    fetch(fetchUrl)
      .then((r) => {
        if (!r.ok) throw new Error(`proxy ${r.status}`);
        return r.blob();
      })
      .then(
        (blob) =>
          new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(String(reader.result));
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(blob);
          })
      )
      .then((next) => {
        if (cancelled) return;
        setImage({ url, data: next });
      })
      .catch(() => {
        if (cancelled) return;
        setImage(undefined);
        onError?.();
      });

    return () => {
      cancelled = true;
    };
  }, [url, onError]);

  if (url?.startsWith('data:')) return url;
  return image && image.url === url ? image.data : undefined;
};
