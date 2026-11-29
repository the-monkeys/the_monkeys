import { useState } from 'react';

import { PublishBlogDrawer } from '@/components/blog/actions/PublishBlogDrawer';
import { activePublicTopicCatalog } from '@/lib/publicTopics';
import axiosInstance from '@/services/api/axiosInstance';
import { publishBlog } from '@/services/blog/blogApi';
import { fetcher } from '@/services/fetcher';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const registry = {
  topics: [
    { topic: 'Empty Registered Topic', category: 'General' },
    { topic: 'Go', category: 'Technology' },
  ],
};
vi.mock('@/services/fetcher', () => ({ fetcher: vi.fn(async () => registry) }));
vi.mock('@/services/api/axiosInstance', () => ({
  default: { post: vi.fn(async () => ({ data: { blog_id: 'stable-draft' } })) },
}));
vi.mock('@/services/api/axiosInstanceV2', () => ({ default: {} }));
vi.mock('@/services/api/axiosInstanceNoAuthV2', () => ({ default: {} }));
vi.mock('@/hooks/auth/useAuth', () => ({
  default: () => ({ data: { username: 'ada' } }),
}));
vi.mock('@/hooks/groups/useGroupQueries', () => ({
  useUserGroups: () => ({ data: { groups: [] }, isLoading: false }),
}));
vi.mock('next-themes', () => ({
  useTheme: () => ({ resolvedTheme: 'light' }),
}));
vi.mock('@/components/blog/getBlogContent', () => ({
  BlogImage: () => null,
  BlogDescription: () => null,
  BlogTitle: () => null,
}));
vi.mock('@/components/blog/ScheduleDateTimePicker', () => ({
  default: () => null,
}));
vi.mock('@/hooks/blog/schedule/useScheduleState', () => ({
  useScheduleState: () => ({
    scheduleDate: undefined,
    setScheduleDate: vi.fn(),
    scheduleTime: '',
    setScheduleTime: vi.fn(),
    selectedTimezone: 'Asia/Calcutta',
    setSelectedTimezone: vi.fn(),
    validateAndSubmit: vi.fn(),
  }),
}));
vi.mock('@/components/icon', () => ({ default: () => null }));
// Isolate jsdom's unsupported drawer drag transforms, not the author controls.
vi.mock('@the-monkeys/ui/atoms/drawer', () => {
  const Wrap = ({ children }: any) => <div>{children}</div>;
  return {
    Drawer: Wrap,
    DrawerContent: Wrap,
    DrawerHeader: Wrap,
    DrawerTitle: Wrap,
    DrawerDescription: Wrap,
    DrawerTrigger: ({ children }: any) => children,
    DrawerClose: ({ children }: any) => children,
  };
});
// FormSearchSelect, CreatableSelect, useGetAllTopics and publishBlog remain real.
function Publisher() {
  const [topics, setTopics] = useState<string[]>([]);
  return (
    <PublishBlogDrawer
      topics={topics}
      setTopics={setTopics}
      data={null}
      handlePublish={() => {
        void publishBlog('stable-draft', { tags: topics });
      }}
      isPublishing={false}
      publication={{ group: null, audience: 'public' }}
      onPublicationChange={() => {}}
      publicationPending={false}
      publicationError={null}
      intendedGroupSlug=''
      onRetryGroup={() => {}}
    />
  );
}
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal(
    'matchMedia',
    vi.fn((media: string) => ({
      matches: false,
      media,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }))
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('retains empty registry autocomplete and one unchanged free-text multiword label through the real publish picker', async () => {
  const before = JSON.stringify(registry);
  const visible = activePublicTopicCatalog(
    {
      category: {
        General: { Topics: ['Empty Registered Topic'] },
        Technology: { Topics: ['Go'] },
      },
    },
    [{ blog_id: 'go', title: 'Go article', tags: ['Go'] }] as never
  );
  expect(visible.category.General).toBeUndefined();
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={client}>
      <Publisher />
    </QueryClientProvider>
  );
  await user.click(screen.getByRole('button', { name: 'Publish' }));
  const picker = screen
    .getAllByRole('combobox')
    .find(
      (element) =>
        element.tagName === 'INPUT' && element.id !== 'publication-group'
    )!;
  await user.type(picker, 'Empty Registered');
  await user.click(
    await screen.findByRole('option', { name: 'Empty Registered Topic' })
  );
  await user.type(picker, 'Local Language Model Hosting');
  await user.click(
    await screen.findByRole('option', {
      name: 'Create "Local Language Model Hosting"',
    })
  );
  await user.click(screen.getByRole('button', { name: 'Publish Now' }));
  await waitFor(() =>
    expect(axiosInstance.post).toHaveBeenCalledWith(
      '/blog/publish/stable-draft',
      { tags: ['Empty Registered Topic', 'Local Language Model Hosting'] }
    )
  );
  expect(fetcher).toHaveBeenCalledWith('/user/topics');
  expect(client.getQueryData(['all-topics'])).toEqual(registry);
  expect(JSON.stringify(registry)).toBe(before);
  expect(axiosInstance.post).toHaveBeenCalledTimes(1);
  client.clear();
});
