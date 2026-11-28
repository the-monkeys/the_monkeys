import { StrictMode } from 'react';

import Editor from '@/components/editor/preview';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

const initialization = vi.hoisted(() => ({
  ready: undefined as undefined | (() => void),
  destroy: vi.fn(),
  delayed: false,
  instance: undefined as undefined | { destroy?: () => void },
}));
vi.mock('@/config/editor/monkeys_editor_readonly.config', () => ({
  editorConfig: { holder: 'monkeys_editor_editor-container' },
}));
vi.mock('@/lib/articleAnnotations', () => ({
  applyArticleAnnotations: vi.fn(),
}));
vi.mock('@themonkeys/monkeys-editor', () => ({
  default: vi.fn(function (config: { onReady: () => void }) {
    initialization.ready = config.onReady;
    const instance = initialization.delayed
      ? {}
      : { destroy: initialization.destroy };
    initialization.instance = instance;
    return instance;
  }),
}));
afterEach(() => {
  cleanup();
  initialization.ready = undefined;
  initialization.delayed = false;
  initialization.instance = undefined;
  vi.clearAllMocks();
});

it('retains the readable article until the existing editor finishes initializing', () => {
  const { container } = render(
    <Editor fallback={<p>Readable original article</p>} />
  );
  expect(screen.getByText('Readable original article')).toBeTruthy();
  const holder = container.querySelector(
    '#monkeys_editor_editor-container'
  ) as HTMLElement;
  expect(holder.style.height).toBe('0px');
  act(() => {
    holder.innerHTML = '<p>Interactive article ready</p>';
    initialization.ready?.();
  });
  expect(screen.queryByText('Readable original article')).toBeNull();
  expect(holder.style.height).toBe('');
  expect(holder.className).toContain('-mt-[30px]');
  expect(screen.getByText('Interactive article ready')).toBeTruthy();
});

it('retains the existing wrapper for callers that do not supply a fallback', () => {
  const { container, unmount } = render(<Editor />);
  const holder = container.querySelector(
    '#monkeys_editor_editor-container'
  ) as HTMLElement;
  expect(holder.className).toContain('-mt-[30px]');
  expect(holder.style.height).toBe('');
  unmount();
  expect(initialization.destroy).toHaveBeenCalledOnce();
});

it('finishes initialization in Strict Mode when destroy becomes available only after readiness', () => {
  initialization.delayed = true;
  const { container } = render(
    <StrictMode>
      <Editor fallback={<p>Readable pending article</p>} />
    </StrictMode>
  );
  expect(screen.getByText('Readable pending article')).toBeTruthy();
  act(() => {
    initialization.instance!.destroy = initialization.destroy;
    initialization.ready?.();
  });
  expect(screen.queryByText('Readable pending article')).toBeNull();
  expect(
    (container.querySelector('#monkeys_editor_editor-container') as HTMLElement)
      .style.height
  ).toBe('');
});

it('cleans up a late-ready reader after unmount without revealing its fallback or leaking an instance', () => {
  initialization.delayed = true;
  const { unmount } = render(<Editor fallback={<p>Pending article</p>} />);
  const ready = initialization.ready;
  const instance = initialization.instance!;
  unmount();
  instance.destroy = initialization.destroy;
  act(() => {
    ready?.();
    ready?.();
  });
  expect(initialization.destroy).toHaveBeenCalledOnce();
  expect(screen.queryByText('Pending article')).toBeNull();
});
