// @vitest-environment-options {"url":"https://monkeys.com.co/"}
import { StrictMode } from 'react';

import { AnalyticsConsentControls } from '@/components/analytics/AnalyticsConsentControls';
import { PageAnalytics } from '@/components/analytics/PageAnalytics';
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
});

describe('layout page analytics integration', () => {
  it('deduplicates StrictMode mount, remount and query changes but counts distinct coarse-equivalent routes', () => {
    getAnalyticsConsentStore().set(true);
    const view = render(
      <StrictMode>
        <PageAnalytics {...props} />
      </StrictMode>
    );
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
    route.pathname = '/blog/second-private-title';
    view.rerender(
      <StrictMode>
        <PageAnalytics {...props} />
      </StrictMode>
    );
    expect(events()).toHaveLength(2);
    route.pathname += '?email=private#phone';
    view.rerender(
      <StrictMode>
        <PageAnalytics {...props} />
      </StrictMode>
    );
    expect(events()).toHaveLength(2);
    route.pathname = '/settings';
    view.rerender(
      <StrictMode>
        <PageAnalytics {...props} />
      </StrictMode>
    );
    expect(
      (window as unknown as Record<string, unknown>)['ga-disable-G-0123456789']
    ).toBe(true);
    expect(JSON.stringify(events())).not.toMatch(
      /private|email|phone|settings/
    );
    expect(document.querySelectorAll('#monkeys-ga4')).toHaveLength(1);
  });
});
