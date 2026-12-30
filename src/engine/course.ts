import { WORLD, type World } from './config';
import { Rng } from './rng';

/** A course is the resting height of each gap. Pipe positions follow from the spacing. */
export type Course = Float32Array;

export function createCourse(seed: number, pipes: number, world: World): Course {
  const rng = new Rng(seed);
  const lowest = world.gap / 2 + Math.max(WORLD.edgeMargin, world.sway + 10);
  const range = WORLD.height - 2 * lowest;
  return Float32Array.from({ length: pipes }, () => lowest + rng.next() * range);
}

/** Left edge of a pipe on screen after scrolling. */
export function pipeX(index: number, scrollX: number, world: World): number {
  return WORLD.firstPipeX + index * world.spacing - scrollX;
}

const SWAY_RATE = (2 * Math.PI) / WORLD.swayPeriod;
/** Offset between neighbouring gaps, so they do not all move together. */
const SWAY_PHASE = 2.4;

/** Centre of a gap at a given tick. */
export function gapCentre(course: Course, index: number, tick: number, world: World): number {
  if (world.sway === 0) return course[index];
  return course[index] + world.sway * Math.sin(SWAY_RATE * tick + index * SWAY_PHASE);
}

/** Vertical speed of a gap in units per tick. */
export function gapVelocity(index: number, tick: number, world: World): number {
  if (world.sway === 0) return 0;
  return world.sway * SWAY_RATE * Math.cos(SWAY_RATE * tick + index * SWAY_PHASE);
}
