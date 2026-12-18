import MagazinePage, { metadata } from '@/app/studio/magazine-cover/page';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const source = vi.hoisted(() => ({
  user: undefined as undefined | { username: string; account_id: string },
  detail: vi.fn(),
  list: vi.fn(),
}));
vi.mock('html-to-image', () => ({
  toCanvas: async () => ({
    toBlob: (done: BlobCallback, type: string) =>
      done(new Blob(['cover'], { type })),
  }),
}));
vi.mock('@/hooks/auth/useAuth', () => ({
  default: () => ({ data: source.user }),
}));
vi.mock('@/hooks/blog/useGetPublishedBlogByUsername', () => ({
  default: source.list,
}));
vi.mock('@/hooks/blog/useGetPublishedBlogDetailByBlogId', () => ({
  default: source.detail,
}));
beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    }
  );
});

it('shares the chosen image format without sending private fields and handles cancellation', async () => {
  const share = vi
    .fn()
    .mockRejectedValueOnce(new DOMException('Cancelled', 'AbortError'))
    .mockResolvedValue(undefined);
  vi.stubGlobal('navigator', { canShare: () => true, share });
  render(<MagazinePage />);
  fireEvent.click(screen.getByRole('button', { name: 'Choose Cover Story' }));
  fireEvent.change(screen.getByLabelText('File type'), {
    target: { value: 'jpeg' },
  });
  fireEvent.change(screen.getByLabelText('Main headline'), {
    target: { value: 'Private caption' },
  });
  const button = screen.getByRole('button', { name: 'Share' });
  fireEvent.click(button);
  await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
  expect(share.mock.calls[0][0]).toEqual({
    files: [
      expect.objectContaining({
        name: 'magazine-cover.jpg',
        type: 'image/jpeg',
      }),
    ],
  });
  expect(screen.queryByText('Cover shared.')).toBeNull();
  fireEvent.click(button);
  expect(await screen.findByText('Cover shared.')).toBeTruthy();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  source.user = undefined;
  vi.clearAllMocks();
});

it('offers guest designs from Studio and keeps personal text when switching designs', () => {
  render(<MagazinePage />);
  expect(metadata.alternates?.canonical).toBe(
    'https://monkeys.com.co/studio/magazine-cover'
  );
  expect(
    screen.getByRole('tab', { name: 'Magazine cover' }).getAttribute('href')
  ).toBe('/studio/magazine-cover');
  fireEvent.click(screen.getByRole('button', { name: 'Create yours' }));
  fireEvent.change(screen.getByLabelText('Name'), {
    target: { value: 'Anita' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Spotlight' }));
  expect(screen.getByText('Anita')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Cover Story' })).toBeTruthy();
  expect(screen.getByLabelText('Upload photo')).toBeTruthy();
  expect(source.list).not.toHaveBeenCalled();
});

it('only offers fresh, public article photos from the signed-in author after opting in', () => {
  source.user = { username: 'a', account_id: 'one' };
  const post = { blog_id: 'story', title: 'Story', owner_account_id: 'one' };
  const blog = {
    ...post,
    blog: {
      blocks: [{ type: 'image', data: { file: { url: '/example.jpg' } } }],
    },
  };
  source.list.mockReturnValue({
    blogs: {
      blogs: [
        post,
        {
          ...post,
          blog_id: 'hidden',
          title: 'Hidden',
          content_unavailable: true,
        },
      ],
    },
  });
  source.detail.mockReturnValue({ blog, isFresh: false });
  const { rerender } = render(<MagazinePage />);
  fireEvent.click(screen.getByRole('button', { name: 'Create yours' }));
  expect(source.list).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Use article image' }));
  expect(screen.queryByText('Hidden')).toBeNull();
  fireEvent.change(screen.getByLabelText('Your articles'), {
    target: { value: 'story' },
  });
  expect(screen.queryByText('Photo 1')).toBeNull();
  for (const invalid of [
    { is_nsfw: true },
    { is_draft: true },
    { owner_account_id: 'two' },
  ]) {
    source.detail.mockReturnValue({
      blog: { ...blog, ...invalid },
      isFresh: true,
    });
    rerender(<MagazinePage />);
    expect(screen.queryByText('Photo 1')).toBeNull();
  }
  source.detail.mockReturnValue({ blog, isFresh: true });
  rerender(<MagazinePage />);
  expect(screen.getByText('Photo 1')).toBeTruthy();
});
