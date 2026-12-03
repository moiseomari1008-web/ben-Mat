// Prevent React 19 development-mode DevTools installation prompt when no extension is present,
// while preserving compatibility if a real React DevTools extension or Fast Refresh is active.
if (
  import.meta.env.DEV &&
  typeof window !== 'undefined' &&
  !('__REACT_DEVTOOLS_GLOBAL_HOOK__' in window)
) {
  (window as Window & { __REACT_DEVTOOLS_GLOBAL_HOOK__?: unknown }).__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    renderers: new Map(),
    supportsFiber: true,
    checkDCE: true,
    inject: () => 0,
    onScheduleFiberRoot: () => {},
    onCommitFiberRoot: () => {},
    onPostCommitFiberRoot: () => {},
    onCommitFiberUnmount: () => {},
  };
}
