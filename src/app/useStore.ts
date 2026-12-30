import { createContext, useContext, useEffect, useRef, useSyncExternalStore } from 'react';
import type { Snapshot, Store } from './store';

const PUBLISH_INTERVAL_MS = 100;

type FrameListener = () => void;

/** Drives the store with requestAnimationFrame and lets views draw after every frame. */
export class Loop {
  readonly store: Store;
  readonly #listeners = new Set<FrameListener>();
  #frame = 0;
  #previous = 0;
  #published = 0;

  constructor(store: Store) {
    this.store = store;
  }

  start(): () => void {
    this.#previous = performance.now();
    this.#frame = requestAnimationFrame(this.#run);
    return () => cancelAnimationFrame(this.#frame);
  }

  onFrame(listener: FrameListener): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  #run = (now: number) => {
    const advanced = this.store.advance(now - this.#previous);
    this.#previous = now;
    for (const listener of this.#listeners) listener();
    if (advanced && now - this.#published >= PUBLISH_INTERVAL_MS) {
      this.#published = now;
      this.store.publish();
    }
    this.#frame = requestAnimationFrame(this.#run);
  };
}

export const LoopContext = createContext<Loop | null>(null);

export function useLoop(): Loop {
  const loop = useContext(LoopContext);
  if (!loop) throw new Error('useLoop needs a LoopContext provider');
  return loop;
}

export function useSnapshot(): Snapshot {
  const { store } = useLoop();
  return useSyncExternalStore(store.subscribe, store.getSnapshot);
}

/** Run `draw` after every simulated frame, always with its latest closure. */
export function useFrame(draw: FrameListener): void {
  const loop = useLoop();
  const latest = useRef(draw);
  useEffect(() => {
    latest.current = draw;
  });
  useEffect(() => loop.onFrame(() => latest.current()), [loop]);
}
