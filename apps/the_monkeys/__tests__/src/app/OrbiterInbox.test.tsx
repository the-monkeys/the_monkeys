import { Inbox } from '@/app/orbiter/inbox/Inbox';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

const { get, put, session, refresh } = vi.hoisted(() => ({
  get: vi.fn(),
  put: vi.fn(),
  session: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));
vi.mock('@/services/api/axiosInstanceV2', () => ({ default: { get, put } }));
vi.mock('@/hooks/auth/useAuth', () => ({ default: session }));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

function showInbox(viewer: string) {
  session.mockReturnValue({ isSuccess: true, data: { account_id: viewer } });
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <Inbox editor='editor' />
    </QueryClientProvider>
  );
}

it('avoids fetching private sources for the wrong account', () => {
  showInbox('reader');
  expect(screen.getByRole('alert')).toBeDefined();
  expect(get).not.toHaveBeenCalled();
});

it('submits a revision-bound selection and rejects stale edits without a success message', async () => {
  const source = {
    title: 'Private candidate',
    id: 'opaque',
    source_url: 'https://example.com/a',
    revision: 7,
  };
  get.mockResolvedValue({
    data: {
      items: [
        source,
        { ...source, id: 'other', title: 'Another source', summary_only: true },
      ],
      has_more: false,
    },
  });
  put.mockRejectedValueOnce(new Error('stale'));
  showInbox('editor');
  const field = await screen.findByLabelText('Published article ID');
  fireEvent.change(field, { target: { value: '  mine ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Link article' }));
  expect(await screen.findByText(/could not update/i)).toBeDefined();
  expect(put).toHaveBeenCalledWith('/orbiter/inbox/opaque', {
    revision: 7,
    blog_id: 'mine',
  });
  expect(screen.queryByText('Article linked.')).toBeNull();
  expect(refresh).not.toHaveBeenCalled();
});

it('clears cached public results after removing a link', async () => {
  get.mockResolvedValue({
    data: {
      items: [
        {
          title: 'A source',
          id: 'article',
          revision: 1,
          blog_id: 'mine',
          source_url: 'https://example.com/a',
        },
      ],
      has_more: false,
    },
  });
  put.mockResolvedValue({});
  showInbox('editor');
  fireEvent.click(await screen.findByRole('button', { name: 'Remove link' }));
  expect(await screen.findByText('Link removed.')).toBeDefined();
  expect(put).toHaveBeenCalledWith('/orbiter/inbox/article', {
    revision: 1,
    blog_id: '',
  });
  expect(refresh).toHaveBeenCalledTimes(1);
});
