import { WORLD, type World } from './config';
import { type Course, gapCentre, gapVelocity, pipeX } from './course';
import { forward, type Genome, HIDDEN_COUNT, INPUT_COUNT } from './network';

/** A pilot is a network, or null for a human whose jumps are passed to `step`. */
export type Pilot = Genome | null;

/** Scale a situation into the five network inputs. */
export function writeInputs(
  out: Float64Array,
  y: number,
  fallSpeed: number,
  distance: number,
  gapY: number,
  gapSpeed: number,
): void {
  const half = WORLD.height / 2;
  out[0] = (gapY - y) / half;
  out[1] = fallSpeed / WORLD.maxFallSpeed;
  out[2] = Math.min(distance, 300) / 300;
  out[3] = y / half - 1;
  out[4] = gapSpeed / 2;
}

/**
 * Many pilots flying the same course in lockstep. Everyone alive shares the same
 * horizontal position, so only the vertical state is kept per pilot.
 */
export class Race {
  readonly world: World;
  readonly course: Course;
  readonly pilots: readonly Pilot[];
  readonly y: Float64Array;
  readonly vy: Float64Array;
  readonly alive: Uint8Array;
  /** Pipes cleared by each pilot. */
  readonly pipes: Uint16Array;
  /** Pipes cleared plus partial credit below 1, so one more pipe always wins. */
  readonly fitness: Float64Array;
  /** Tick at which each pilot crashed. Meaningful only when it is not alive. */
  readonly crashTick: Uint32Array;
  aliveCount: number;
  tick = 0;
  scrollX = 0;
  nextPipe = 0;
  finished = false;
  /** Centre and vertical speed of the next gap right now. */
  gapY: number;
  gapSpeed: number;

  readonly #inputs = new Float64Array(INPUT_COUNT);
  readonly #hidden = new Float64Array(HIDDEN_COUNT);

  constructor(world: World, course: Course, pilots: readonly Pilot[]) {
    const count = pilots.length;
    this.world = world;
    this.course = course;
    this.pilots = pilots;
    this.y = new Float64Array(count).fill(WORLD.height / 2);
    this.vy = new Float64Array(count);
    this.alive = new Uint8Array(count).fill(1);
    this.pipes = new Uint16Array(count);
    this.fitness = new Float64Array(count);
    this.crashTick = new Uint32Array(count);
    this.aliveCount = count;
    this.gapY = gapCentre(course, 0, 0, world);
    this.gapSpeed = gapVelocity(0, 0, world);
  }

  /** What a pilot's network sees, each value scaled to roughly [-1, 1]. */
  readInputs(pilot: number, out: Float64Array): void {
    const distance = pipeX(this.nextPipe, this.scrollX, this.world) - WORLD.ballX;
    writeInputs(out, this.y[pilot], this.vy[pilot], distance, this.gapY, this.gapSpeed);
  }

  step(humanJumps = false): void {
    if (this.finished) return;
    const { world, course, y, vy, alive } = this;
    this.tick++;
    this.scrollX += world.scrollSpeed;

    // A pipe is cleared once its trailing edge is behind the whole ball.
    const trailing = pipeX(this.nextPipe, this.scrollX, world) + WORLD.pipeWidth;
    if (trailing < WORLD.ballX - WORLD.ballRadius) {
      this.nextPipe++;
      for (let i = 0; i < alive.length; i++) {
        if (alive[i]) this.pipes[i] = this.fitness[i] = this.nextPipe;
      }
      if (this.nextPipe >= course.length) {
        this.finished = true;
        return;
      }
    }

    const radius = WORLD.ballRadius;
    const distance = pipeX(this.nextPipe, this.scrollX, world) - WORLD.ballX;
    const insidePipe = distance < radius && distance + WORLD.pipeWidth > -radius;
    this.gapY = gapCentre(course, this.nextPipe, this.tick, world);
    this.gapSpeed = gapVelocity(this.nextPipe, this.tick, world);
    const { gapY } = this;
    const clearance = world.gap / 2 - radius;

    for (let i = 0; i < alive.length; i++) {
      if (!alive[i]) continue;
      const pilot = this.pilots[i];
      let jumps = humanJumps;
      if (pilot) {
        this.readInputs(i, this.#inputs);
        jumps = forward(pilot, this.#inputs, this.#hidden) > 0;
      }
      vy[i] = jumps ? -world.jump : Math.min(WORLD.maxFallSpeed, vy[i] + world.gravity);
      y[i] += vy[i];

      const hitEdge = y[i] <= radius || y[i] >= WORLD.height - radius;
      const hitPipe = insidePipe && Math.abs(y[i] - gapY) > clearance;
      if (hitEdge || hitPipe) this.#kill(i, distance);
    }
    if (this.aliveCount === 0) this.finished = true;
  }

  #kill(pilot: number, distance: number): void {
    const segment =
      this.nextPipe === 0
        ? WORLD.firstPipeX - WORLD.ballX + WORLD.pipeWidth + WORLD.ballRadius
        : this.world.spacing;
    const remaining = (distance + WORLD.pipeWidth + WORLD.ballRadius) / segment;
    const progress = 1 - Math.min(1, Math.max(0, remaining));
    const miss = Math.min(1, Math.abs(this.y[pilot] - this.gapY) / WORLD.height);
    this.fitness[pilot] = this.nextPipe + progress * (0.5 + 0.4 * (1 - miss));
    this.alive[pilot] = 0;
    this.crashTick[pilot] = this.tick;
    this.aliveCount--;
  }

  run(): this {
    while (!this.finished) this.step();
    return this;
  }
}
