import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { DiscussionComposer } from './DiscussionComposer';
import { DiscussionPoll } from './DiscussionPoll';

const api = vi.hoisted(() => ({
  createDiscussion: vi.fn(),
  voteDiscussion: vi.fn(),
  user: { username: 'qa' } as { username: string } | undefined,
}));
vi.mock('@/hooks/auth/useAuth', () => ({
  default: () => ({ data: api.user }),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  usePathname: () => '/discussions',
}));
vi.mock('@/services/discussions/discussionsApi', () => ({
  ...api,
  discussionError: () => 'Try again',
}));
vi.mock('./MentionTextArea', () => ({
  MentionTextArea: ({
    onValueChange,
  }: {
    onValueChange: (s: string) => void;
  }) => <textarea onChange={(e) => onValueChange(e.target.value)} />,
}));
const options = [
  { position: 1, label: 'Saturn' },
  { position: 2, label: 'Mars', votes: 1 },
];
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  api.user = { username: 'qa' };
});
it('rejects duplicate labels, posts a normalized poll and clears the choices', async () => {
  render(<DiscussionComposer scope={{ kind: 'site' }} locked={null} />);
  fireEvent.change(screen.getByRole('textbox'), {
    target: { value: 'Which planet?' },
  });
  const click = (title: string) =>
    fireEvent.click(screen.getByRole('button', { name: title }));
  click('Add poll');
  const option = (index: number, value: string) =>
    fireEvent.change(screen.getByLabelText('Option ' + index), {
      target: { value },
    });
  option(1, 'Mars');
  option(2, ' MARS ');
  click('Post discussion');
  expect(screen.getByRole('alert').textContent).toContain('different');
  expect(api.createDiscussion).not.toHaveBeenCalled();
  option(2, '  Saturn ');
  click('Post discussion');
  await screen.findByText('Add poll');
  expect(api.createDiscussion).toHaveBeenCalledWith(
    { kind: 'site' },
    'Which planet?',
    undefined,
    ['Mars', 'Saturn']
  );
});
it('shows totals to guests and non-members with no vote control', () => {
  api.user = undefined;
  const view = render(<DiscussionPoll id='abc' canVote options={options} />);
  expect(screen.getByText('1 vote')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /Vote for/ })).toBeNull();
  api.user = { username: 'member' };
  view.rerender(<DiscussionPoll id='abc' canVote={false} options={options} />);
  expect(screen.getByText('Join the group to vote.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /Vote for/ })).toBeNull();
});
it('submits on a single choice, permits retry and shows the server result', async () => {
  api.voteDiscussion
    .mockRejectedValueOnce(Error())
    .mockResolvedValueOnce([
      { ...options[0], votes: 1, selected: true },
      options[1],
    ]);
  render(<DiscussionPoll id='abc' canVote options={options} />);
  const saturn = screen.getByRole('button', { name: 'Vote for Saturn' });
  expect(screen.queryByRole('button', { name: 'Vote' })).toBeNull();
  fireEvent.click(saturn);
  expect(api.voteDiscussion).toHaveBeenCalledTimes(1);
  expect((saturn as HTMLButtonElement).matches(':disabled')).toBe(true);
  await screen.findByRole('alert');
  fireEvent.click(saturn);
  await screen.findByText('Your vote');
  expect(screen.getByText('2 votes')).toBeTruthy();
  expect(api.voteDiscussion).toHaveBeenCalledWith('abc', 1);
  expect(screen.queryByRole('button', { name: /Vote for/ })).toBeNull();
});
it('blocks a second choice while a vote is in flight', async () => {
  let finish!: (value: typeof options) => void;
  api.voteDiscussion.mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    })
  );
  render(<DiscussionPoll id='abc' canVote options={options} />);
  fireEvent.click(screen.getByText('Mars'));
  fireEvent.click(screen.getByText('Saturn'));
  expect(api.voteDiscussion).toHaveBeenCalledTimes(1);
  expect(api.voteDiscussion).toHaveBeenCalledWith('abc', 2);
  finish([
    { position: 1, label: 'Saturn' },
    { position: 2, label: 'Mars', votes: 2, selected: true },
  ] as typeof options);
  await screen.findByText('Your vote');
});
