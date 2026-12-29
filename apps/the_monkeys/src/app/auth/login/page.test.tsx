import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import LoginPage from './page';

const { replace, params } = vi.hoisted(() => ({
  replace: vi.fn(),
  params: new URLSearchParams(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace }),
  useSearchParams: () => params,
}));
vi.mock('@/hooks/auth/useAuth', () => ({
  default: () => ({ isSuccess: true }),
}));
vi.mock('../components/forms/LoginForm', () => ({ default: () => null }));

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it('requests the discussion again with the new session after login', () => {
  const target = '/discussions/b23ffcd1060a02b1';
  params.set('callbackURL', target);
  const reload = vi.fn();
  vi.stubGlobal('location', { replace: reload });

  render(<LoginPage />);

  expect(reload).toHaveBeenCalledWith(target);
  expect(replace).not.toHaveBeenCalled();
});

it('keeps client-side navigation for other callbacks', () => {
  params.set('callbackURL', '/feed');
  render(<LoginPage />);
  expect(replace).toHaveBeenCalledWith('/feed');
});
