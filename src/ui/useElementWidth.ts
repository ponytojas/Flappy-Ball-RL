import { type RefObject, useEffect, useRef, useState } from 'react';

/** Track the width of an element, for drawings that are laid out in real pixels. */
export function useElementWidth<T extends HTMLElement>(
  initial: number,
): [ref: RefObject<T | null>, width: number] {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(initial);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}
