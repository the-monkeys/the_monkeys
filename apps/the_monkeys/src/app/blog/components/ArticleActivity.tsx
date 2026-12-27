'use client';

import { useEffect } from 'react';

import { articleDiagnosticsAllowed } from '@/lib/articleDiagnostics';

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
  useEffect(() => {
    if (!receipt || !id) return;
    let start: number | undefined;
    let visible = 0;
    let opened = false;
    let timer: ReturnType<typeof setTimeout>;

    function send(type: 'article_open' | 'read_duration') {
      void fetch('/api/v2/blog/' + encodeURIComponent(id) + '/activity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        referrerPolicy: 'origin',
        body: JSON.stringify({
          interaction_type: type,
          read_receipt: receipt,
          diagnostics: articleDiagnosticsAllowed(),
          duration_ms:
            type === 'read_duration'
              ? Math.min(MAX_MS, Math.floor(visible))
              : 0,
        }),
      }).catch(() => {
        /* Reading never depends on telemetry. */
      });
    }

    function pause() {
      clearTimeout(timer);
      if (start === undefined) return;
      visible += performance.now() - start;
      start = undefined;
      if (opened) send('read_duration');
    }
    function resume() {
      if (start !== undefined || document.visibilityState !== 'visible') return;
      start = performance.now();
      if (!opened) {
        timer = setTimeout(
          () => {
            if (document.visibilityState !== 'visible') return;
            opened = true;
            send('article_open');
          },
          Math.max(0, OPEN_MS - visible)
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
