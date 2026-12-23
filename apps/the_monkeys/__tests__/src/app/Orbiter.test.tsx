import { OrbiterFeed } from '@/app/orbiter/OrbiterFeed';
import { normalizePublicPosts } from '@/lib/publicPostMetadata';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

vi.mock('@/hooks/auth/useAuth', () => ({
  default: () => ({ data: undefined }),
}));
it('shows only public stories with canonical links and resets topic filters', () => {
  const posts = normalizePublicPosts({
    blogs: [
      {
        blog_id: 'abc',
        title: 'The chip story',
        canonical_slug: 'chip-history-abc',
        tags: ['Technology'],
        published_time: '2026-11-10T12:00:00Z',
      },
      { blog_id: 'xyz', title: 'Earthrise', tags: ['Science'] },
      { blog_id: 'hidden', title: 'Private draft', is_draft: true },
      { blog_id: 'group', title: 'Members only', audience: 'group_only' },
      { blog_id: 'unsafe', title: 'Gated', is_nsfw: true },
    ],
  });
  render(<OrbiterFeed posts={posts} />);
  expect(screen.queryByText(/Private draft|Members only|Gated/)).toBeNull();
  expect(
    screen.getByText('The chip story').closest('a')?.getAttribute('href')
  ).toBe('/blog/chip-history-abc');
  fireEvent.click(screen.getByRole('button', { name: 'Science' }));
  expect(screen.queryByText('The chip story')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Latest' }));
  expect(screen.getByText('The chip story')).toBeDefined();
});
