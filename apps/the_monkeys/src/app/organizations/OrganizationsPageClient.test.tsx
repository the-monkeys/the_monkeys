import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import OrganizationsPageClient from './OrganizationsPageClient';

const state = vi.hoisted(() => ({
  auth: {
    data: { username: 'owner' },
    status: 'success',
    isPending: false,
    refetch: vi.fn(),
  } as any,
  public: {
    data: { organizations: [], total: 0 },
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  } as any,
  mine: {
    data: { organizations: [], total: 0 },
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  } as any,
  filters: [] as any[],
  mineCalls: [] as any[],
}));
vi.mock('@/hooks/auth/useAuth', () => ({ default: () => state.auth }));
vi.mock('@/hooks/organizations/useOrganizationQueries', () => ({
  useOrganizationList: (filters: unknown, enabled: boolean) => {
    state.filters.push(filters);
    return state.public;
  },
  useMyOrganizations: (filters: unknown, enabled: boolean) => {
    state.mineCalls.push({ filters, enabled });
    return state.mine;
  },
}));
vi.mock('@/components/groups/GroupCard', () => ({
  GroupCard: ({ group }: any) => (
    <a href={'/groups/' + group.slug}>{group.name}</a>
  ),
  GroupEmpty: ({ title }: any) => <p>{title}</p>,
}));
beforeEach(() => {
  state.auth = {
    data: { username: 'owner' },
    status: 'success',
    isPending: false,
    refetch: vi.fn(),
  };
  state.public = {
    data: { organizations: [{ slug: 'college', name: 'College' }], total: 41 },
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  };
  state.mine = {
    data: {
      organizations: [{ slug: 'draft', name: 'My private draft' }],
      total: 1,
    },
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  };
  state.filters = [];
  state.mineCalls = [];
});
afterEach(cleanup);
it('links organization cards to the existing canonical group screen and paginates', () => {
  render(<OrganizationsPageClient />);
  expect(
    screen
      .getByRole('link', { name: 'Create organization' })
      .getAttribute('href')
  ).toBe('/groups/new?organization=true');
  expect(
    screen.getByRole('link', { name: 'College' }).getAttribute('href')
  ).toBe('/groups/college');
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(state.filters.at(-1)).toMatchObject({ limit: 20, offset: 20 });
  fireEvent.change(
    screen.getByRole('searchbox', { name: 'Search organizations' }),
    { target: { value: 'Research' } }
  );
  fireEvent.submit(screen.getByRole('searchbox').closest('form')!);
  expect(state.filters.at(-1)).toMatchObject({ q: 'Research', offset: 0 });
});
it('shows only mine when chosen, and hides private results on logout', () => {
  const view = render(<OrganizationsPageClient />);
  expect(screen.queryByText('My private draft')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'My organizations' }));
  expect(screen.getByText('My private draft')).toBeTruthy();
  state.auth = {
    data: undefined,
    status: 'success',
    isPending: false,
    refetch: vi.fn(),
  };
  view.rerender(<OrganizationsPageClient />);
  expect(screen.queryByText('My private draft')).toBeNull();
  expect(screen.getByRole('link', { name: 'Sign in' })).toBeTruthy();
  expect(state.mineCalls.at(-1).enabled).toBe(false);
});
it('shows errors and a retry rather than cached content or an empty-state claim', () => {
  state.public = { ...state.public, isError: true, error: new Error('down') };
  render(<OrganizationsPageClient />);
  expect(screen.getByRole('alert')).toBeTruthy();
  expect(screen.queryByRole('link', { name: 'College' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(state.public.refetch).toHaveBeenCalledTimes(1);
});
it('does not show a creation link or data while authentication is unknown', () => {
  state.auth = {
    data: undefined,
    status: 'pending',
    isPending: true,
    refetch: vi.fn(),
  };
  render(<OrganizationsPageClient />);
  expect(
    screen.queryByRole('link', { name: 'Create organization' })
  ).toBeNull();
  expect(screen.queryByRole('link', { name: 'College' })).toBeNull();
});

it('hides cached results and creation when sign-in verification fails with stale session data', () => {
  state.auth = { ...state.auth, status: 'error', isPending: false };
  render(<OrganizationsPageClient />);
  expect(screen.getByRole('alert')).toBeTruthy();
  expect(screen.queryByRole('link', { name: 'College' })).toBeNull();
  expect(
    screen.queryByRole('link', { name: 'Create organization' })
  ).toBeNull();
});
