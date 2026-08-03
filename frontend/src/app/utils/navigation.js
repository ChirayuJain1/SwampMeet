export const navigateBackWithFallback = (navigate, fallbackPath, options = {}) => {
  const { fallbackState, cleanup, forceFallback = false } = options;

  if (typeof cleanup === 'function') {
    cleanup();
  }

  if (!forceFallback && window.history.length > 1) {
    navigate(-1);
    return;
  }

  navigate(fallbackPath, fallbackState ? { state: fallbackState } : undefined);
};
