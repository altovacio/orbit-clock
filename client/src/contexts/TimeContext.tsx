import React, { createContext, useContext, useRef, useEffect, useCallback, useSyncExternalStore } from 'react';

type TimeContextType = {
  /** Current elapsed time in ms — reads from a ref, no re-render cost */
  getElapsedTime: () => number;
  /** Subscribe to time ticks (called every rAF). Returns unsubscribe fn. */
  subscribe: (callback: (elapsed: number) => void) => () => void;
  isRunning: boolean;
  startTime: () => void;
  stopTime: () => void;
  resetTime: () => void;
  toggleRunning: () => void;
  /**
   * Elapsed time that updates at ~4 Hz for UI display (timers, counters).
   * Use getElapsedTime() inside rAF loops for smooth animation instead.
   */
  displayTime: number;
};

const TimeContext = createContext<TimeContextType | null>(null);

export function TimeProvider({ children }: { children: React.ReactNode }) {
  const animationRef = useRef<number>();
  const lastTimeRef = useRef<number>(performance.now());
  const accumulatedTimeRef = useRef<number>(0);
  const isRunningRef = useRef<boolean>(true);
  const subscribersRef = useRef<Set<(elapsed: number) => void>>(new Set());

  // For useSyncExternalStore — drives React re-renders only for isRunning
  const isRunningVersionRef = useRef(0);
  const isRunningListenersRef = useRef<Set<() => void>>(new Set());

  // Throttled display time (updates ~4 Hz for UI counters)
  const displayTimeRef = useRef(0);
  const displayTimeVersionRef = useRef(0);
  const displayTimeListenersRef = useRef<Set<() => void>>(new Set());
  const lastDisplayUpdateRef = useRef(0);

  const getElapsedTime = useCallback(() => accumulatedTimeRef.current, []);

  const subscribe = useCallback((callback: (elapsed: number) => void) => {
    subscribersRef.current.add(callback);
    return () => { subscribersRef.current.delete(callback); };
  }, []);

  // Animation loop — runs once, drives everything
  useEffect(() => {
    const animate = (time: number) => {
      if (isRunningRef.current) {
        const delta = time - lastTimeRef.current;
        accumulatedTimeRef.current += delta;

        // Notify all subscribers (animation consumers) — no React re-render
        const elapsed = accumulatedTimeRef.current;
        subscribersRef.current.forEach(cb => cb(elapsed));

        // Throttled display update for UI (~4 Hz)
        if (time - lastDisplayUpdateRef.current > 250) {
          lastDisplayUpdateRef.current = time;
          displayTimeRef.current = elapsed;
          displayTimeVersionRef.current++;
          displayTimeListenersRef.current.forEach(cb => cb());
        }
      }
      lastTimeRef.current = time;
      animationRef.current = requestAnimationFrame(animate);
    };
    animationRef.current = requestAnimationFrame(animate);
    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, []);

  const notifyRunningChange = useCallback(() => {
    isRunningVersionRef.current++;
    isRunningListenersRef.current.forEach(cb => cb());
  }, []);

  const startTime = useCallback(() => {
    isRunningRef.current = true;
    lastTimeRef.current = performance.now();
    notifyRunningChange();
  }, [notifyRunningChange]);

  const stopTime = useCallback(() => {
    isRunningRef.current = false;
    notifyRunningChange();
  }, [notifyRunningChange]);

  const resetTime = useCallback(() => {
    if (accumulatedTimeRef.current > 0) {
      accumulatedTimeRef.current = 0;
      displayTimeRef.current = 0;
      displayTimeVersionRef.current++;
      displayTimeListenersRef.current.forEach(cb => cb());
    }
  }, []);

  const toggleRunning = useCallback(() => {
    isRunningRef.current = !isRunningRef.current;
    if (isRunningRef.current) lastTimeRef.current = performance.now();
    notifyRunningChange();
  }, [notifyRunningChange]);

  // useSyncExternalStore for isRunning (re-renders only when toggled)
  const isRunning = useSyncExternalStore(
    useCallback((cb: () => void) => {
      isRunningListenersRef.current.add(cb);
      return () => { isRunningListenersRef.current.delete(cb); };
    }, []),
    useCallback(() => isRunningRef.current, [])
  );

  // useSyncExternalStore for throttled display time
  const displayTime = useSyncExternalStore(
    useCallback((cb: () => void) => {
      displayTimeListenersRef.current.add(cb);
      return () => { displayTimeListenersRef.current.delete(cb); };
    }, []),
    useCallback(() => displayTimeRef.current, [])
  );

  const value = React.useMemo<TimeContextType>(() => ({
    getElapsedTime,
    subscribe,
    isRunning,
    startTime,
    stopTime,
    resetTime,
    toggleRunning,
    displayTime,
  }), [getElapsedTime, subscribe, isRunning, startTime, stopTime, resetTime, toggleRunning, displayTime]);

  return (
    <TimeContext.Provider value={value}>
      {children}
    </TimeContext.Provider>
  );
}

export function useTime() {
  const context = useContext(TimeContext);
  if (!context) {
    // Return default values instead of throwing during initial load
    return {
      getElapsedTime: () => 0,
      subscribe: () => () => {},
      isRunning: false,
      startTime: () => {},
      stopTime: () => {},
      resetTime: () => {},
      toggleRunning: () => {},
      displayTime: 0,
      /** @deprecated Use getElapsedTime() for animation, displayTime for UI */
      elapsedTime: 0,
    };
  }
  return {
    ...context,
    /** @deprecated Use getElapsedTime() for animation, displayTime for UI */
    elapsedTime: context.displayTime,
  };
}
