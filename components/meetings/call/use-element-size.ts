"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";

/**
 * Content-box size of an element (callback ref). Measured again after every render, so a layout
 * change made by that render is settled before it paints; a ResizeObserver covers the rest.
 */
export function useElementSize<T extends HTMLElement>() {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const element = useRef<T | null>(null);
  const measure = useCallback(() => {
    if (!element.current) return;
    const { width, height } = element.current.getBoundingClientRect();
    setSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
  }, []);
  const ref = useCallback(
    (el: T | null) => {
      element.current = el;
      if (!el) return;
      measure();
      const observer = new ResizeObserver(measure);
      observer.observe(el);
      return () => {
        observer.disconnect();
        element.current = null;
      };
    },
    [measure]
  );
  useLayoutEffect(measure);
  return [ref, size] as const;
}
