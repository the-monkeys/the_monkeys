/** The draft stream processes saves and acknowledges them in send order. */
export class DraftSaveBarrier {
  private queue: { resolve?: () => void; reject?: (error: Error) => void }[] =
    [];
  private failure: Error | null = null;

  constructor(
    private readonly socket: Pick<WebSocket, 'send' | 'readyState' | 'close'>
  ) {}

  get pending() {
    return this.queue.length > 0;
  }

  send(payload: unknown) {
    if (this.failure) throw this.failure;
    if (this.socket.readyState !== 1)
      throw new Error('Connect to save your post before publishing.');
    this.queue.push({});
    try {
      this.socket.send(JSON.stringify(payload));
    } catch (error) {
      this.fail(
        new Error(
          'Your changes could not be saved. Please reconnect and try again.'
        )
      );
      this.socket.close();
      throw error;
    }
  }

  flush(payload: unknown): Promise<void> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.fail(
          new Error(
            'Saving is taking too long. Your post has not been published. Please reconnect and try again.'
          )
        );
        this.socket.close();
      }, 30000);
      const waiter = {
        resolve: () => {
          clearTimeout(timer);
          resolve();
        },
        reject: (error: Error) => {
          clearTimeout(timer);
          reject(error);
        },
      };
      if (this.failure || this.socket.readyState !== 1) {
        waiter.reject(
          this.failure ||
            new Error('Connect to save your post before publishing.')
        );
        return;
      }
      this.queue.push(waiter);
      try {
        this.socket.send(JSON.stringify(payload));
      } catch {
        this.fail(
          new Error(
            'Your changes could not be saved. Please reconnect and try again.'
          )
        );
      }
    });
  }

  acknowledge() {
    const save = this.queue.shift();
    save?.resolve?.();
    return !!save;
  }

  fail(error: Error) {
    this.failure = error;
    const queued = this.queue;
    this.queue = [];
    for (const save of queued) save.reject?.(error);
  }
}
