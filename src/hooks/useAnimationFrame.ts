import { useEffect, useRef, useCallback } from 'react';

/**
 * Hook for managing requestAnimationFrame loop with pause/resume functionality
 */
export function useAnimationFrame(
  callback: () => void,
  isRunning: boolean
): {
  start: () => void;
  stop: () => void;
  toggle: () => void;
} {
  const requestRef = useRef<number | undefined>(undefined);
  const previousTimeRef = useRef<number | undefined>(undefined);
  const isRunningRef = useRef(isRunning);

  // Update running state
  useEffect(() => {
    isRunningRef.current = isRunning;
  }, [isRunning]);

  const animate = useCallback((time: number) => {
    if (previousTimeRef.current !== undefined && isRunningRef.current) {
      callback();
    }
    previousTimeRef.current = time;
    
    if (isRunningRef.current) {
      requestRef.current = requestAnimationFrame(animate);
    }
  }, [callback]);

  const start = useCallback(() => {
    if (!requestRef.current) {
      requestRef.current = requestAnimationFrame(animate);
    }
  }, [animate]);

  const stop = useCallback(() => {
    if (requestRef.current) {
      cancelAnimationFrame(requestRef.current);
      requestRef.current = undefined;
      previousTimeRef.current = undefined;
    }
  }, []);

  const toggle = useCallback(() => {
    if (isRunningRef.current) {
      stop();
    } else {
      start();
    }
  }, [start, stop]);

  // Auto-start/stop based on isRunning prop
  useEffect(() => {
    if (isRunning) {
      start();
    } else {
      stop();
    }
    
    return stop; // Cleanup on unmount
  }, [isRunning, start, stop]);

  return { start, stop, toggle };
}
