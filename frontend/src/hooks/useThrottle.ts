'use client';
import { useEffect, useRef } from 'react';

/**
 * Calls `fn` on every animation frame while the component is mounted.
 * Cleans up the RAF loop on unmount.
 */
export function useAnimationFrame(fn: (dt: number) => void) {
  const rafRef   = useRef<number>(0);
  const prevRef  = useRef<number>(0);
  const fnRef    = useRef(fn);
  fnRef.current  = fn;

  useEffect(() => {
    const loop = (now: number) => {
      const dt = now - (prevRef.current || now);
      prevRef.current = now;
      fnRef.current(dt);
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, []);
}
