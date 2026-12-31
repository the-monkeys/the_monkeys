export type ProfileScope = { username: string; isSelf: boolean };

// Also guard cached rows during account changes and mixed-version rollouts.
export function visibleOnProfile(
  { username, isSelf }: ProfileScope,
  item: { visibility?: string; organizer_username?: string }
) {
  return (
    item.visibility === 'public' ||
    (isSelf && item.organizer_username === username)
  );
}
