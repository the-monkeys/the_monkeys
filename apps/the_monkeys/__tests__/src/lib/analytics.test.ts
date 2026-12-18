import {
  createAnalyticsConsentStore,
  createPageAnalytics,
  getAnalyticsPage,
  getBingVerification,
  getGaMeasurementId,
  sanitizeAnalyticsReferrer,
} from '@/lib/analytics';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const id = 'G-0123456789';
const cover = '/studio/magazine-cover';
const legacyKey = 'monkeys.analytics-consent.v1';
const repeatKey = 'monkeys.cover-created.v1';
const options = {
  measurementId: id,
  mode: 'production',
  hostname: 'monkeys.com.co',
  propertyReviewed: true,
};
let disconnect: (() => void) | undefined;
let consent: ReturnType<typeof createAnalyticsConsentStore>;
const layer = () =>
  (window as unknown as { dataLayer: ArrayLike<unknown>[] }).dataLayer ?? [];
const commands = () => layer().map((entry) => Array.from(entry));
const views = () => commands().filter((entry) => entry[0] === 'event');
const disabled = () =>
  (window as unknown as Record<string, unknown>)[`ga-disable-${id}`];
const loader = () => document.querySelector<HTMLScriptElement>('#monkeys-ga4');
function start(overrides = {}) {
  const controller = createPageAnalytics({ ...options, ...overrides }, consent);
  disconnect = controller.connect();
  return controller;
}
function load() {
  loader()?.dispatchEvent(new Event('load'));
}

beforeEach(() => {
  localStorage.clear();
  document.head.innerHTML = '';
  delete (window as unknown as Record<string, unknown>).dataLayer;
  delete (window as unknown as Record<string, unknown>)[`ga-disable-${id}`];
  consent = createAnalyticsConsentStore();
});
afterEach(() => {
  disconnect?.();
  disconnect = undefined;
  vi.restoreAllMocks();
});

it('keeps a legacy grant limited to the original public page views until a new opt-in', () => {
  localStorage.setItem(legacyKey, 'granted');
  const controller = start();
  controller.setPathname('/blog/article');
  load();
  controller.setPathname('/auth/register');
  controller.coverRegistered();
  controller.setPathname(cover);
  controller.coverEvent('cover_completed');
  controller.coverEvent('cover_download');
  expect(views().map((event) => event[1])).toEqual(['page_view']);
  expect(disabled()).toBe(true);
  expect(localStorage.getItem(repeatKey)).toBeNull();
  consent.set(true);
  controller.coverEvent('cover_share');
  expect(views().map((event) => event[1])).toEqual([
    'page_view',
    'page_view',
    'cover_share',
  ]);
});

it('drops a queued cover page view if another tab restores page-only consent', () => {
  consent.set(true);
  const controller = start();
  controller.setPathname(cover);
  controller.setPathname('/blog');
  localStorage.setItem(legacyKey, 'granted');
  window.dispatchEvent(new StorageEvent('storage', { key: legacyKey }));
  load();
  expect(views()).toEqual([
    ['event', 'page_view', expect.objectContaining({ page_path: '/blog' })],
  ]);
});

it('sends consented early cover actions once in order after the loader is ready', () => {
  consent.set(true);
  const controller = start();
  controller.setPathname('/auth/register');
  controller.coverRegistered();
  expect(loader()).toBeNull();
  controller.setPathname(cover);
  controller.coverEvent('cover_completed');
  controller.coverEvent('cover_download');
  controller.coverEvent('cover_share');
  expect(views()).toEqual([]);
  expect(localStorage.getItem(repeatKey)).toBeNull();
  load();
  controller.setPathname(cover + '?title=private');
  expect(views().map((event) => event[1])).toEqual([
    'page_view',
    'cover_registration',
    'cover_completed',
    'cover_download',
    'cover_share',
  ]);
  expect(localStorage.getItem(repeatKey)).toBe('1');
  consent.set(false);
  expect(localStorage.getItem(repeatKey)).toBeNull();
});

