import { API_URL } from '@/constants/api';
import { requestCache } from '@/lib/requestCache';
import { publicProfile } from '@/services/profile/publicProfile';
import { GetPublicUserProfileApiResponse } from '@/services/profile/userApiTypes';

export const loadPublicProfile = requestCache(
  async (
    rawUsername: string
  ): Promise<GetPublicUserProfileApiResponse | null | undefined> => {
    if (!rawUsername) return null;
    const username = rawUsername.replace(/^@+/, '');
    if (!username) return null;
    if (!API_URL) return undefined;
    try {
      const response = await fetch(
        `${API_URL}/user/public/${encodeURIComponent(username)}?include=counts`,
        { cache: 'no-store' }
      );
      if (response.status === 404) return null;
      if (!response.ok) return undefined;
      const value = (await response.json()) as GetPublicUserProfileApiResponse;
      return value?.username ? publicProfile(value) : undefined;
    } catch {
      return undefined;
    }
  }
);
