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
  const toggle = screen.getByRole('button', { name: 'Add poll' });
  expect(toggle.textContent).toContain('Poll');
  expect(toggle.getAttribute('aria-expanded')).toBe('false');
  click('Add poll');
  expect(toggle.getAttribute('aria-expanded')).toBe('true');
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
  await screen.findByRole('button', { name: 'Add poll' });
  expect(toggle.getAttribute('aria-expanded')).toBe('false');
  expect(api.createDiscussion).toHaveBeenCalledWith(
    { kind: 'site' },
    'Which planet?',
    undefined,
    ['Mars', 'Saturn'],
    false
  );
});
it('hides totals from guests and non-members with no vote control', () => {
  api.user = undefined;
  const view = render(<DiscussionPoll id='abc' canVote options={options} />);
  expect(screen.queryByText(/1 vote|%/)).toBeNull();
  expect(screen.queryByRole('button', { name: /Vote for/ })).toBeNull();
  api.user = { username: 'member' };
  view.rerender(<DiscussionPoll id='abc' canVote={false} options={options} />);
  expect(screen.getByText('Join the group to vote.')).toBeTruthy();
  expect(screen.queryByText(/1 vote|%/)).toBeNull();
  expect(screen.queryByRole('button', { name: /Vote for/ })).toBeNull();
});
it('submits on a single choice, permits retry and shows the server result', async () => {
  api.voteDiscussion
    .mockRejectedValueOnce(Error())
    .mockResolvedValueOnce({
      poll: [{ ...options[0], votes: 1, selected: true }, options[1]],
    });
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
  expect(screen.getAllByText('50%')).toHaveLength(2);
  expect(api.voteDiscussion).toHaveBeenCalledWith('abc', 1);
  expect(screen.queryByRole('button', { name: /Vote for/ })).toBeNull();
});
it('blocks a second choice while a vote is in flight', async () => {
  let finish!: (value: { poll: typeof options }) => void;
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
  finish({
    poll: [
      { position: 1, label: 'Saturn' },
      { position: 2, label: 'Mars', votes: 2, selected: true },
    ] as typeof options,
  });
  await screen.findByText('Your vote');
});
it('allows multiple choices only when enabled by the creator', async () => {
  render(<DiscussionComposer scope={{ kind: 'site' }} locked={null} />);
  fireEvent.change(screen.getByRole('textbox'), {
    target: { value: 'Which planets?' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Add poll' }));
  const control = screen.getByRole('switch', {
    name: 'Allow multiple choices',
  });
  expect((control as HTMLInputElement).checked).toBe(false);
  fireEvent.click(control);
  for (const opt of options)
    fireEvent.change(screen.getByLabelText('Option ' + opt.position), {
      target: { value: opt.label },
    });
  fireEvent.click(screen.getByRole('button', { name: 'Post discussion' }));
  await screen.findByRole('button', { name: 'Add poll' });
  expect(api.createDiscussion).toHaveBeenCalledWith(
    { kind: 'site' },
    'Which planets?',
    undefined,
    ['Saturn', 'Mars'],
    true
  );
});
it('hides results until a successful ballot and uses voters as the denominator', async () => {
  api.voteDiscussion.mockResolvedValueOnce({
    poll: options.map((o) => ({ ...o, votes: 1, selected: true })),
    poll_voters: 1,
  });
  const view = render(
    <DiscussionPoll id='abc' canVote multiple options={options} />
  );
  const submit = screen.getByRole('button', { name: 'Submit vote' });
  expect((submit as HTMLButtonElement).disabled).toBe(true);
  for (const label of ['Mars', 'Saturn', 'Mars', 'Mars'])
    fireEvent.click(screen.getByRole('button', { name: label }));
  expect(api.voteDiscussion).not.toHaveBeenCalled();
  expect(screen.queryByText(/%/)).toBeNull();
  fireEvent.click(submit);
  await screen.findByText(/1 voter/);
  expect(screen.getAllByText(/100%/)).toHaveLength(2);
  expect(api.voteDiscussion).toHaveBeenCalledWith('abc', [1, 2]);
  api.user = undefined;
  view.rerender(
    <DiscussionPoll
      id='abc'
      canVote
      multiple
      options={[{ ...options[0], selected: true }, options[1]]}
    />
  );
  expect(screen.queryByText(/%|Your vote/)).toBeNull();
});
