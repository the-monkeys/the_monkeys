import type { CafeCardData } from './tableTalk';

export async function fetchCafeCard(path: string): Promise<CafeCardData> {
  const res = await fetch(`${path}/image?variant=cafe&format=json`, {
    credentials: 'omit',
    cache: 'no-store',
  });
  if (!res.ok) throw new Error('Card unavailable');
  return res.json();
}

function fetchDiscussionImage(url: string) {
  return fetch(url, { credentials: 'omit', cache: 'no-store' }).then(
    async (response) => {
      if (
        !response.ok ||
        !response.headers.get('content-type')?.startsWith('image/png')
      ) {
        throw new Error('The discussion image could not be loaded.');
      }
      return response.blob();
    }
  );
}

export async function copyDiscussionSnap(
  url: string
): Promise<{ copied: boolean; blob?: Blob }> {
  return copyDiscussionPng(fetchDiscussionImage(url));
}

export async function copyDiscussionPng(png: Promise<Blob>) {
  if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
    try {
      // Start write synchronously with the click; Safari accepts a promised Blob.
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': png }),
      ]);
      return { copied: true };
    } catch {
      // The browser may deny clipboard permission. Keep the image for download.
    }
  }
  return { copied: false, blob: await png };
}
