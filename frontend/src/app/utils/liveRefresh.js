const DEFAULT_DEBOUNCE_MS = 300;
export const FALLBACK_POLL_INTERVAL_MS = 120000;

/**
 * Debounced refresh with visibility-aware fallback polling.
 * Use for notification badges and other periodic sync when sockets may miss an event.
 */
export function createLiveRefresh({
  refresh,
  intervalMs = FALLBACK_POLL_INTERVAL_MS,
  debounceMs = DEFAULT_DEBOUNCE_MS,
} = {}) {
  let debounceTimer = null;
  let intervalId = null;
  let refreshPromise = null;

  const runRefresh = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      return Promise.resolve();
    }
    if (refreshPromise) return refreshPromise;
    refreshPromise = Promise.resolve(refresh()).finally(() => {
      refreshPromise = null;
    });
    return refreshPromise;
  };

  const scheduleRefresh = (delay = debounceMs) => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      runRefresh();
    }, delay);
  };

  const flushRefresh = () => {
    clearTimeout(debounceTimer);
    debounceTimer = null;
    return runRefresh();
  };

  const startFallbackPolling = () => {
    stopFallbackPolling();
    intervalId = setInterval(() => {
      if (document.visibilityState === 'visible') runRefresh();
    }, intervalMs);
  };

  const stopFallbackPolling = () => {
    if (intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }
  };

  const onFocus = () => scheduleRefresh(0);

  const onVisibilityChange = () => {
    if (document.visibilityState === 'visible') scheduleRefresh(0);
  };

  const bind = () => {
    scheduleRefresh(0);
    startFallbackPolling();
    if (typeof window !== 'undefined') {
      window.addEventListener('focus', onFocus);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }
    return unbind;
  };

  const unbind = () => {
    clearTimeout(debounceTimer);
    debounceTimer = null;
    stopFallbackPolling();
    if (typeof window !== 'undefined') {
      window.removeEventListener('focus', onFocus);
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
  };

  return { scheduleRefresh, flushRefresh, runRefresh, bind, unbind };
}

const subscribers = new Map();
let sharedLive = null;
let sharedSubscriberCount = 0;

function runAllSubscribers() {
  const tasks = [...subscribers.values()].map(({ refresh }) => refresh());
  return Promise.all(tasks.map((task) => Promise.resolve(task)));
}

function ensureSharedLive() {
  if (!sharedLive) {
    sharedLive = createLiveRefresh({ refresh: runAllSubscribers });
  }
  return sharedLive;
}

/**
 * Register a debounced refresh handler shared site-wide (one poll, one debounce).
 * Returns unregister. Pass intervalMs only to influence the shared fallback poll cadence.
 */
export function subscribeLiveRefresh(key, refresh, { intervalMs } = {}) {
  subscribers.set(key, { refresh, intervalMs });
  sharedSubscriberCount += 1;

  if (sharedSubscriberCount === 1) {
    ensureSharedLive().bind();
  }

  return () => {
    if (!subscribers.has(key)) return;
    subscribers.delete(key);
    sharedSubscriberCount = Math.max(0, sharedSubscriberCount - 1);

    if (sharedSubscriberCount === 0 && sharedLive) {
      sharedLive.unbind();
      sharedLive = null;
    }
  };
}

/** Coalesce an immediate refresh across all live-refresh subscribers. */
export function scheduleSharedLiveRefresh(delay = DEFAULT_DEBOUNCE_MS) {
  if (!sharedLive) return;
  sharedLive.scheduleRefresh(delay);
}