it.each(['revoke', 'downgrade', 'navigate', 'disconnect', 'hide'])(
  'discards pending actions and registration on %s even if the visitor returns',
  (reason) => {
    consent.set(true);
    const controller = start();
    controller.setPathname('/auth/register');
    controller.coverRegistered();
    controller.setPathname(cover);
    controller.coverEvent('cover_completed');
    controller.coverEvent('cover_share');
    if (reason === 'revoke') {
      consent.set(false);
      consent.set(true);
    } else if (reason === 'downgrade') {
      localStorage.setItem(legacyKey, 'granted');
      window.dispatchEvent(new StorageEvent('storage', { key: legacyKey }));
      consent.set(true);
    } else if (reason === 'navigate') {
      controller.setPathname('/blog');
      controller.setPathname(cover);
    } else if (reason === 'disconnect') {
      disconnect?.();
      disconnect = controller.connect();
    } else {
      window.dispatchEvent(new Event('pagehide'));
      load();
      expect(disabled()).toBe(true);
      expect(views()).toEqual([]);
      window.dispatchEvent(new Event('pageshow'));
    }
    load();
    expect(views().map((event) => event[1])).toEqual(
      reason === 'navigate'
        ? ['page_view', 'page_view', 'page_view']
        : ['page_view']
    );
    expect(localStorage.getItem(repeatKey)).toBeNull();
  }
);

it('does not associate a later cover visit with a cancelled registration redirect', () => {
  consent.set(true);
  const controller = start();
  controller.setPathname('/auth/register');
  controller.coverRegistered();
  controller.setPathname('/feed');
  controller.setPathname(cover);
  load();
  expect(views().map((event) => event[1])).toEqual(['page_view']);
});

it('keeps cover metrics separate and event data private and consent-gated', () => {
  const controller = start();
  const path = '/studio/magazine-cover';
  controller.setPathname(path + '?text=private');
  controller.coverEvent('cover_download');
  expect(views()).toHaveLength(0);
  consent.set(true);
  load();
  controller.coverEvent('cover_completed');
  controller.coverEvent('cover_download');
  controller.coverEvent('cover_share');
  controller.setPathname('/auth/register');
  controller.coverEvent('cover_completed');
  controller.coverRegistered();
  controller.setPathname(path);
  controller.coverEvent('cover_completed');
  consent.set(false);
  controller.coverEvent('cover_share');
  expect(views().map((v) => v[1])).toEqual([
    'page_view',
    'cover_completed',
    'cover_download',
    'cover_share',
    'page_view',
    'cover_registration',
    'cover_repeat',
    'cover_completed',
  ]);
  expect(JSON.stringify(views())).not.toContain('private');
});

describe('analytics configuration and public context', () => {
  it.each([
    '',
    'G-123',
    'G-0123456789<script>',
    ' G-0123456789',
    'UA-123',
    undefined,
  ])('rejects unsafe ID %s', (value) => {
    expect(
      getGaMeasurementId(value, 'production', 'monkeys.com.co')
    ).toBeNull();
  });
  it.each([
    'localhost',
    'preview.monkeys.com.co',
    'monkeys.com.co.evil.test',
    'staging.example.com',
  ])('rejects hostname %s', (hostname) => {
    expect(getGaMeasurementId(id, 'production', hostname)).toBeNull();
  });
  it('allows only production and the two canonical hosts', () => {
    expect(getGaMeasurementId(id, 'development', 'monkeys.com.co')).toBeNull();
    expect(getGaMeasurementId(id, 'test', 'monkeys.com.co')).toBeNull();
    expect(getGaMeasurementId(id, 'production', 'monkeys.com.co')).toBe(id);
    expect(getGaMeasurementId(id, 'production', 'www.monkeys.com.co')).toBe(id);
  });
  it.each([
    ['/blog/someone@example.com-123?email=secret#phone', '/blog', 'Articles'],
    ['/events/private-author-text-123', '/events', 'Events'],
    ['/groups/sensitive-group-id', '/groups', 'Groups'],
    ['/discussions/sensitive-id', '/discussions', 'Discussions'],
    ['/topics/sensitive-topic', '/topics', 'Topics'],
    ['/snapshot', '/snapshot', 'Studio'],
  ])('reduces %s to a fixed public label', (path, section, title) => {
    expect(getAnalyticsPage(path)).toEqual({
      page_location: `https://monkeys.com.co${section}`,
      page_path: section,
      page_title: title,
    });
  });
  it.each([
    '/auth/login',
    '/settings',
    '/library',
    '/edit/123',
    '/admin',
    '/private',
    '/someone@example.com',
    '/feed',
    '/search',
    '/events/new',
    '/events/slug/manage',
    '/groups/new',
    '/groups/slug/requests',
    '/groups/invite/token',
    '/snapshot/123',
    '/snapshot/new',
    '/cards/123',
    '/blog/%70review',
    '/blog/slug/extra',
    '//events',
    '/unknown',
  ])('does not measure %s', (path) => {
    expect(getAnalyticsPage(path)).toBeNull();
  });
  it('keeps only an external origin and omits internal/account referrers', () => {
    expect(
      sanitizeAnalyticsReferrer('https://www.google.com/search?q=private#x')
    ).toBe('https://www.google.com');
    for (const value of [
      '',
      'invalid',
      'javascript:alert(1)',
      'https://user:pass@example.com/x',
      'https://monkeys.com.co/blog/private?x=y',
      'https://www.monkeys.com.co/auth/login',
      'https://accounts.google.com/oauth?email=x',
      'https://example.com/account/secret',
    ]) {
      expect(sanitizeAnalyticsReferrer(value)).toBe('');
    }
  });
  it('validates optional Bing verification without a fallback token', () => {
    expect(getBingVerification('0123456789abcdef0123456789ABCDEF')).toEqual({
      'msvalidate.01': '0123456789abcdef0123456789ABCDEF',
    });
    for (const token of [
      undefined,
      '',
      'bad',
      '0123456789abcdef0123456789ABCDEF<script>',
    ])
      expect(getBingVerification(token)).toBeUndefined();
  });
});

