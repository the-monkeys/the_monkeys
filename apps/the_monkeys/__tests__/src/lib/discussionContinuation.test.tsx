import DiscussionsPage, { generateMetadata } from '@/app/discussions/page';
import { beforeEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  load: vi.fn(),
  cookies: vi.fn(() => 'session=reader'),
}));
vi.mock('next/headers', () => ({
  cookies: () => ({ toString: mocks.cookies }),
}));
vi.mock('@/lib/discussionPageData', () => ({
  loadSiteDiscussions: mocks.load,
}));
vi.mock('@/components/discussions/DiscussionListClient', () => ({
  DiscussionListClient: () => null,
}));
beforeEach(() => {
  mocks.load.mockReset();
  mocks.load.mockResolvedValue({ discussions: [] });
});
it('loads a cursor page through the normal reader permission boundary', async () => {
  await DiscussionsPage({ searchParams: { before_id: 'thread19' } });
  expect(mocks.load).toHaveBeenCalledWith('thread19', 'session=reader');
});
it('retains the first page and ignores malformed or repeated cursor parameters', async () => {
  for (const before_id of [
    undefined,
    ['a', 'b'],
    '<script>',
    'x'.repeat(256),
  ]) {
    await DiscussionsPage({ searchParams: { before_id } });
    expect(mocks.load).toHaveBeenLastCalledWith(undefined, 'session=reader');
  }
});
it('gives older pages their own canonical and follows links without indexing feed variants', () => {
  const metadata = generateMetadata({
    searchParams: { before_id: 'thread19' },
  });
  expect(metadata.alternates?.canonical).toContain(
    '/discussions?before_id=thread19'
  );
  expect(metadata.robots).toMatchObject({ index: false, follow: true });
});
