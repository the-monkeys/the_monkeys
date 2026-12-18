import { metadata as cards } from '@/app/cards/layout';
import CardsPage from '@/app/cards/page';
import MagazinePage, {
  metadata as magazine,
} from '@/app/studio/magazine-cover/page';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({
  isLoading: true,
  data: undefined as { username: string } | undefined,
}));
vi.mock('@/hooks/auth/useAuth', () => ({ default: () => auth }));
vi.mock('@/hooks/blog/useGetPublishedBlogByUsername', () => ({
  default: vi.fn(),
}));
vi.mock('@/hooks/blog/useGetPublishedBlogDetailByBlogId', () => ({
  default: vi.fn(),
}));
vi.mock('next/navigation', () => ({ usePathname: () => '/cards' }));

describe('public Studio pages', () => {
  it('shows sample designs in the first HTML without exposing the account gallery', () => {
    const root = document.createElement('div');
    root.innerHTML = renderToStaticMarkup(<CardsPage />);
    expect(root.querySelector('h1:not(.hidden)')?.textContent).toMatch(
      /business card/i
    );
    expect(root.querySelectorAll('figure')).toHaveLength(10);
    expect(
      root.querySelector('a[href*="login"]')?.getAttribute('href')
    ).toContain('callbackURL=%2Fcards');
    expect(root.textContent).toContain('Blueprint');
    expect(root.textContent).toContain('Atelier');
    expect(root.textContent).not.toContain('Create New');
    expect(root.querySelector('input,textarea')).toBeNull();
  });
  it('keeps the account gallery signed-in only', () => {
    const root = document.createElement('div');
    auth.isLoading = false;
    try {
      auth.data = { username: 'local-test' };
      root.innerHTML = renderToStaticMarkup(<CardsPage />);
      expect(root.querySelector('a[href="/cards/new"]')).toBeTruthy();
      expect(root.querySelector('figure')).toBeNull();
      auth.data = undefined;
      root.innerHTML = renderToStaticMarkup(<CardsPage />);
      expect(root.querySelector('a[href="/cards/new"]')).toBeNull();
      expect(root.querySelectorAll('figure')).toHaveLength(10);
    } finally {
      auth.data = undefined;
      auth.isLoading = true;
    }
  });

  it.each([
    ['/cards', CardsPage, cards, 'WhatsApp'],
    ['/studio/magazine-cover', MagazinePage, magazine, 'graduation'],
  ] as const)(
    'matches the public answers and structured data on %s',
    (path, Page, metadata, term) => {
      const root = document.createElement('div');
      root.innerHTML = renderToStaticMarkup(<Page />);
      const schema = root.querySelector('script[type="application/ld+json"]')!;
      const graph = JSON.parse(schema.textContent!)['@graph'];
      schema.remove();
      const url = 'https://monkeys.com.co' + path;
      expect(metadata.alternates?.canonical).toBe(url);
      const app = graph.find(
        (item: { '@type': string }) => item['@type'] === 'WebApplication'
      );
      expect(app.url).toBe(url);
      expect(app.description).toBe(metadata.description);
      expect(root.textContent).toContain(term);
      const questions = graph.find(
        (item: { '@type': string }) => item['@type'] === 'FAQPage'
      ).mainEntity;
      expect(questions.length).toBeGreaterThan(1);
      for (const question of questions) {
        expect(root.textContent).toContain(question.name);
        expect(root.textContent).toContain(question.acceptedAnswer.text);
      }
      expect(
        graph
          .find(
            (item: { '@type': string }) => item['@type'] === 'BreadcrumbList'
          )
          .itemListElement.at(-1).item
      ).toBe(url);
    }
  );
});
