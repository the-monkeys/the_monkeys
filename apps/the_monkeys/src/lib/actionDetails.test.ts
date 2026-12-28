import { afterEach, expect, it, vi } from 'vitest';

import {
  actionDetailsKey,
  actionEvent,
  actionHeader,
  actionPage,
} from './actionDetails';

afterEach(() => {
  localStorage.removeItem(actionDetailsKey);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('only sends a category on opted-in first-party writes', () => {
  const header = () =>
    actionHeader('post', '/discussions/key/replies', '/api/v1');
  expect(header()).toBeUndefined();
  localStorage.setItem(actionDetailsKey, 'allow');
  vi.spyOn(document, 'referrer', 'get').mockReturnValue(
    'https://www.google.com/search?q=private'
  );
  expect(header()).toBe('v1:Search');
  for (const url of [
    '//groups/path',
    'https://example.org/groups',
    '/auth/login',
    '/user\\private',
  ])
    expect(actionHeader('put', url, '/api/v1')).toBeUndefined();
  expect(actionHeader('get', '/groups', '/api/v1')).toBeUndefined();
  expect(
    actionHeader('post', '/groups', 'https://example.org')
  ).toBeUndefined();
  expect(actionHeader('post', '/blog/key/schedule_blog', '/api/v2')).toBe(
    'v1:Search'
  );
  vi.stubGlobal('navigator', { globalPrivacyControl: true });
  expect(header()).toBeUndefined();
  vi.stubGlobal('navigator', { doNotTrack: '1' });
  expect(header()).toBeUndefined();
});

it('labels supported pages without exposing slugs, files or private paths', () => {
  expect(actionPage('/studio')).toBe('studio');
  expect(actionPage('/studio/magazine-cover')).toBe('magazine-cover');
  expect(actionPage('/cards/new')).toBe('cards');
  expect(actionPage('/snapshot/new')).toBe('snapshot');
  expect(actionPage('/events/quiz')).toBe('event');
  expect(actionPage('/groups/book-club')).toBe('group');
  for (const path of [
    '/events/new',
    '/groups/members',
    '/discussions/thread',
    '/admin',
    '/blog/title-id',
  ])
    expect(actionPage(path)).toBeUndefined();
});

it('reports optional exports without body data or referrer URLs', () => {
  const send = vi.fn().mockResolvedValue({});
  vi.stubGlobal('fetch', send);
  actionEvent('cover_download');
  expect(send).not.toHaveBeenCalled();
  localStorage.setItem(actionDetailsKey, 'allow');
  actionEvent('cover_download');
  expect(send).toHaveBeenCalledWith('/api/v2/activity/actions/cover_download', {
    method: 'POST',
    headers: { 'X-Monkeys-Activity-Details': 'v1:Direct or unknown' },
    keepalive: true,
    redirect: 'error',
    referrerPolicy: 'no-referrer',
  });
});

vi.mock('@/constants/api', () => ({
  API_URL: '/api/v1',
  API_URL_V2: '/api/v2',
}));
vi.mock('@/utils/requestHeaders', () => ({
  getAllRequestHeaders: async () => ({}),
}));

it('applies consent on real v1 and v2 requests and clears it on retries', async () => {
  const { default: api } = await import('@/services/api/axiosInstance');
  const { default: apiV2 } = await import('@/services/api/axiosInstanceV2');
  for (const [client, path] of [
    [api, '/discussions/a/replies'],
    [api, '/groups'],
    [api, '/events/a/save'],
    [api, '/blog/publish/a'],
    [apiV2, '/blog/a/schedule_blog'],
  ] as const) {
    const name = 'X-Monkeys-Activity-Details';
    localStorage.setItem(actionDetailsKey, 'allow');
    const first = await client.post(
      path,
      {},
      {
        adapter: async (config) => ({
          config,
          headers: {},
          status: 200,
          statusText: 'OK',
          data: null,
        }),
      }
    );
    expect(first.config.headers.get(name)).toBe('v1:Direct or unknown');
    localStorage.setItem(actionDetailsKey, 'deny');
    const retry = await client.request(first.config);
    expect(retry.config.headers.has(name)).toBe(false);
  }
});
