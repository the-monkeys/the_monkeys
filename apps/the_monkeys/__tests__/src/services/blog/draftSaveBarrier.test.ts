import { DraftSaveBarrier } from '@/services/blog/draftSaveBarrier';
import { afterEach, describe, expect, it, vi } from 'vitest';

describe('draft save acknowledgement barrier', () => {
  afterEach(() => vi.useRealTimers());
  const socket = () => ({ readyState: 1, send: vi.fn(), close: vi.fn() });

  it('waits for its own acknowledgement after all previous saves', async () => {
    const ws = socket();
    const saves = new DraftSaveBarrier(ws);
    saves.send({ text: 'old' });
    let done = false;
    const result = saves.flush({ text: 'latest' }).then(() => {
      done = true;
    });
    saves.acknowledge();
    await Promise.resolve();
    expect(done).toBe(false);
    expect(saves.pending).toBe(true);
    saves.acknowledge();
    await result;
    expect(done).toBe(true);
    expect(ws.send).toHaveBeenLastCalledWith(
      JSON.stringify({ text: 'latest' })
    );
    expect(saves.acknowledge()).toBe(false);
  });

  it('rejects disconnects and never interprets a late acknowledgement as a new save', async () => {
    const saves = new DraftSaveBarrier(socket());
    const result = saves.flush({ text: 'latest' });
    saves.fail(new Error('disconnected'));
    await expect(result).rejects.toThrow('disconnected');
    expect(saves.acknowledge()).toBe(false);
    await expect(saves.flush({ text: 'another' })).rejects.toThrow(
      'disconnected'
    );
  });

  it('times out without publishing and closes the stalled connection', async () => {
    vi.useFakeTimers();
    const ws = socket();
    const saves = new DraftSaveBarrier(ws);
    const result = expect(saves.flush({ text: 'latest' })).rejects.toThrow(
      'not been published'
    );
    await vi.advanceTimersByTimeAsync(30000);
    await result;
    expect(ws.close).toHaveBeenCalledOnce();
    expect(saves.pending).toBe(false);
  });

  it('rejects an offline or failed send without waiting for a timeout', async () => {
    const ws = socket();
    ws.readyState = 3;
    await expect(new DraftSaveBarrier(ws).flush({})).rejects.toThrow('Connect');
    ws.readyState = 1;
    ws.send.mockImplementation(() => {
      throw new Error('closed');
    });
    await expect(new DraftSaveBarrier(ws).flush({})).rejects.toThrow(
      'could not be saved'
    );
  });
});
