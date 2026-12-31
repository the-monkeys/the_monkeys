import type { ReactNode } from 'react';

import { ProfileActivity } from '@/app/[username]/components/ProfileActivity';
import { listParticipation } from '@/services/discussions/discussionsApi';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

vi.mock('@/hooks/auth/useAuth', () => ({
  default: () => ({ data: null, status: 'success', isError: true }),
}));
vi.mock('@/app/[username]/components/Blogs', () => ({
  Blogs: () => <p>Post list</p>,
}));
vi.mock('@/app/[username]/components/ProfileEvents', () => ({
  ProfileEvents: () => <p>Event list</p>,
}));
vi.mock('@/app/[username]/components/ProfileGroups', () => ({
  ProfileGroups: () => <p>Group list</p>,
}));
vi.mock('@/services/discussions/discussionsApi', () => ({
  listParticipation: vi.fn(),
}));
vi.mock('@/components/discussions/DiscussionAvatar', () => ({
  DiscussionAvatar: () => null,
}));
vi.mock('@/components/discussions/DiscussionCard', () => ({
  DiscussionCard: ({
    post,
    footer,
  }: {
    post: { body: string };
    footer: ReactNode;
  }) => (
    <div>
      {post.body}
      {footer}
    </div>
  ),
}));
vi.mock('@/components/discussions/DiscussionFeedActions', () => ({
  DiscussionFeedActions: ({
    onLikeChange,
  }: {
    onLikeChange: (liked: boolean, count: number) => void;
  }) => <button onClick={() => onLikeChange(true, 1)}>Like</button>,
}));
vi.mock('@/components/discussions/DiscussionBody', () => ({
  DiscussionBody: ({ body }: { body: string }) => <p>{body}</p>,
}));
vi.mock('@/components/moderation/ContentGate', () => ({
  ContentGate: ({ children }: { children: ReactNode }) => children,
}));

afterEach(cleanup);
it('waits for an anonymous response before showing an empty feed', async () => {
  let finish!: () => void;
  vi.mocked(listParticipation).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = () => resolve({ discussions: [] });
      })
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ProfileActivity username='sam' />
    </QueryClientProvider>
  );
  fireEvent.click(screen.getByRole('tab', { name: 'Replies' }));
  // The first tab selection also loads the shared discussion chunk.
  expect(
    await screen.findByText('Loading replies…', {}, { timeout: 4000 })
  ).toBeTruthy();
  expect(screen.queryByText('No public replies yet.')).toBeNull();
  finish();
  expect(await screen.findByText('No public replies yet.')).toBeTruthy();
});

it('opens Posts first, fetches each participation tab on demand and refreshes after a change', async () => {
  const api = vi.mocked(listParticipation);
  api.mockClear();
  const thread = {
    public_id: 'walk',
    status: 'visible',
    body: 'Which trail?',
    author_username: 'alex',
    created_at: { seconds: 1, nanos: 0 },
  };
  const reply = {
    ...thread,
    public_id: 'answer',
    author_username: 'sam',
    body: 'The river path.',
  };
  api.mockImplementation(async (_, tab) => ({
    discussions:
      tab === 'replies'
        ? [{ ...thread, replies: [reply] }]
        : [{ ...thread, author_username: 'sam', body: 'My poll' }],
  }));
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <ProfileActivity username='sam' />
    </QueryClientProvider>
  );
  const select = (name: string) =>
    fireEvent.click(screen.getByRole('tab', { name }));
  expect(screen.getByText('Post list')).toBeTruthy();
  expect(screen.queryByText('Event list')).toBeNull();
  expect(screen.queryByText('Group list')).toBeNull();
  expect(api).not.toHaveBeenCalled();
  select('Discussions');
  expect(await screen.findByText('My poll')).toBeTruthy();
  select('Replies');
  expect(await screen.findByText('The river path.')).toBeTruthy();
  expect(screen.getByText('Which trail?')).toBeTruthy();
  expect(screen.getByText(/View thread/).getAttribute('href')).toBe(
    '/discussions/walk?reply_id=answer#reply-answer'
  );
  select('Events');
  expect(screen.getByText('Event list')).toBeTruthy();
  select('Groups');
  expect(screen.getByText('Group list')).toBeTruthy();
  select('Discussions');
  expect(await screen.findByText('My poll')).toBeTruthy();
  expect(api.mock.calls.map((call) => call.slice(0, 3))).toEqual([
    [{ username: 'sam' }, 'discussions', ''],
    [{ username: 'sam' }, 'replies', ''],
  ]);
  const key = [
    'discussions',
    'participation',
    null,
    'discussions',
    'search',
    'trail',
  ];
  const second = [
    'discussions',
    'participation',
    'another',
    'discussions',
    'search',
    'trail',
  ];
  const cached = { pages: [{ discussions: [thread] }], pageParams: [''] };
  client.setQueryData(key, cached);
  client.setQueryData(second, cached);
  fireEvent.click(screen.getByText('Like'));
  expect(client.getQueryData(key)).toMatchObject({
    pages: [{ discussions: [{ liked: true, like_count: 1 }] }],
  });
  expect(client.getQueryData(second)).toEqual(cached);
  select('Posts');
  select('Discussions');
  expect(await screen.findByText('My poll')).toBeTruthy();
  expect(api).toHaveBeenCalledTimes(3);
});
