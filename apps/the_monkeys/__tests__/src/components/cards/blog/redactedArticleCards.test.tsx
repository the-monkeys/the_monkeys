import { ProfileBlogCard } from '@/components/cards/blog/ProfileBlogCard';
import {
  TrendingBlogCardLarge,
  TrendingBlogCardSmall,
} from '@/components/cards/blog/TrendingBlogCard';
import { queryKeys } from '@/lib/queryKeys';
import type { MetaBlog } from '@/services/blog/blogTypes';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  usePathname: () => '/local_author',
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

// The anonymous API response deliberately omits tags for this restricted post.
const redacted = {
  blog_id: 'localredacted1',
  owner_account_id: 'localauthor1',
  title: 'Sensitive content',
  first_image: '',
  first_paragraph: '',
  published_time: '2026-09-28T15:43:26Z',
  is_nsfw: true,
  content_rating: {
    target: { kind: 'blog', id: 'localredacted1' },
    is_nsfw: true,
    reason: 'login_required',
    revision: 2,
  },
} as MetaBlog;

const cards = [
  [
    'profile',
    (blog: MetaBlog) => (
      <ProfileBlogCard
        blog={blog}
        isAuthenticated={false}
        modificationEnable={false}
      />
    ),
  ],
  ['large trending', (blog: MetaBlog) => <TrendingBlogCardLarge blog={blog} />],
  ['small trending', (blog: MetaBlog) => <TrendingBlogCardSmall blog={blog} />],
] as const;

afterEach(cleanup);

function renderCard(card: (blog: MetaBlog) => React.ReactNode, blog: MetaBlog) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  client.setQueryData(queryKeys.auth.session(), null);
  client.setQueryData(queryKeys.profile.byAccount(blog.owner_account_id), {
    user: {
      username: 'local_author',
      first_name: 'Local',
      last_name: 'Author',
    },
  });
  return render(
    <QueryClientProvider client={client}>{card(blog)}</QueryClientProvider>
  );
}

it.each(cards)(
  'renders the real login gate for a redacted %s card without tags',
  (_name, card) => {
    const { container } = renderCard(card, redacted);
    expect(
      screen
        .getByRole('link', { name: 'Log in to continue' })
        .getAttribute('href')
    ).toContain('/auth/login');
    expect(container.querySelector('article')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
  }
);

it.each(cards)(
  'keeps a restricted %s card private when tags are null',
  (_name, card) => {
    const { container } = renderCard(card, {
      ...redacted,
      tags: null,
    } as unknown as MetaBlog);
    expect(
      screen.getByRole('link', { name: 'Log in to continue' })
    ).toBeTruthy();
    expect(container.querySelector('article')).toBeNull();
  }
);

it.each(cards)('preserves an untagged public %s card', (_name, card) => {
  const { content_rating, is_nsfw, ...publicBlog } = redacted;
  renderCard(card, {
    ...publicBlog,
    title: 'A public legacy article',
    first_image: '/public-article.png',
  });
  expect(
    screen.getByRole('heading', { name: 'A public legacy article' })
  ).toBeTruthy();
  expect(screen.getByText('Untagged')).toBeTruthy();
  expect(screen.queryByRole('link', { name: 'Log in to continue' })).toBeNull();
});

it.each(cards)('preserves a public %s card topic link', (_name, card) => {
  const { content_rating, is_nsfw, ...publicBlog } = redacted;
  renderCard(card, {
    ...publicBlog,
    title: 'A tagged article',
    first_image: '/public-article.png',
    tags: ['Cybersecurity'],
  });
  expect(
    screen.getByRole('link', { name: 'Cybersecurity' }).getAttribute('href')
  ).toBe('/topics/cybersecurity');
});
