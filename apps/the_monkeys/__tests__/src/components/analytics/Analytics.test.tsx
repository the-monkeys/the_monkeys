// @vitest-environment-options {"url":"https://monkeys.com.co/"}
import { StrictMode } from 'react';

import { AnalyticsConsentControls } from '@/components/analytics/AnalyticsConsentControls';
import {
  PageAnalytics,
  recordCoverRegistration,
} from '@/components/analytics/PageAnalytics';
import { getAnalyticsConsentStore } from '@/lib/analytics';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const route = vi.hoisted(() => ({ pathname: '/blog/first-private-title' }));
vi.mock('next/navigation', () => ({ usePathname: () => route.pathname }));
const props = { measurementId: 'G-0123456789', propertyReviewed: true };

beforeEach(() => {
  vi.stubEnv('NODE_ENV', 'production');
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe('Cookie Policy analytics controls', () => {
  it.each([
    {},
    { measurementId: 'unsafe', propertyReviewed: true },
    { ...props, propertyReviewed: false },
  ])(
    'hides unavailable analytics without exposing configuration',
    (settings) => {
      const { container } = render(<AnalyticsConsentControls {...settings} />);
      expect(container.textContent).toBe('');
    }
  );
  it('starts off and supports explicit enable and disable with browser-local wording', () => {
    render(<AnalyticsConsentControls {...props} />);
    expect(screen.getByRole('status').textContent).toMatch(/off/i);
    fireEvent.click(screen.getByRole('button', { name: 'Enable analytics' }));
    expect(localStorage.getItem(getAnalyticsConsentStore().key)).toBe(
      'granted'
    );
    expect(screen.getByRole('status').textContent).toMatch(/on/i);
    fireEvent.click(screen.getByRole('button', { name: 'Disable analytics' }));
    expect(localStorage.getItem(getAnalyticsConsentStore().key)).toBe('denied');
    expect(screen.getByRole('status').textContent).toMatch(/off/i);
    expect(document.body.textContent).not.toMatch(
      /G-0123456789|NEXT_PUBLIC|BING_|no data collected/i
    );
  });
  it('updates the visible status on cross-tab consent changes', () => {
    render(<AnalyticsConsentControls {...props} />);
    act(() => {
      localStorage.setItem(getAnalyticsConsentStore().key, 'granted');
      window.dispatchEvent(
        new StorageEvent('storage', { key: getAnalyticsConsentStore().key })
      );
    });
    expect(screen.getByRole('status').textContent).toMatch(/on/i);
    act(() => {
      localStorage.clear();
      window.dispatchEvent(new StorageEvent('storage', { key: null }));
    });
    expect(screen.getByRole('status').textContent).toMatch(/off/i);
  });
  it('lets a page-view-only visitor opt in to cover activity or disable analytics', () => {
    localStorage.setItem('monkeys.analytics-consent.v1', 'granted');
    render(<AnalyticsConsentControls {...props} />);
    expect(screen.getByRole('status').textContent).toMatch(/page views only/i);
    const disable = screen.getByRole('button', { name: 'Disable analytics' });
    expect(disable.hasAttribute('disabled')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: /enable.*cover/i }));
    expect(screen.getByRole('status').textContent).not.toMatch(
      /page views only/i
    );
    expect(localStorage.getItem('monkeys.analytics-consent.v2')).toBe(
      'granted'
    );
    fireEvent.click(disable);
    expect(getAnalyticsConsentStore().get()).toBe(false);
    expect(localStorage.getItem('monkeys.analytics-consent.v1')).toBeNull();
  });
});

describe('layout page analytics integration', () => {
  it('counts distinct page views and a registration redirect once across StrictMode renders', () => {
    getAnalyticsConsentStore().set(true);
    const layout = () => (
      <StrictMode>
        <PageAnalytics {...props} />
      </StrictMode>
    );
    const view = render(layout());
    const navigate = (pathname: string) => {
      route.pathname = pathname;
      view.rerender(layout());
    };
    const script = document.querySelector('#monkeys-ga4');
    expect(script).not.toBeNull();
    act(() => {
      script?.dispatchEvent(new Event('load'));
    });
    const events = () =>
      (
        (window as unknown as { dataLayer: ArrayLike<unknown>[] }).dataLayer ??
        []
      )
        .map((entry) => Array.from(entry))
        .filter((entry) => entry[0] === 'event');
    expect(events()).toHaveLength(1);
    navigate('/blog/second-private-title');
    expect(events()).toHaveLength(2);
    navigate(route.pathname + '?email=private#phone');
    expect(events()).toHaveLength(2);
    navigate('/settings');
    expect(
      (window as unknown as Record<string, unknown>)['ga-disable-G-0123456789']
    ).toBe(true);
    navigate('/auth/register');
    recordCoverRegistration();
    expect(events()).toHaveLength(2);
    navigate('/studio/magazine-cover');
    expect(
      events()
        .slice(2)
        .map((event) => event[1])
    ).toEqual(['page_view', 'cover_registration']);
    expect(JSON.stringify(events())).not.toMatch(
      /private|email|phone|settings/
    );
    expect(document.querySelectorAll('#monkeys-ga4')).toHaveLength(1);
  });
});
