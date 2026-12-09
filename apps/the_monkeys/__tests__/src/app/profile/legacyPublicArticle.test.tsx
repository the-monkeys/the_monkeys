import ProfileLayout, { generateMetadata } from '@/app/[username]/layout';
import { loadPublicProfile } from '@/app/[username]/profileData';
import { fetchPublicPostById } from '@/lib/seoCatalog';
import { beforeEach, expect, it, vi } from 'vitest';

vi.mock('@/app/[username]/profileData', () => ({ loadPublicProfile: vi.fn() }));
vi.mock('@/lib/seoCatalog', () => ({ fetchPublicPostById: vi.fn() }));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
  redirect: (path: string) => {
    throw new Error('REDIRECT_307:' + path);
  },
  permanentRedirect: (path: string) => {
    throw new Error('REDIRECT_308:' + path);
  },
}));
const article = {
  blog_id: 'eligible123',
  title: 'Authored updated headline',
  canonical_slug: 'published-original-eligible123',
  tags: [],
};
const input = (username: string) => ({ children: null, params: { username } });
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(loadPublicProfile).mockResolvedValue(null);
  vi.mocked(fetchPublicPostById).mockResolvedValue(article as never);
});
it('redirects only a currently eligible public article ID to its existing published canonical, in metadata and body', async () => {
  const props = input('old-title-with-nbsp-eligible123');
  await expect(generateMetadata(props)).rejects.toThrow(
    'REDIRECT_308:/blog/published-original-eligible123'
  );
  await expect(ProfileLayout(props)).rejects.toThrow(
    'REDIRECT_308:/blog/published-original-eligible123'
  );
  expect(fetchPublicPostById).toHaveBeenCalledWith('eligible123');
});
it('preserves a real profile even when its username resembles an eligible article alias', async () => {
  const username = 'old-title-eligible123';
  vi.mocked(loadPublicProfile).mockResolvedValue({
    username,
    first_name: 'Existing',
    last_name: 'Owner',
    topics: [],
  } as never);
  expect((await generateMetadata(input(username))).alternates?.canonical).toBe(
    'https://monkeys.com.co/' + username
  );
  await expect(ProfileLayout(input(username))).resolves.toBeTruthy();
  expect(fetchPublicPostById).not.toHaveBeenCalled();
});
it('does not reinterpret a temporarily unavailable profile as an article', async () => {
  vi.mocked(loadPublicProfile).mockResolvedValue(undefined);
  expect(
    (await generateMetadata(input('old-title-eligible123'))).robots
  ).toMatchObject({ index: false });
  await expect(
    ProfileLayout(input('old-title-eligible123'))
  ).resolves.toBeTruthy();
  expect(fetchPublicPostById).not.toHaveBeenCalled();
});
it.each([
  { content_unavailable: true },
  { is_nsfw: true },
  { audience: 'group_only' },
  { is_draft: true },
  { is_archived: true },
  { is_scheduled: true },
  { content_rating: { is_nsfw: true } },
])('preserves protected/unpublished article exclusions: %j', async (flags) => {
  vi.mocked(fetchPublicPostById).mockResolvedValue({
    ...article,
    ...flags,
  } as never);
  await expect(ProfileLayout(input('old-title-eligible123'))).rejects.toThrow(
    'NEXT_NOT_FOUND'
  );
});
it('keeps missing profiles, unknown article IDs and malformed aliases as not found', async () => {
  await expect(ProfileLayout(input('immigration_analyst'))).rejects.toThrow(
    'NEXT_NOT_FOUND'
  );
  expect(fetchPublicPostById).not.toHaveBeenCalled();
  vi.mocked(fetchPublicPostById).mockResolvedValue(null);
  await expect(ProfileLayout(input('old-title-unknown123'))).rejects.toThrow(
    'NEXT_NOT_FOUND'
  );
  expect(
    (await generateMetadata(input('old-title-unknown123'))).robots
  ).toMatchObject({ index: false });
});
it('does not convert an unavailable public catalogue into a permanent missing-article decision', async () => {
  vi.mocked(fetchPublicPostById).mockRejectedValue(
    new Error('catalogue unavailable')
  );
  await expect(
    generateMetadata(input('old-title-eligible123'))
  ).rejects.toThrow('catalogue unavailable');
});
