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
  let sending = false;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function flush() {
    clearTimeout(timer);
    if (sending || stopped) return;
    sending = true;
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
    sending = false;
  }

  return {
    push(data: T) {
      pending = { data };
      clearTimeout(timer);
      timer = setTimeout(flush, delay);
    },
    flush,
    unsaved: () => sending || pending !== null,
  };
}
