import SearchPage from '@/app/search/page';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

const params = new URLSearchParams();
const push = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push }),
  useSearchParams: () => params,
}));
vi.mock('@/components/icon', () => ({ default: () => null }));

afterEach(() => {
  cleanup();
  params.delete('type');
  params.delete('query');
  push.mockClear();
});

it('shows six public categories before a query and routes @handles to people', () => {
  render(<SearchPage />);
  expect(screen.getAllByRole('link').map((a) => a.textContent)).toEqual([
    'posts',
    'users',
    'discussions',
    'replies',
    'events',
    'groups',
  ]);
  expect(screen.getByText('posts').getAttribute('aria-current')).toBe('page');
  fireEvent.change(screen.getByRole('searchbox'), {
    target: { value: ' @reader ' },
  });
  fireEvent.submit(screen.getByRole('search'));
  expect(push).toHaveBeenCalledWith('/search?query=%40reader&type=users');
});

it('keeps a shareable reply search and skips invalid one-character requests', () => {
  params.set('type', 'replies');
  params.set('query', 'a');
  render(<SearchPage />);
  expect(screen.getByRole('status').textContent).toMatch(/two characters/);
  expect(screen.getByText('groups').getAttribute('href')).toBe(
    '/search?query=a&type=groups'
  );
  fireEvent.change(screen.getByRole('searchbox'), {
    target: { value: 'Q&A' },
  });
  fireEvent.submit(screen.getByRole('search'));
  expect(push).toHaveBeenCalledWith('/search?query=Q%26A&type=replies');
});

it.each(['posts', 'users'])('honours the 128-byte limit on %s', (category) => {
  params.set('type', category);
  params.set('query', '\u00e9'.repeat(65));
  render(<SearchPage />);
  expect(screen.getByRole('status').textContent).toMatch(/shorter search/);
});
