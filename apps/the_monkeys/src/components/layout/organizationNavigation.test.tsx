import { CreateButton } from '@/components/buttons/createButton';
import { GroupCreateMenu } from '@/components/groups/detail/GroupCreateMenu';
import { FeedSidebarDesktop } from '@/components/layout/Sidebar';
import { MobileNavDrawer } from '@/components/layout/navbar/MobileNavDrawer';
import type { IUser } from '@/services/models/user';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';

const { auth } = vi.hoisted(() => ({
  auth: { data: { username: 'bhumika' } as unknown },
}));
vi.mock('@/hooks/auth/useAuth', () => ({ default: () => auth }));
vi.mock('next/navigation', () => ({ usePathname: () => '/feed' }));
afterEach(() => cleanup());

it('keeps one group creation entry for both groups and organizations', async () => {
  const user = userEvent.setup();
  render(<CreateButton />);
  await user.click(screen.getByRole('button', { name: 'Create', exact: true }));
  expect(
    screen.queryByRole('menuitem', { name: 'Create Organization' })
  ).toBeNull();
  expect(screen.getAllByRole('menuitem')).toHaveLength(4);
  const destinations = {
    'Create Discussion': '/discussions',
    'Create Post': '/create',
    'Create Event': '/events/new',
    'Create Group': '/groups/new',
  };
  for (const [name, href] of Object.entries(destinations)) {
    expect(
      screen.getByRole('menuitem', { name, exact: true }).getAttribute('href')
    ).toBe(href);
  }
});

it('makes the organization directory reachable from the signed-in feed sidebar', () => {
  render(<FeedSidebarDesktop />);
  expect(
    screen
      .getByRole('link', { name: 'Organizations', exact: true })
      .getAttribute('href')
  ).toBe('/organizations');
  expect(
    screen
      .getByRole('link', { name: 'For You', exact: true })
      .getAttribute('href')
  ).toBe('/feed');
});

it.each([true, false])(
  'exposes Organizations in mobile navigation and closes it on selection (signed in: %s)',
  async (signedIn) => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(
      <MobileNavDrawer
        open
        onOpenChange={onOpenChange}
        session={signedIn ? ({ username: 'bhumika' } as IUser) : null}
      />
    );
    const directory = screen.getByRole('link', {
      name: 'Organizations',
      exact: true,
    });
    expect(directory.getAttribute('href')).toBe('/organizations');
    // jsdom cannot follow a full-page link; verify its real destination above.
    directory.addEventListener('click', (event) => event.preventDefault(), {
      once: true,
    });
    await user.click(directory);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  }
);

it('keeps the group-scoped menu focused on content in that group', async () => {
  const user = userEvent.setup();
  render(
    <GroupCreateMenu slug='cedarbridge-labs' onCreateDiscussion={vi.fn()} />
  );
  await user.click(screen.getByRole('button', { name: 'Create', exact: true }));
  expect(
    screen.queryByRole('menuitem', { name: 'Create Organization' })
  ).toBeNull();
  expect(screen.getAllByRole('menuitem')).toHaveLength(3);
  expect(
    screen.getByRole('menuitem', { name: 'Create Post' }).getAttribute('href')
  ).toBe('/create?group=cedarbridge-labs');
  expect(
    screen.getByRole('menuitem', { name: 'Create Event' }).getAttribute('href')
  ).toBe('/groups/cedarbridge-labs/events/new');
});
