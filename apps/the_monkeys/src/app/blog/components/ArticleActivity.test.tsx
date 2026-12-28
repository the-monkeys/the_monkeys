import { StrictMode } from 'react';

import useGetPublishedBlogDetailByBlogId from '@/hooks/blog/useGetPublishedBlogDetailByBlogId';
import {
  articleDiagnosticsKey,
  articleSource,
  readDetailsKey,
} from '@/lib/articleDiagnostics';
import { authFetcherV2 } from '@/services/fetcher';
import {
  QueryClient,
  QueryClientProvider,
  focusManager,
} from '@tanstack/react-query';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { ArticleActivity } from './ArticleActivity';

vi.mock('@/services/fetcher', () => ({ authFetcherV2: vi.fn() }));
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
  localStorage.removeItem(readDetailsKey);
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
  expect(JSON.parse(send.mock.calls[0][1].body).source).toBe(
    'Direct or unknown'
  );
  expect(JSON.parse(send.mock.calls[0][1].body).read_details).toBeUndefined();
  expect(JSON.parse(send.mock.calls[1][1].body).source).toBeUndefined();
});

it('sends detailed consent only with an open and both choices enabled', () => {
  localStorage.setItem(readDetailsKey, 'allow');
  localStorage.setItem(articleDiagnosticsKey, 'allow');
  const view = render(<ArticleActivity id='abc' receipt='ok' />);
  vi.advanceTimersByTime(2000);
  view.unmount();
  expect(
    send.mock.calls.map((c) => JSON.parse(c[1].body).read_details)
  ).toEqual([true, undefined]);
});

it('ignores an orphaned full address choice without basic diagnostics', () => {
  localStorage.setItem(readDetailsKey, 'allow');
  render(<ArticleActivity id='abc' receipt='ok' />);
  vi.advanceTimersByTime(2000);
  expect(JSON.parse(send.mock.calls[0][1].body).read_details).toBeUndefined();
});

it('does not extend the previous diagnostics opt-in to sources', () => {
  const legacy = 'monkeys.article-diagnostics.v1';
  localStorage.setItem(legacy, 'allow');
  try {
    render(<ArticleActivity id='abc' receipt='ok' />);
    vi.advanceTimersByTime(2000);
    expect(JSON.parse(send.mock.calls[0][1].body).source).toBeUndefined();
  } finally {
    localStorage.removeItem(legacy);
  }
});

it('only sends broad source categories and handles client-side navigation', () => {
  expect(articleSource('https://www.google.com/search?q=test')).toBe('Search');
  expect(articleSource('https://t.co/private')).toBe('Social');
  expect(articleSource('https://t.co.example.org/path')).toBe('Other site');
  expect(
    articleSource('https://www.google.com', location.origin + '/previous')
  ).toBe('Monkeys');
  expect(articleSource('https://monkeys.com.co/blog/a')).toBe('Monkeys');
  expect(articleSource('invalid')).toBe('Direct or unknown');
});

it('reports a long foreground read before the receipt expires', () => {
  const view = render(<ArticleActivity id='abc' receipt='10000.reader.sig' />);
  vi.advanceTimersByTime(32 * 60_000);
  expect(send.mock.calls.map((c) => JSON.parse(c[1].body).duration_ms)).toEqual(
    [0, 1_800_000]
  );
  view.unmount();
  expect(send).toHaveBeenCalledTimes(2);
});

it('resumes the same read after React Query refetches on focus', async () => {
  const client = new QueryClient();
  const get = vi.mocked(authFetcherV2);
  get
    .mockResolvedValueOnce({ read_receipt: '10000.reader.sig' })
    .mockResolvedValueOnce({ read_receipt: '20000.reader.new' });
  function Reader() {
    const { blog, isFresh } = useGetPublishedBlogDetailByBlogId('abc');
    return (
      <ArticleActivity
        id='abc'
        receipt={isFresh ? blog?.read_receipt : undefined}
      />
    );
  }
  try {
    const view = render(
      <QueryClientProvider client={client}>
        <Reader />
      </QueryClientProvider>
    );
    const settle = () =>
      act(async () => {
        await vi.advanceTimersByTimeAsync(1);
      });
    await settle();
    vi.advanceTimersByTime(6000);
    visibility('hidden');
    focusManager.setFocused(false);
    vi.advanceTimersByTime(4000);
    visibility('visible');
    focusManager.setFocused(true);
    await settle();
    expect(get).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(6000);
    view.unmount();
    const reports = send.mock.calls.map((c) => JSON.parse(c[1].body));
    expect(reports.at(-1)?.duration_ms).toBeCloseTo(12_000, -1);
    expect(
      reports.filter((r) => r.interaction_type === 'article_open')
    ).toHaveLength(1);
    expect(reports.at(-1)?.read_receipt).toBe('10000.reader.sig');
  } finally {
    client.clear();
    focusManager.setFocused(undefined);
  }
});

it('starts a separate counter when the reader or half-hour changes', () => {
  const view = render(<ArticleActivity id='abc' receipt='10000.reader.sig' />);
  vi.advanceTimersByTime(3000);
  view.rerender(<ArticleActivity id='abc' receipt='14000.other.sig' />);
  vi.advanceTimersByTime(2500);
  view.rerender(<ArticleActivity id='abc' receipt='1810000.other.sig' />);
  vi.advanceTimersByTime(2000);
  view.unmount();
  expect(send.mock.calls.map((c) => JSON.parse(c[1].body).duration_ms)).toEqual(
    [0, 3000, 0, 2500, 0, 2000]
  );
});

it('keeps discussion opens and duration separate and ignores an article-only opt-in', () => {
  localStorage.setItem(articleDiagnosticsKey, 'allow');
  localStorage.setItem(readDetailsKey, 'allow');
  const { unmount } = render(
    <ArticleActivity kind='discussion' id='def' receipt='1.thread.sig' />
  );
  vi.advanceTimersByTime(2300);
  unmount();
  expect(send).toHaveBeenCalledTimes(2);
  const [url, req] = send.mock.calls[0];
  expect(url).toBe('/api/v1/discussions/def/activity');
  expect(req.headers['X-Session-ID']).toBeTruthy();
  expect(req.headers['X-Visitor-ID']).toBeTruthy();
  expect(JSON.parse(req.body)).toEqual({
    interaction_type: 'discussion_open',
    read_receipt: '1.thread.sig',
    diagnostics: false,
    duration_ms: 0,
  });
  expect(JSON.parse(send.mock.calls[1][1].body)).toMatchObject({
    interaction_type: 'read_duration',
    duration_ms: 2300,
  });
});
