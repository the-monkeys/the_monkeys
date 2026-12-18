import MagazinePage, { metadata } from '@/app/studio/magazine-cover/page';
import { StudioFitText } from '@/components/StudioFitText';
import { Cover, formats, sample } from '@/features/snapshot/magazine/Cover';
import { MAGAZINE_TEMPLATES } from '@/features/snapshot/registry';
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
  refetch: vi.fn(),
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
  default: () => ({ data: source.user, refetch: source.refetch }),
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

it.each(Object.entries(formats))(
  'frames uploaded portraits like the preview in %s and preserves wide photos',
  (_, [width, height]) => {
    const design = MAGAZINE_TEMPLATES[0];
    const props = {
      design,
      width,
      height,
      data: { ...sample(design), zoom: 180 },
    };
    const { container, rerender } = render(
      <Cover {...props} photo='/magazine/founder.webp' />
    );
    const image = () => container.querySelector('img')!;
    const frame = () => image().parentElement!.style;
    const preview = frame().width;
    rerender(<Cover {...props} photo='data:image/jpeg;base64,AAAA' />);
    const load = (w: number, h: number) => {
      Object.defineProperties(image(), {
        naturalWidth: { value: w, configurable: true },
        naturalHeight: { value: h, configurable: true },
      });
      fireEvent.load(image());
    };
    load(800, 1000);
    expect(frame().width).toBe(preview);
    expect(frame().width).toBe(width > height ? '42%' : width + 'px');
    expect(frame().overflow).toBe('hidden');
    load(1600, 900);
    expect(frame().width).toBe(width + 'px');
  }
);

it('moves wide layouts without changing portrait alignment or copy', () => {
  render(<MagazinePage />);
  fireEvent.click(screen.getByRole('button', { name: 'Choose The Founder' }));
  const format = screen.getByLabelText('Format');
  const change = (value: string) =>
    fireEvent.change(format, { target: { value } });
  const block = () => screen.getByText('Eli West').parentElement!.style;
  for (const preset of ['X', 'LinkedIn']) {
    change(preset);
    for (const [side, left] of [
      ['Center', '23.5%'],
      ['Right', '43%'],
      ['Left', '4%'],
    ]) {
      fireEvent.click(screen.getByRole('button', { name: side }));
      expect(block().left).toBe(left);
      expect(screen.getByText('MONKEYS').parentElement!.style.width).toBe(
        side === 'Center' ? '92%' : '52%'
      );
      expect(
        screen.getByLabelText<HTMLSelectElement>('Text alignment').value
      ).toBe(side.toLowerCase());
    }
  }
  fireEvent.click(screen.getByRole('button', { name: 'Right' }));
  change('Instagram feed');
  expect(screen.queryByLabelText('Text placement')).toBeNull();
  expect(block().left).toBe('5%');
  change('X');
  expect(block().left).toBe('43%');
});

it('loads the cover photo even when the browser defers image decoding', async () => {
  const revoke = vi.fn();
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = () => 'blob:portrait';
      static revokeObjectURL = revoke;
    }
  );
  vi.stubGlobal(
    'Image',
    class {
      naturalWidth = 1080;
      naturalHeight = 1350;
      onload?: () => void;
      set src(_: string) {
        queueMicrotask(() => this.onload?.());
      }
      decode = () => new Promise(() => {});
    }
  );
  const canvas = HTMLCanvasElement.prototype;
  const context = vi.spyOn(canvas, 'getContext').mockReturnValue({
    drawImage: vi.fn(),
    getImageData: () => ({ data: new Uint8ClampedArray(4) }),
  } as unknown as CanvasRenderingContext2D);
  const output = vi
    .spyOn(canvas, 'toDataURL')
    .mockReturnValue('data:image/webp;base64,AAAA');
  try {
    render(<MagazinePage />);
    fireEvent.click(screen.getByRole('button', { name: 'Choose The Founder' }));
    fireEvent.change(screen.getByLabelText('Upload photo'), {
      target: {
        files: [new File(['photo'], 'test.webp', { type: 'image/webp' })],
      },
    });
    await waitFor(() => expect(revoke).toHaveBeenCalledWith('blob:portrait'));
    expect(document.querySelector('img[src^="data:image/webp"]')).toBeTruthy();
  } finally {
    context.mockRestore();
    output.mockRestore();
  }
});

it.each([
  'The Creator',
  'Lifestyle',
  'The Professional',
  'The Graduate',
  'The Couple',
])('opens %s and preserves personal text when changing designs', (label) => {
  render(<MagazinePage />);
  fireEvent.click(screen.getByRole('button', { name: 'Choose ' + label }));
  expect(
    screen.getByRole('button', { name: label }).getAttribute('aria-pressed')
  ).toBe('true');
  fireEvent.change(screen.getByLabelText('Main headline'), {
    target: { value: 'A personal story' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'The Founder' }));
  expect(screen.getByDisplayValue('A personal story')).toBeTruthy();
});

