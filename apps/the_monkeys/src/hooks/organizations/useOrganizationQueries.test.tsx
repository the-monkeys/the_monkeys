import { invalidateAfterGroupWrite } from '@/lib/queryFreshness';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import {
  useMyOrganizations,
  useOrganizationList,
} from './useOrganizationQueries';

const api = vi.hoisted(() => ({
  listOrganizations: vi.fn(),
  listMyOrganizations: vi.fn(),
}));
vi.mock('@/services/organizations/organizationsApi', () => ({
  ...api,
  createOrganization: vi.fn(),
}));
let qc: QueryClient;
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={qc}>{children}</QueryClientProvider>
);
beforeEach(() => {
  qc = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  qc.setQueryData(['auth'], { account_id: 'one', username: 'first' });
  api.listOrganizations
    .mockReset()
    .mockResolvedValue({ organizations: [], total: 0 });
  api.listMyOrganizations.mockReset().mockResolvedValue({
    organizations: [{ name: 'Private first' }],
    total: 1,
  });
});
afterEach(() => {
  cleanup();
  qc.clear();
});
it('never shares private organizations between accounts or on logout', async () => {
  const hook = renderHook(() => useMyOrganizations({}, true), { wrapper });
  await waitFor(() => expect(hook.result.current.data?.total).toBe(1));
  api.listMyOrganizations.mockImplementation(() => new Promise(() => {}));
  act(() =>
    qc.setQueryData(['auth'], { account_id: 'two', username: 'second' })
  );
  await waitFor(() => expect(hook.result.current.data).toBeUndefined());
  act(() => qc.setQueryData(['auth'], null));
  expect(hook.result.current.data).toBeUndefined();
});
it('does not request private data anonymously or until authentication is known', async () => {
  qc.setQueryData(['auth'], null);
  const hook = renderHook(() => useMyOrganizations({}, true), { wrapper });
  expect(hook.result.current.data).toBeUndefined();
  expect(api.listMyOrganizations).not.toHaveBeenCalled();
});
it('refreshes public and personal organization lists after existing group mutations', async () => {
  renderHook(
    () => {
      useOrganizationList();
      useMyOrganizations();
    },
    { wrapper }
  );
  await waitFor(() => expect(api.listMyOrganizations).toHaveBeenCalledTimes(1));
  await act(() => invalidateAfterGroupWrite(qc, 'college'));
  await waitFor(() => expect(api.listOrganizations).toHaveBeenCalledTimes(2));
  expect(api.listMyOrganizations).toHaveBeenCalledTimes(2);
});
