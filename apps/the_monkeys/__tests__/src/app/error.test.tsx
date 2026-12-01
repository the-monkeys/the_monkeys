import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime';

import AppError from '@/app/error';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

describe('AppError', () => {
  it('refreshes the failed server route before resetting the error boundary', () => {
    const reset = vi.fn();
    const router = {
      back: vi.fn(),
      forward: vi.fn(),
      refresh: vi.fn(),
      push: vi.fn(),
      replace: vi.fn(),
      prefetch: vi.fn(),
    };

    render(
      <AppRouterContext.Provider value={router}>
        <AppError error={new Error('render failed')} reset={reset} />
      </AppRouterContext.Provider>
    );

    expect(
      screen.getByRole('heading', { name: 'This page could not be loaded' })
    ).toBeDefined();
    expect(router.refresh).not.toHaveBeenCalled();
    expect(reset).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(router.refresh).toHaveBeenCalledTimes(1);
    expect(router.refresh).toHaveBeenCalledWith();
    expect(reset).toHaveBeenCalledTimes(1);
    expect(reset).toHaveBeenCalledWith();
    expect(router.refresh.mock.invocationCallOrder[0]).toBeLessThan(
      reset.mock.invocationCallOrder[0]
    );
    expect(router.push).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
    expect(
      screen.getByRole('link', { name: 'Go to home' }).getAttribute('href')
    ).toBe('/');
  });
});
