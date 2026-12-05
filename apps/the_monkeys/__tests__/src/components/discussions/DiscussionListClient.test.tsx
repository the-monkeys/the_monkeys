import { DiscussionListClient } from '@/components/discussions/DiscussionListClient';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

afterEach(cleanup);

vi.mock('@/components/discussions/DiscussionCard', () => ({
  DiscussionCard: ({ post }: { post: { body: string } }) => <p>{post.body}</p>,
}));
vi.mock('@/components/discussions/DiscussionFeedActions', () => ({
  DiscussionFeedActions: () => null,
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  usePathname: () => '/discussions',
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/hooks/auth/useAuth', () => ({ default: () => ({ data: null }) }));

it('asks a logged-out reader to log in', () => {
  render(<DiscussionListClient initial={[]} />);
  expect(screen.getByRole('link', { name: 'Log in' })).toBeTruthy();
  expect(screen.getByText('No discussions yet.')).toBeTruthy();
});

it('offers a real older-page link that works without JavaScript', () => {
  const initial = Array.from({ length: 20 }, (_, i) => ({
    public_id: `thread${i}`,
    body: `Question ${i}`,
    status: 'visible',
  }));
  render(<DiscussionListClient initial={initial} />);
  expect(
    screen.getByRole('link', { name: 'Older discussions' }).getAttribute('href')
  ).toBe('/discussions?before_id=thread19');
});
