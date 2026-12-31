import { visibleOnProfile } from '@/app/[username]/components/profileVisibility';
import { expect, it } from 'vitest';

const profile = { username: 'sam', isSelf: true };
const visitor = { ...profile, isSelf: false };
const owned = { organizer_username: 'sam' };

it('shows public memberships regardless of organizer', () => {
  expect(visibleOnProfile(visitor, { visibility: 'public' })).toBe(true);
});

it.each(['private', 'group_members', 'unlisted'])(
  'keeps %s groups and events on the organizer’s own profile only',
  (visibility) => {
    const item = { ...owned, visibility };
    expect(visibleOnProfile(profile, item)).toBe(true);
    expect(visibleOnProfile(visitor, item)).toBe(false);
    expect(
      visibleOnProfile(profile, { visibility, organizer_username: 'alex' })
    ).toBe(false);
    expect(visibleOnProfile(profile, { visibility })).toBe(false);
  }
);
