import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

it.each(['https://retired.example.invalid', 'http://127.0.0.1:3099'])(
  'keeps public URLs canonical despite the configured live URL %s',
  async (origin) => {
    vi.stubEnv('NEXT_PUBLIC_LIVE_URL', origin);
    vi.resetModules();
    const { LIVE_URL } = await import('@/constants/api');
    const { SITE_URL, absoluteUrl, pageMetadata, monkeysWebsite } =
      await import('./seo');
    const { publicSitemapResponse } = await import('./sitemapXml');

    expect(LIVE_URL).toBe('https://monkeys.com.co');
    expect(SITE_URL).toBe('https://monkeys.com.co');
    expect(absoluteUrl('/topics/cybersecurity')).toBe(
      'https://monkeys.com.co/topics/cybersecurity'
    );
    expect(
      pageMetadata({
        title: 'Cybersecurity',
        description: 'Public posts',
        path: '/topics/cybersecurity',
      }).alternates?.canonical
    ).toBe('https://monkeys.com.co/topics/cybersecurity');
    expect(monkeysWebsite().url).toBe('https://monkeys.com.co');

    const response = await publicSitemapResponse(
      new Request('https://preview.example.invalid/sitemap.xml?static=1'),
      'posts'
    );
    const xml = new DOMParser().parseFromString(
      await response.text(),
      'application/xml'
    );
    const urls = Array.from(
      xml.querySelectorAll('loc'),
      (node) => node.textContent!
    );
    expect(urls.length).toBeGreaterThan(0);
    expect(
      urls.every((url) => new URL(url).origin === 'https://monkeys.com.co')
    ).toBe(true);
  }
);
