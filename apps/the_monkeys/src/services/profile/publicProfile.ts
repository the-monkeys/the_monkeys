import type { GetPublicUserProfileApiResponse } from './userApiTypes';

// Pick fields at runtime before React Query, server hydration or SEO receives
// the response. A TypeScript annotation alone cannot remove private fields.
export function publicProfile(
  value: GetPublicUserProfileApiResponse
): GetPublicUserProfileApiResponse {
  const {
    username,
    first_name,
    last_name,
    bio,
    address,
    twitter,
    github,
    linkedin,
    instagram,
    created_at,
    topics,
    is_verified,
    followers,
    following,
  } = value;
  return {
    username,
    first_name,
    last_name,
    bio,
    address,
    twitter,
    github,
    linkedin,
    instagram,
    created_at: created_at && {
      seconds: created_at.seconds,
      nanos: created_at.nanos,
    },
    topics: topics?.filter((topic) => typeof topic === 'string'),
    is_verified,
    ...(Number.isSafeInteger(followers) && Number.isSafeInteger(following)
      ? { followers, following }
      : {}),
  };
}
