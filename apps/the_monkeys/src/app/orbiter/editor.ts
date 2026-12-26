import { cookies } from 'next/headers';

import { loadFollowingSession } from '@/lib/followingSession';

export async function currentEditor() {
  const id = process.env.ORBITER_EDITOR_ACCOUNT_ID;
  if (!id) return;
  const session = await loadFollowingSession(cookies().toString());
  if (session.state === 'authenticated' && session.viewer.accountId === id)
    return id;
}
