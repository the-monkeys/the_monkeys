import { UserInfoCardShowcase } from '@/components/user/userInfo';
import useGetProfileInfoById from '@/hooks/user/useGetProfileInfoByUserId';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/hooks/user/useGetProfileInfoByUserId', () => ({
  default: vi.fn(),
}));

vi.mock('@/hooks/profile/useProfileImage', () => ({
  default: () => ({ imageUrl: '/default-profile.svg' }),
}));

vi.mock('next/link', () => ({
  default: ({
    children,
    href,
  }: {
    children: React.ReactNode;
    href: string;
  }) => <a href={href}>{children}</a>,
}));

const mockedUseGetProfileInfoById = vi.mocked(useGetProfileInfoById);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('UserInfoCardShowcase verification badge', () => {
  it('shows the verified badge next to the author name when the profile payload is verified', () => {
    mockedUseGetProfileInfoById.mockReturnValue({
      user: {
        user: {
          account_id: 'acc-1',
          username: 'chimp',
          first_name: 'Dave',
          last_name: 'Augustus',
          bio: '',
          location: '',
          created_at: { seconds: 1700000000, nanos: 0 },
          is_verified: true,
        },
        followers: 29,
        following: 19,
      },
      isLoading: false,
      isError: false,
    });

    const { rerender } = render(
      <UserInfoCardShowcase authorID='acc-1' date='30 min ago' />
    );
    expect(screen.getByRole('link').querySelector('img')).toBeNull();
    rerender(<UserInfoCardShowcase authorID='acc-1' avatar hideDate />);
    expect(screen.getByRole('link').querySelector('img')).toBeTruthy();

    expect(screen.getByText('Dave Augustus')).toBeTruthy();
    expect(screen.getByTitle('Verified account')).toBeTruthy();
    expect(
      screen.getByRole('link', { name: /Dave Augustus/ }).getAttribute('href')
    ).toBe('/chimp');
  });

  it('does not invent a badge when is_verified is missing on stale profile payloads', () => {
    mockedUseGetProfileInfoById.mockReturnValue({
      user: {
        user: {
          account_id: 'acc-1',
          username: 'chimp',
          first_name: 'Dave',
          last_name: 'Augustus',
          bio: '',
          location: '',
          created_at: { seconds: 1700000000, nanos: 0 },
        },
        followers: 0,
        following: 0,
      },
      isLoading: false,
      isError: false,
    });

    render(<UserInfoCardShowcase authorID='acc-1' date='30 min ago' />);

    expect(screen.getByText('Dave Augustus')).toBeTruthy();
    expect(screen.queryByTitle('Verified account')).toBeNull();
  });
});
