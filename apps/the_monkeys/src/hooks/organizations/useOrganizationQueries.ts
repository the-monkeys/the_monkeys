'use client';

import useAuth from '@/hooks/auth/useAuth';
import { useCreationMutation } from '@/hooks/useCreationMutation';
import { hasKnownViewer } from '@/lib/authQuerySession';
import {
  LIVE_LIST_STALE_MS,
  invalidateAfterGroupWrite,
} from '@/lib/queryFreshness';
import { queryKeys } from '@/lib/queryKeys';
import type { GroupBody } from '@/services/groups/groupsTypes';
import {
  OrganizationListFilters,
  createOrganization,
  listMyOrganizations,
  listOrganizations,
} from '@/services/organizations/organizationsApi';
import { useQuery, useQueryClient } from '@tanstack/react-query';

// Existing group edits/publishing/membership changes invalidate this prefix too.
const key = (
  kind: 'public' | 'mine',
  filters: OrganizationListFilters,
  viewer: string | null
) =>
  [
    ...queryKeys.groups.all,
    'organizations',
    kind,
    filters,
    { viewer },
  ] as const;

export function useOrganizationList(
  filters: OrganizationListFilters = {},
  enabled = true
) {
  const auth = useAuth();
  const viewer = auth.data?.account_id || auth.data?.username || null;
  return useQuery({
    queryKey: key('public', filters, viewer),
    queryFn: ({ signal }) => listOrganizations(filters, signal),
    enabled: enabled && hasKnownViewer(auth) && auth.status !== 'error',
    staleTime: LIVE_LIST_STALE_MS,
    retry: false,
  });
}

export function useMyOrganizations(
  filters: OrganizationListFilters = {},
  enabled = true
) {
  const auth = useAuth();
  const viewer = auth.data?.account_id || auth.data?.username || null;
  return useQuery({
    queryKey: key('mine', filters, viewer),
    queryFn: ({ signal }) => listMyOrganizations(filters, signal),
    enabled:
      enabled && !!viewer && hasKnownViewer(auth) && auth.status !== 'error',
    staleTime: 0,
    retry: false,
  });
}

export function useCreateOrganization() {
  const auth = useAuth();
  const qc = useQueryClient();
  return useCreationMutation(
    `organizations:${auth.data?.account_id || auth.data?.username || ''}`,
    {
      mutationFn: (body: GroupBody, idempotencyKey) =>
        createOrganization(body, idempotencyKey),
      onSuccess: () => invalidateAfterGroupWrite(qc),
    }
  );
}
