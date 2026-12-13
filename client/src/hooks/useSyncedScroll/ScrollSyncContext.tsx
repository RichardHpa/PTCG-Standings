import { createContext, useContext, useRef, useMemo, useCallback } from 'react';

import type { ReactNode } from 'react';

type ScrollSyncCallback = (scrollTop: number, scrollLeft: number) => void;

type ScrollSyncChannel = {
  subscribe: (callback: ScrollSyncCallback) => () => void;
  publish: ScrollSyncCallback;
};

const ScrollSyncContext = createContext<ScrollSyncChannel | null>(null);

export const ScrollSyncProvider = ({ children }: { children: ReactNode }) => {
  const callbacks = useRef<Set<ScrollSyncCallback>>(new Set());
  const lastPublished = useRef({ scrollTop: -1, scrollLeft: -1 });

  const subscribe = useCallback((callback: ScrollSyncCallback) => {
    callbacks.current.add(callback);
    return () => callbacks.current.delete(callback);
  }, []);

  const publish = useCallback((scrollTop: number, scrollLeft: number) => {
    /*
      Broadcasting only a position we have not just broadcast is what keeps the
      echo from spreading. Moving one pane moves every other, each of which fires
      its own scroll event and publishes the identical position straight back —
      without this, one gesture costs N broadcasts to N subscribers every frame
      instead of one.
    */
    const last = lastPublished.current;
    if (last.scrollTop === scrollTop && last.scrollLeft === scrollLeft) return;

    lastPublished.current = { scrollTop, scrollLeft };
    callbacks.current.forEach(callback => callback(scrollTop, scrollLeft));
  }, []);

  const value = useMemo(() => ({ subscribe, publish }), [subscribe, publish]);

  return (
    <ScrollSyncContext.Provider value={value}>
      {children}
    </ScrollSyncContext.Provider>
  );
};

/** The channel, or null when there is no provider above. */
export const useScrollSyncChannel = () => useContext(ScrollSyncContext);

export const useGlobalScrollSync = () => {
  const context = useContext(ScrollSyncContext);
  if (!context)
    throw new Error(
      'useGlobalScrollSync must be used within ScrollSyncProvider',
    );
  return context;
};
