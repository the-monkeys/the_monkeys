import { SearchPosts as PageSearchPosts } from '@/app/search/components/SearchPosts';
import { SearchPosts as NavbarSearchPosts } from '@/components/search/SearchPosts';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  hits: [] as any[],
  next: undefined as string | undefined,
  fetching: false,
  error: false,
}));
vi.mock('@/hooks/search/useSearchV2', () => ({
  useSearchBlogsV2: ({ cursor }: { cursor?: string }) => ({
    hits: cursor ? [] : state.hits,
    nextCursor: cursor ? undefined : state.next,
    isFetching: state.fetching,
    isLoading: false,
    isError: !!cursor && state.error,
  }),
}));
afterEach(() => {
  cleanup();
  state.next = undefined;
  state.fetching = state.error = false;
});

it.each([false, true])('can return from a missing page (error %s)', (error) => {
  state.hits = [{ blog_id: 'article1', title: 'First article' }];
  state.next = 'cursor';
  state.error = error;
  const { rerender } = render(<PageSearchPosts query='article' />);
  fireEvent.click(screen.getByText('Next'));
  expect(screen.queryByText('First article')).toBeNull();
  fireEvent.click(screen.getByText('Prev'));
  expect(screen.getByText('First article')).toBeTruthy();
  state.fetching = true;
  rerender(<PageSearchPosts query='article' />);
  expect(screen.getByText('Next').closest('button')?.disabled).toBe(true);
});

describe.each([
  ['navbar', NavbarSearchPosts],
  ['search page', PageSearchPosts],
] as const)('%s multilingual article links', (_label, Component) => {
  it.each([
    undefined,
    'भारत-में-तकनीक',
    'भारत-में-तकनीक-post123',
    encodeURIComponent('भारत-में-तकनीक-post123'),
  ])('uses one encoded prefix and one ID for stored slug %s', (slug) => {
    state.hits = [
      {
        blog_id: 'post123',
        title: 'भारत में तकनीक',
        slug,
        highlight: {
          title: ['<mark>भारत</mark> में तकनीक<script>bad()</script>'],
        },
      },
    ];
    const { container } = render(<Component query='भारत' />);
    expect(screen.getByRole('link').getAttribute('href')).toBe(
      `/blog/${encodeURIComponent('भारत-में-तकनीक')}-post123`
    );
    expect(container.querySelector('mark')?.textContent).toBe('भारत');
    expect(container.querySelector('script')).toBeNull();
  });
});
