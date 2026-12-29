import { GET } from '@/app/discussions/[id]/image/route';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ load: vi.fn() }));
// Vitest serves public assets as paths. The Edge build inlines these bytes.
vi.mock('../../../../public/fonts/dm-sans-400.ttf?inline', () => ({
  default: 'data:font/ttf;base64,AA==',
}));
vi.mock('../../../../public/fonts/dm-sans-600.ttf?inline', () => ({
  default: 'data:font/ttf;base64,AA==',
}));
vi.mock('@/lib/discussionPageData', () => ({ loadDiscussion: mocks.load }));
vi.mock('@/constants/api', () => ({
  API_URL: 'http://localhost:8081/api/v1',
  LIVE_URL: 'http://localhost:3000',
}));
vi.mock('next/og', () => ({
  ImageResponse: class extends Response {
    constructor(
      element: { props: { qr?: string } },
      options: Record<string, unknown>
    ) {
      super(JSON.stringify({ ...options, qr: element.props.qr }), {
        headers: { 'Content-Type': 'image/png', 'Cache-Control': 'no-store' },
      });
    }
  },
}));
beforeEach(() => {
  mocks.load.mockResolvedValue({
    state: 'ok',
    indexable: true,
    discussion: {
      public_id: 'abc',
      status: 'visible',
      body: 'Public message',
      author_username: 'alice',
    },
  });
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockImplementation(
        async (url: string) =>
          new Response(
            url.endsWith('.svg')
              ? '<svg/>'
              : JSON.stringify({ username: 'alice', is_verified: true })
          )
      )
  );
});
afterEach(() => vi.unstubAllGlobals());

it('serves an anonymous landscape preview and a square snap without forwarding credentials', async () => {
  const response = await GET(
    new Request('http://localhost/discussions/abc/image'),
    { params: { id: 'abc' } }
  );
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ width: 1200, height: 630 });
  const square = await GET(
    new Request('http://localhost/discussions/abc/image?variant=snapshot'),
    { params: { id: 'abc' } }
  );
  expect(await square.json()).toMatchObject({ width: 1080, height: 1080 });
  expect(mocks.load).toHaveBeenCalledWith('abc', '');
  expect(response.headers.get('cache-control')).toBe('no-store');
});

it('serves the link preview even without outbound asset or user profile access', async () => {
  vi.mocked(fetch).mockRejectedValue(new Error('offline'));
  const res = await GET(
    new Request('https://monkeys.com.co/discussions/abc/image'),
    { params: { id: 'abc' } }
  );
  expect(res.status).toBe(200);
  expect(fetch).not.toHaveBeenCalled();
});

it('renders a print card with the canonical discussion QR regardless of request host', async () => {
  const res = await GET(
    new Request(
      'http://localhost/discussions/abc/image?variant=cafe&url=other'
    ),
    { params: { id: 'abc' } }
  );
  const { default: QRCode } = await import('qrcode');
  const expected = await QRCode.toString(
    'https://monkeys.com.co/discussions/abc',
    {
      type: 'svg',
      width: 324,
      margin: 4,
      errorCorrectionLevel: 'M',
    }
  );
  expect(await res.json()).toMatchObject({
    width: 1080,
    height: 660,
    qr: `data:image/svg+xml;base64,${btoa(expected)}`,
  });
  expect(mocks.load).toHaveBeenCalledWith('abc', '');
});

it('provides only the public prompt, QR and safe binary labels to the theme picker', async () => {
  const post = {
    public_id: 'abc',
    status: 'visible',
    body: 'Which one?',
    poll: [
      { label: 'Past', votes: 19, selected: true },
      { label: 'Future', votes: 91 },
    ],
    poll_voters: 110,
  };
  const load = async (
    discussion: typeof post & { poll_multiple?: boolean }
  ) => {
    mocks.load.mockResolvedValue({ state: 'ok', discussion });
    const res = await GET(
      new Request(
        'http://localhost/discussions/abc/image?variant=cafe&format=json'
      ),
      { params: { id: 'abc' } }
    );
    expect(res.headers.get('cache-control')).toBe('no-store');
    return res.json();
  };
  expect(await load(post)).toEqual({
    question: post.body,
    choices: ['Past', 'Future'],
    poll: true,
    qr: expect.stringMatching(/^data:image\/svg\+xml;base64,/),
  });
  expect((await load({ ...post, poll_multiple: true })).choices).toBeNull();
  expect(
    (
      await load({
        ...post,
        poll: [...post.poll, { label: 'Neither', votes: 1 }],
      })
    ).choices
  ).toBeNull();
  expect(await load({ ...post, poll: [] })).toMatchObject({
    choices: [],
    poll: false,
  });
  expect(mocks.load).toHaveBeenCalledWith('abc', '');
});

it.each([
  { state: 'missing' },
  {
    state: 'ok',
    discussion: { public_id: 'different', status: 'visible', body: 'other' },
  },
  {
    state: 'ok',
    discussion: {
      public_id: 'abc',
      status: 'visible',
      body: 'hidden',
      is_nsfw: true,
    },
  },
  {
    state: 'ok',
    discussion: {
      public_id: 'abc',
      status: 'visible',
      body: 'private',
      audience: 'group_only',
    },
  },
  {
    state: 'ok',
    discussion: { public_id: 'abc', status: 'deleted', body: 'removed' },
  },
])('does not render private, deleted or missing content', async (found) => {
  mocks.load.mockResolvedValue(found);
  expect(
    (
      await GET(
        new Request(
          'http://localhost/discussions/abc/image?variant=cafe&format=json'
        ),
        { params: { id: 'abc' } }
      )
    ).status
  ).toBe(404);
  expect(
    (
      await GET(new Request('http://localhost/discussions/abc/image'), {
        params: { id: 'abc' },
      })
    ).status
  ).toBe(404);
});

it('distinguishes service unavailability from a missing discussion', async () => {
  mocks.load.mockResolvedValue({ state: 'unavailable' });
  expect(
    (
      await GET(new Request('http://localhost/discussions/abc/image'), {
        params: { id: 'abc' },
      })
    ).status
  ).toBe(503);
});
