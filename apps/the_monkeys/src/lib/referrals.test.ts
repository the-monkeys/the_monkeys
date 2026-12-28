import { afterEach, expect, it, vi } from 'vitest';

import {
  observeReferrals,
  referralKey,
  referralPage,
  referralSource,
} from './referrals';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.removeItem(referralKey);
});

it.each([
  ['/', 'Home', ''],
  ['/feed', 'Following', ''],
  ['/discussions/abc', 'Discussions', 'abc'],
  ['/groups/sun', 'Groups', 'sun'],
  ['/blog/title-post-a34', 'Articles', 'a34'],
  ['/events/summit', 'Events', 'summit'],
  ['/studio/magazine-cover', 'Studio', 'magazine-cover'],
  ['/snapshot/new?view=x', 'Studio', 'snapshot'],
  ['/cards/new', 'Studio', 'cards'],
  ['/snapshot/discussion/private-id', 'Studio', 'snapshot'],
  ['/cards/abc', 'Studio', 'cards'],
  ['/someone', 'Profiles', ''],
  ['/orbiter/news', 'Orbiter', 'news'],
  ['/topics/ai', 'Topics', 'ai'],
  ['/search?q=private', 'Search', ''],
  ['/learn', 'Learning', ''],
])('limits %s to section and safe item', (path, section, item) =>
  expect(referralPage(path)).toEqual({ section, item })
);
it('omits private paths', () => {
  for (const path of [
    '/auth/login',
    '/settings',
    '/groups/invite/secret',
    'bad/cards/new',
    '//unrelated.example',
    '/events/new',
    '/events/foo/manage',
    '/edit/post',
    '/groups/team/members',
    '/cookies',
  ])
    expect(referralPage(path)).toBeUndefined();
});
it('allows known sources without paths or spoofed domains', () => {
  expect(referralSource('https://www.google.com/search?q=private')).toBe(
    'Google'
  );
  expect(referralSource('https://t.co/abc')).toBe('X');
  expect(referralSource('https://www.linkedin.com/users/someone')).toBe(
    'LinkedIn'
  );
  expect(referralSource('https://google.com.other.test/search')).toBe(
    'Other site'
  );
  expect(referralSource('https://monkeys.com.co/groups/team')).toBe(
    'Monkeys / Groups'
  );
  expect(referralSource('')).toBe('Direct or unknown');
});
it('requires separate consent and one visible interval per visit, including client-side navigation', () => {
  vi.useFakeTimers();
  const send = vi.fn().mockResolvedValue({});
  vi.stubGlobal('fetch', send);
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
  const page = observeReferrals();
  page('/groups/one');
  vi.advanceTimersByTime(1700);
  expect(send).not.toHaveBeenCalled();
  localStorage.setItem(referralKey, 'allow');
  page('/groups/two')?.();
  const cleanup = page('/groups/two');
  vi.advanceTimersByTime(1600);
  cleanup?.();
  page('/groups/two');
  vi.advanceTimersByTime(1600);
  expect(send).toHaveBeenCalledTimes(1);
  const end = page('/discussions/id123');
  vi.advanceTimersByTime(1600);
  end?.();
  const [url, init] = send.mock.calls[1];
  expect(url).toBe('/api/v2/activity/referrals');
  expect(JSON.parse(init.body)).toMatchObject({
    source: 'Monkeys / Groups',
    item: 'id123',
    consent: true,
    visit: expect.stringMatching(/^[0-9a-f]{32}$/),
  });
  expect(init.referrerPolicy).toBe('no-referrer');
  expect(init.body).not.toContain('two');
  const stop = page('/events/test');
  localStorage.removeItem(referralKey);
  vi.advanceTimersByTime(2000);
  stop?.();
  expect(send).toHaveBeenCalledTimes(2);
});
it.each([503, 400, 429])(
  'retries once with the same visit only for unavailable service (%i)',
  async (status) => {
    vi.useFakeTimers();
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    localStorage.setItem(referralKey, 'allow');
    const send = vi.fn().mockResolvedValue({ status });
    vi.stubGlobal('fetch', send);
    const stop = observeReferrals()('/events/example');
    await vi.advanceTimersByTimeAsync(4000);
    stop?.();
    expect(send).toHaveBeenCalledTimes(status === 503 ? 2 : 1);
    if (status === 503)
      expect(send.mock.calls[0][1].body).toBe(send.mock.calls[1][1].body);
  }
);