describe('consent-gated GA page views', () => {
  it.each([
    { measurementId: undefined },
    { hostname: 'localhost' },
    { mode: 'development' },
    { propertyReviewed: false },
  ])(
    'preserves existing cookies when the integration is inactive: %j',
    (overrides) => {
      document.cookie = '_ga=legacy; path=/';
      document.cookie = 'mat=essential; path=/';
      start(overrides).setPathname('/events');
      expect(document.cookie).toContain('_ga=legacy');
      expect(document.cookie).toContain('mat=essential');
      expect(loader()).toBeNull();
      expect(commands()).toEqual([]);
    }
  );
  it('makes no loader or commands without opt-in', () => {
    start().setPathname('/events');
    expect(loader()).toBeNull();
    expect(commands()).toEqual([]);
    expect(disabled()).toBe(true);
  });
  it.each([
    { measurementId: '' },
    { hostname: 'localhost' },
    { mode: 'development' },
    { propertyReviewed: false },
  ])(
    'does not load with unsafe or unreviewed configuration %j',
    (overrides) => {
      consent.set(true);
      start(overrides).setPathname('/events');
      expect(loader()).toBeNull();
      expect(commands()).toEqual([]);
    }
  );
  it('sets coarse global defaults before the single no-referrer loader and suppresses automatic pageviews', () => {
    consent.set(true);
    vi.spyOn(document, 'referrer', 'get').mockReturnValue(
      'https://monkeys.com.co/auth/login?email=secret'
    );
    const controller = start();
    controller.setPathname('/blog/private-title-id?email=secret#phone');
    expect(loader()?.src).toBe(
      'https://www.googletagmanager.com/gtag/js?id=G-0123456789'
    );
    expect(loader()?.referrerPolicy).toBe('no-referrer');
    expect(commands()[0]).toEqual([
      'consent',
      'default',
      {
        analytics_storage: 'denied',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
      },
    ]);
    expect(commands().find((entry) => entry[0] === 'set')?.[1]).toMatchObject({
      page_location: 'https://monkeys.com.co/blog',
      page_title: 'Articles',
      page_referrer: '',
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });
    expect(views()).toHaveLength(0);
    load();
    expect(commands().find((entry) => entry[0] === 'config')).toEqual([
      'config',
      id,
      expect.objectContaining({
        send_page_view: false,
        page_location: 'https://monkeys.com.co/blog',
        page_title: 'Articles',
        page_referrer: '',
      }),
    ]);
    expect(views()).toHaveLength(1);
    expect(JSON.stringify(commands())).not.toMatch(
      /private-title|secret|phone|user_id/
    );
    controller.setPathname('/blog/private-title-id');
    expect(document.querySelectorAll('#monkeys-ga4')).toHaveLength(1);
    expect(views()).toHaveLength(1);
  });
  it.each([
    ['/blog/first', '/blog/second', '/blog'],
    ['/events/first', '/events/second', '/events'],
    ['/groups/first', '/groups/second', '/groups'],
  ])(
    'counts distinct %s routes without exposing paths or duplicating rerenders',
    (first, second, coarse) => {
      consent.set(true);
      const controller = start();
      controller.setPathname(first);
      load();
      controller.setPathname(first);
      controller.setPathname(`${first}?email=x#phone`);
      disconnect?.();
      disconnect = controller.connect();
      controller.setPathname(second);
      controller.setPathname(second);
      expect(views()).toHaveLength(2);
      expect(
        views().map(
          (entry) => (entry[2] as Record<string, string>).page_location
        )
      ).toEqual([
        `https://monkeys.com.co${coarse}`,
        `https://monkeys.com.co${coarse}`,
      ]);
      expect(JSON.stringify(commands())).not.toMatch(
        /first|second|email|phone/
      );
      expect(commands().filter((entry) => entry[0] === 'config')).toHaveLength(
        1
      );
    }
  );
  it('disables collection and replaces global context immediately on private routes, then resumes public views', () => {
    consent.set(true);
    const controller = start();
    controller.setPathname('/events/public');
    load();
    expect(disabled()).toBe(false);
    controller.setPathname('/auth/login');
    expect(disabled()).toBe(true);
    expect(
      commands()
        .filter((entry) => entry[0] === 'set')
        .at(-1)?.[1]
    ).toMatchObject({
      page_location: 'https://monkeys.com.co/',
      page_title: 'Monkeys',
      page_referrer: '',
    });
    expect(views()).toHaveLength(1);
    controller.setPathname('/events/public');
    expect(disabled()).toBe(false);
    expect(views()).toHaveLength(2);
  });
  it('counts distinct opted-in public visits while the loader is pending without exposing their paths', () => {
    consent.set(true);
    const controller = start();
    controller.setPathname('/blog/slow-first');
    controller.setPathname('/blog/slow-second');
    controller.setPathname('/blog/slow-second?email=secret#phone');
    expect(views()).toHaveLength(0);
    load();
    expect(views()).toHaveLength(2);
    expect(JSON.stringify(views())).not.toMatch(
      /slow-first|slow-second|email|secret|phone/
    );
  });
  it('never loads on a private initial route even with consent', () => {
    consent.set(true);
    start().setPathname('/settings');
    expect(loader()).toBeNull();
    expect(views()).toHaveLength(0);
  });
  it('rechecks consent and route when a slow script finishes', () => {
    consent.set(true);
    const controller = start();
    controller.setPathname('/events');
    controller.setPathname('/library');
    load();
    expect(disabled()).toBe(true);
    expect(views()).toHaveLength(0);
    controller.setPathname('/events');
    expect(views()).toHaveLength(1);
  });
  it('revokes in the same tab, removes GA cookies and preserves Clarity cookies', () => {
    consent.set(true);
    const controller = start();
    controller.setPathname('/events');
    load();
    document.cookie = '_ga=old; path=/';
    document.cookie = '_ga_0123456789=old; path=/';
    document.cookie = '_clck=keep; path=/';
    expect(consent.set(false)).toBe(true);
    expect(
      commands()
        .filter((entry) => entry[0] === 'consent' && entry[1] === 'update')
        .at(-1)?.[2]
    ).toEqual({
      analytics_storage: 'denied',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    });
    expect(disabled()).toBe(true);
    expect(document.cookie).not.toContain('_ga=');
    expect(document.cookie).not.toContain('_ga_0123456789=');
    expect(document.cookie).toContain('_clck=keep');
    controller.setPathname('/groups');
    expect(views()).toHaveLength(1);
  });
  it('observes cross-tab grants, revokes and clear without trusting event payloads', () => {
    const controller = start();
    controller.setPathname('/events');
    localStorage.setItem(consent.key, 'granted');
    window.dispatchEvent(
      new StorageEvent('storage', { key: consent.key, newValue: 'granted' })
    );
    load();
    expect(views()).toHaveLength(1);
    localStorage.setItem(consent.key, 'denied');
    window.dispatchEvent(
      new StorageEvent('storage', { key: consent.key, newValue: 'granted' })
    );
    expect(disabled()).toBe(true);
    controller.setPathname('/groups');
    expect(views()).toHaveLength(1);
    localStorage.clear();
    window.dispatchEvent(new StorageEvent('storage', { key: null }));
    expect(disabled()).toBe(true);
  });
  it('cannot queue a pageview when consent is revoked before script load', () => {
    consent.set(true);
    start().setPathname('/events');
    consent.set(false);
    load();
    expect(disabled()).toBe(true);
    expect(views()).toHaveLength(0);
  });
  it('fails closed on storage reads and writes, including a failed revoke with an old grant', () => {
    consent.set(true);
    const controller = start();
    controller.setPathname('/events');
    load();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(consent.set(false)).toBe(false);
    expect(consent.get()).toBe(false);
    expect(disabled()).toBe(true);
    controller.setPathname('/groups');
    expect(views()).toHaveLength(1);
  });
  it('does not load when storage cannot be read', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    start().setPathname('/events');
    expect(loader()).toBeNull();
    expect(disabled()).toBe(true);
  });
  it('fails closed after a loader error and does not inject another script', () => {
    consent.set(true);
    const controller = start();
    controller.setPathname('/events');
    loader()?.dispatchEvent(new Event('error'));
    controller.setPathname('/groups');
    expect(disabled()).toBe(true);
    expect(views()).toHaveLength(0);
    expect(document.querySelectorAll('#monkeys-ga4')).toHaveLength(1);
  });
});
