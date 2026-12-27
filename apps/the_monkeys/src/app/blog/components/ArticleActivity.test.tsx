import { StrictMode } from 'react';

import { articleDiagnosticsKey } from '@/lib/articleDiagnostics';
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { ArticleActivity } from './ArticleActivity';

const send = vi.fn().mockResolvedValue({});
function visibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    value: state,
  });
  document.dispatchEvent(new Event('visibilitychange'));
}
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
  vi.stubGlobal('fetch', send);
  visibility('visible');
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  send.mockClear();
  localStorage.removeItem(articleDiagnosticsKey);
  Reflect.deleteProperty(document, 'visibilityState');
});
it('counts visible time only, once under StrictMode, with no diagnostic opt-in', () => {
  visibility('hidden');
  const { unmount } = render(
    <StrictMode>
      <ArticleActivity id='abc' receipt='ok' />
    </StrictMode>
  );
  vi.advanceTimersByTime(8000);
  visibility('visible');
  vi.advanceTimersByTime(900);
  visibility('hidden');
  vi.advanceTimersByTime(9000);
  expect(send).not.toHaveBeenCalled();
  visibility('visible');
  vi.advanceTimersByTime(1100);
  expect(send).toHaveBeenCalledTimes(1);
  unmount();
  expect(send).toHaveBeenCalledTimes(2);
  expect(send.mock.calls[0][0]).toBe('/api/v2/blog/abc/activity');
  expect(send.mock.calls.map((c) => JSON.parse(c[1].body))).toEqual([
    {
      interaction_type: 'article_open',
      read_receipt: 'ok',
      duration_ms: 0,
      diagnostics: false,
    },
    {
      interaction_type: 'read_duration',
      read_receipt: 'ok',
      duration_ms: 2000,
      diagnostics: false,
    },
  ]);
});
it('ignores a stale render and a short bounce', () => {
  const view = render(<ArticleActivity id='abc' />);
  vi.advanceTimersByTime(5000);
  view.rerender(<ArticleActivity id='abc' receipt='ok' />);
  vi.advanceTimersByTime(500);
  view.unmount();
  vi.advanceTimersByTime(3000);
  expect(send).not.toHaveBeenCalled();
});
it('checks optional diagnostics at send time and cleans up after pagehide', () => {
  localStorage.setItem(articleDiagnosticsKey, 'allow');
  const view = render(<ArticleActivity id='abc' receipt='ok' />);
  vi.advanceTimersByTime(2000);
  localStorage.removeItem(articleDiagnosticsKey);
  window.dispatchEvent(new Event('pagehide'));
  view.unmount();
  expect(send.mock.calls.map((c) => JSON.parse(c[1].body).diagnostics)).toEqual(
    [true, false]
  );
});
