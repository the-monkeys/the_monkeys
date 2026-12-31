import { SearchPosts } from '@/app/search/components/SearchPosts';
import { useSearchPeopleV2 } from '@/hooks/search/useSearchV2';
import { fetcherV2 } from '@/services/fetcher';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

vi.mock('@/services/fetcher', () => ({ fetcherV2: vi.fn() }));

function renderSearch() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: 2, retryDelay: 1 } },
  });
  return render(
    <QueryClientProvider client={client}>
      <SearchPosts query='community' />
    </QueryClientProvider>
  );
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.resetAllMocks();
});

it('waits once on a submitted query and cancels when leaving Posts', async () => {
  vi.useFakeTimers();
  vi.mocked(fetcherV2).mockImplementation(() => new Promise(() => {}));
  const page = renderSearch();
  await act(() => vi.advanceTimersByTimeAsync(6000));
  expect(screen.getByRole('status').textContent).toMatch(/taking longer/i);
  expect(fetcherV2).toHaveBeenCalledTimes(1);
  const [url, signal, timeout] = vi.mocked(fetcherV2).mock.calls[0];
  expect(url).toContain('wait=extended');
  expect(timeout).toBe(36000);
  expect(signal?.aborted).toBe(false);
  page.unmount();
  expect(signal?.aborted).toBe(true);
});

it('keeps a failed search distinct from zero hits and allows an explicit retry', async () => {
  vi.mocked(fetcherV2)
    .mockRejectedValueOnce({ response: { status: 504 } })
    .mockResolvedValueOnce({ hits: [] });
  renderSearch();
  const retry = await screen.findByRole('button', { name: /try again/i });
  expect(fetcherV2).toHaveBeenCalledTimes(1);
  expect(screen.queryByText(/no posts/i)).toBeNull();
  fireEvent.click(retry);
  expect(await screen.findByText(/no posts found/i)).toBeTruthy();
  expect(fetcherV2).toHaveBeenCalledTimes(2);
});

it('aborts the people lookup on leaving the search', async () => {
  function People() {
    useSearchPeopleV2({ query: 'Leena' });
    return null;
  }
  vi.mocked(fetcherV2).mockImplementation(() => new Promise(() => {}));
  const page = render(
    <QueryClientProvider client={new QueryClient()}>
      <People />
    </QueryClientProvider>
  );
  const [url, signal] = vi.mocked(fetcherV2).mock.calls[0];
  expect(url).toContain('user/search?search_term=Leena');
  page.unmount();
  expect(signal?.aborted).toBe(true);
});
