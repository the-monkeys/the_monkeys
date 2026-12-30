export interface IsFollowedResponse {
  status: string;
  isFollowing?: boolean;
}

export interface FollowDataResponse {
  users: {
    username: string;
    first_name: string;
    last_name?: string;
  }[];
}

export interface ConnectionCountResponse {
  followers: number;
  following: number;
}

export interface GetPublicUserProfileApiResponse
  extends Partial<ConnectionCountResponse> {
  username: string;
  /** Blue-check state; absent/undefined on stale data means "unknown", never "verified". */
  is_verified?: boolean;
  first_name: string;
  last_name?: string;
  bio: string;
  address: string;
  twitter: string;
  github: string;
  linkedin: string;
  instagram: string;
  created_at: Timestamp;
  topics?: string[];
}

export interface GetProfileInfoByIdResponse {
  user: {
    account_id: string;
    username: string;
    first_name: string;
    last_name?: string;
    bio: string;
    location: string;
    created_at: Timestamp;
    /** Blue-check state; absent/undefined on stale data means "unknown", never "verified". */
    is_verified?: boolean;
  };
  followers: number;
  following: number;
}
export interface GetAuthUserProfileApiResponse {
  account_id: string;
  date_of_birth: string;
  updated_at: Timestamp;
  user_status: string;
  username: string;
  first_name: string;
  last_name?: string;
  bio: string;
  address: string;
  contact_number: string;
  twitter: string;
  github: string;
  linkedin: string;
  instagram: string;
  created_at: Timestamp;
}

interface Timestamp {
  seconds: number;
  nanos: number;
}
