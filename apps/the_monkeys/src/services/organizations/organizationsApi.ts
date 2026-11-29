import { creationHeaders } from '@/lib/creationAttempt';
import axiosInstance from '@/services/api/axiosInstance';
import axiosInstanceNoAuth from '@/services/api/axiosInstanceNoAuth';
import { groupError } from '@/services/groups/groupsApi';
import type {
  GroupBody,
  GroupItem,
  GroupListFilters,
} from '@/services/groups/groupsTypes';
import axios from 'axios';

export type OrganizationListFilters = Pick<
  GroupListFilters,
  'q' | 'limit' | 'offset'
>;
export type OrganizationList = { organizations: GroupItem[]; total: number };
export type OrganizationResponse = {
  organization: GroupItem;
  message?: string;
};

export const listOrganizations = (
  filters: OrganizationListFilters = {},
  signal?: AbortSignal
) =>
  axiosInstanceNoAuth
    .get<OrganizationList>('/organizations', { params: filters, signal })
    .then((r) => r.data);

export const listMyOrganizations = (
  filters: OrganizationListFilters = {},
  signal?: AbortSignal
) =>
  axiosInstance
    .get<OrganizationList>('/organizations/mine', { params: filters, signal })
    .then((r) => r.data);

export const createOrganization = (body: GroupBody, idempotencyKey?: string) =>
  axiosInstance
    .post<OrganizationResponse>(
      '/organizations',
      body,
      creationHeaders(idempotencyKey)
    )
    .then((r) => {
      if (!r.data?.organization?.slug) {
        throw new Error(
          'The organization draft was not returned. Try again with the same details.'
        );
      }
      return r.data;
    });

export function organizationError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    if ([404, 501, 503].includes(error.response?.status ?? 0))
      return 'Organizations are temporarily unavailable. Please try again later.';
    if ([401, 403].includes(error.response?.status ?? 0))
      return 'Please sign in again or check that you have permission.';
  }
  return groupError(error);
}
