'use client';

import { useEffect, useRef } from 'react';

import { articleDiagnosticsAllowed, articleSource, readDetailsKey } from '@/lib/articleDiagnostics';

const OPEN_MS = 1500;
const MAX_MS = 30 * 60 * 1000;

// Mounted inside the content gate. Server rendering, hidden tabs, exports and
// the initial metadata fetch cannot start this timer.
export function ArticleActivity({
  id,
  receipt,
}: {
  id: string;
  receipt?: string;
}) {
  const current = useRef<{
    key: string;
    receipt: string;
    visible: number;
    opened: boolean;
    deadline: number;
  } | null>(null);

  useEffect(() => {
    if (!receipt || !id) return;

    // A focus refetch pauses this effect, then supplies a new signed receipt.
    // Match the Gateway's fixed UTC window and reader alias. Only the server
    // verifies the signature and decides whether a report can be accepted.
    const [issued, alias] = receipt.split('.');
    const key = JSON.stringify([
      id,
      alias,
      Math.floor(Number(issued) / MAX_MS),
    ]);
    if (current.current?.key !== key) {
      current.current = {
        key,
        receipt,
        visible: 0,
        opened: false,
        deadline: performance.now() + MAX_MS,
      };
    }
    const read = current.current;
    let start: number | undefined;
    let timer: ReturnType<typeof setTimeout>;
    let limit: ReturnType<typeof setTimeout>;

    function send(type: 'article_open' | 'read_duration') {
      const diagnostics = articleDiagnosticsAllowed();
      const source = diagnostics && type === 'article_open'
        ? articleSource(document.referrer, performance.getEntriesByType?.('navigation')[0]?.name)
        : undefined;
      void fetch('/api/v2/blog/' + encodeURIComponent(id) + '/activity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        referrerPolicy: 'origin',
        body: JSON.stringify({
          interaction_type: type,
          read_receipt: read.receipt,
          diagnostics,
          read_details: diagnostics && type === 'article_open' && articleDiagnosticsAllowed(readDetailsKey)
            ? true
            : undefined,
          source,
          duration_ms:
            type === 'read_duration'
              ? Math.min(MAX_MS, Math.floor(read.visible))
              : 0,
        }),
      }).catch(() => {
        /* Reading never depends on telemetry. */
      });
    }

    function pause() {
      clearTimeout(timer);
      clearTimeout(limit);
      if (start === undefined) return;
      read.visible += Math.min(performance.now(), read.deadline) - start;
      start = undefined;
      if (read.opened) send('read_duration');
    }
    function resume() {
      if (start !== undefined || document.visibilityState !== 'visible') return;
      const now = performance.now();
      if (now >= read.deadline) return;
      start = now;
      // Uninterrupted readers may leave after the server's expiry grace.
      limit = setTimeout(pause, read.deadline - now);
      if (!read.opened) {
        timer = setTimeout(
          () => {
            if (document.visibilityState !== 'visible') return;
            read.opened = true;
            send('article_open');
          },
          Math.max(0, OPEN_MS - read.visible)
        );
      }
    }
    function onVisibilityChange() {
      if (document.visibilityState === 'visible') resume();
      else pause();
    }
    resume();
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', pause);
    window.addEventListener('pageshow', resume);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', pause);
      window.removeEventListener('pageshow', resume);
      pause();
    };
  }, [id, receipt]);
  return null;
}
