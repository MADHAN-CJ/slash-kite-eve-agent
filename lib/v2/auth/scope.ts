/** Timers and window listeners that are all dropped together when the page unmounts. */
export function pageScope() {
  const listeners = new AbortController();
  const timers = new Set<number>();
  const intervals = new Set<number>();
  return {
    setTimeout(callback: () => void, delay: number) {
      const id = window.setTimeout(() => {
        timers.delete(id);
        callback();
      }, delay);
      timers.add(id);
      return id;
    },
    clearTimeout(id: number) {
      window.clearTimeout(id);
      timers.delete(id);
    },
    setInterval(callback: () => void, delay: number) {
      const id = window.setInterval(callback, delay);
      intervals.add(id);
      return id;
    },
    clearInterval(id: number) {
      window.clearInterval(id);
      intervals.delete(id);
    },
    signal: listeners.signal,
    dispose() {
      listeners.abort();
      timers.forEach((id) => window.clearTimeout(id));
      intervals.forEach((id) => window.clearInterval(id));
    },
  };
}

export type PageScope = ReturnType<typeof pageScope>;