it('skips repeated layout reads for changes to ink alone', () => {
  const label = (text: string, color: string) => (
    <StudioFitText text={text} max={24} height={28} style={{ color }} />
  );
  const { rerender } = render(label('Title', 'red'));
  const width = vi.fn(() => 180);
  Object.defineProperty(screen.getByText('Title'), 'clientWidth', {
    get: width,
  });
  rerender(label('Title', 'blue'));
  expect(width).not.toHaveBeenCalled();
  rerender(label('Edited', 'blue'));
  expect(width).toHaveBeenCalled();
});

it('moves the issue labels separately and resets both without losing custom text', () => {
  render(<MagazinePage />);
  fireEvent.click(screen.getByRole('button', { name: 'Choose The Founder' }));
  fireEvent.click(screen.getByText('Magazine details'));
  fireEvent.change(screen.getByLabelText('Issue date'), {
    target: { value: 'Winter 2026' },
  });
  const date = screen.getByText('Winter 2026').parentElement!;
  expect(date.style.textShadow).toContain('rgba');
  const initial = date.style.transform;
  fireEvent.change(screen.getByLabelText('Edition up/down'), {
    target: { value: '20' },
  });
  expect(date.style.transform).toBe(initial);
  fireEvent.change(screen.getByLabelText('Date left/right'), {
    target: { value: '50' },
  });
  expect(date.style.transform).not.toBe(initial);
  fireEvent.click(screen.getByText('Reset positions'));
  expect(date.style.transform).toBe(initial);
  expect(screen.getByDisplayValue('Winter 2026')).toBeTruthy();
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

it('can select older article photos across filtered-out pages', () => {
  source.user = { username: 'a', account_id: 'one' };
  source.list.mockImplementation(({ offset }) => ({
    blogs: {
      total_blogs: 31,
      blogs: offset
        ? [{ blog_id: 'old', title: 'Older', owner_account_id: 'one' }]
        : Array(30).fill({ owner_account_id: 'other' }),
    },
  }));
  source.detail.mockReturnValue({ isFresh: false });
  render(<MagazinePage />);
  fireEvent.click(screen.getByText('Create yours'));
  fireEvent.click(screen.getByText('Use article image'));
  fireEvent.click(screen.getByText('Next articles'));
  expect(screen.getByText('Older')).toBeTruthy();
  expect(screen.queryByText('Next articles')).toBeNull();
  fireEvent.click(screen.getByText('Previous articles'));
  expect(screen.queryByText('Older')).toBeNull();
});

it('only lets the current signed-in creator hide the cover credit', () => {
  const credit = 'Made with Monkeys Studio · monkeys.com.co';
  const toggle = () => screen.queryByLabelText('Show Monkeys Studio credit');
  const { rerender } = render(<MagazinePage />);
  fireEvent.click(screen.getByRole('button', { name: 'Create yours' }));
  expect(screen.getByText(credit)).toBeTruthy();
  expect(toggle()).toBeNull();

  source.user = { username: 'a', account_id: 'one' };
  rerender(<MagazinePage />);
  fireEvent.click(screen.getByLabelText('Show Monkeys Studio credit'));
  fireEvent.click(screen.getByRole('button', { name: 'Spotlight' }));
  expect(screen.queryByText(credit)).toBeNull();
  source.user = { username: 'b', account_id: 'two' };
  rerender(<MagazinePage />);
  expect(screen.getByText(credit)).toBeTruthy();
  fireEvent.click(screen.getByLabelText('Show Monkeys Studio credit'));
  source.user = undefined;
  rerender(<MagazinePage />);
  expect(screen.getByText(credit)).toBeTruthy();
  expect(toggle()).toBeNull();
});

it('stops a credit-free export if the session expires while editing', async () => {
  source.user = { username: 'a', account_id: 'one' };
  source.refetch.mockResolvedValueOnce({ data: null, isSuccess: true });
  const share = vi.fn();
  vi.stubGlobal('navigator', { canShare: () => true, share });
  render(<MagazinePage />);
  fireEvent.click(screen.getByRole('button', { name: 'Create yours' }));
  fireEvent.click(screen.getByLabelText('Show Monkeys Studio credit'));
  fireEvent.click(screen.getByRole('button', { name: 'Share' }));
  expect(await screen.findByText(/Sign in again to hide/)).toBeTruthy();
  expect(
    screen.getByText('Made with Monkeys Studio · monkeys.com.co')
  ).toBeTruthy();
  expect(share).not.toHaveBeenCalled();
});
