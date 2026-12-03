/** Saves the newest project after a short pause, one request at a time. */
export type SendResult = { revision: number } | "conflict";

type Options<T> = {
  revision: number;
  send: (data: T, revision: number) => Promise<SendResult>;
  onError: () => void;
  onConflict: () => void;
  delay?: number;
};

export function createSaver<T>({ revision, send, onError, onConflict, delay = 400 }: Options<T>) {
  let pending: { data: T } | null = null;
  let running: Promise<void> | null = null;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  /** Resolves once everything pending has been sent, or an attempt has failed. */
  function flush(): Promise<void> {
    clearTimeout(timer);
    // `.finally` runs after this assignment, even when `drain` has nothing to do.
    return (running ??= drain().finally(() => (running = null)));
  }

  async function drain() {
    while (pending && !stopped) {
      const job = pending;
      pending = null;
      try {
        const result = await send(job.data, revision);
        if (result === "conflict") {
          stopped = true;
          pending ??= job;
          onConflict();
        } else revision = result.revision;
      } catch {
        // Keep the unsaved data for the next attempt, unless something newer arrived.
        pending ??= job;
        onError();
        break;
      }
    }
  }

  return {
    push(data: T) {
      pending = { data };
      clearTimeout(timer);
      timer = setTimeout(flush, delay);
    },
    flush,
    unsaved: () => running !== null || pending !== null,
    /** Drops anything not yet sent. For a saver that is being replaced. */
    cancel() {
      clearTimeout(timer);
      pending = null;
    },
  };
}
