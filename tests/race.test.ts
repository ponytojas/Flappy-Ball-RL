import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, WORLD } from '../src/engine/config';
import { createCourse, gapCentre, gapVelocity } from '../src/engine/course';
import { forward, HIDDEN_COUNT, randomGenome, WEIGHT_COUNT } from '../src/engine/network';
import { Race } from '../src/engine/race';
import { hashSeed, Rng } from '../src/engine/rng';

const { world } = DEFAULT_SETTINGS;
const centred = new Float32Array(3).fill(WORLD.height / 2);

/** Place a single human pilot level with the trailing edge of the first pipe. */
function atTrailingEdge(overlap: number) {
  const race = new Race(world, centred, [null]);
  race.scrollX =
    WORLD.firstPipeX +
    WORLD.pipeWidth -
    WORLD.ballX +
    WORLD.ballRadius -
    overlap -
    world.scrollSpeed;
  race.y[0] = WORLD.height / 2 + world.gap / 2;
  return race;
}

describe('race', () => {
  it('sets the velocity on a jump instead of adding to it', () => {
    const race = new Race(world, centred, [null]);
    race.vy[0] = 9;
    race.step(true);
    expect(race.vy[0]).toBe(-world.jump);
  });

  it('caps the fall speed', () => {
    const race = new Race(world, centred, [null]);
    race.vy[0] = WORLD.maxFallSpeed;
    race.step();
    expect(race.vy[0]).toBe(WORLD.maxFallSpeed);
  });

  it('collides while any part of the ball overlaps the pipe', () => {
    const touching = atTrailingEdge(1);
    touching.step();
    expect(touching.alive[0]).toBe(0);

    const clear = atTrailingEdge(-1);
    clear.step();
    expect(clear.alive[0]).toBe(1);
    expect(clear.pipes[0]).toBe(1);
  });

  it('kills a pilot that reaches the floor', () => {
    const race = new Race(world, centred, [null]).run();
    expect(race.alive[0]).toBe(0);
    expect(race.pipes[0]).toBe(0);
  });

  it('never lets partial credit outweigh a pipe', () => {
    const rng = new Rng(5);
    const pilots = Array.from({ length: 200 }, () => randomGenome(rng));
    const race = new Race(world, createCourse(1, 10, world), pilots).run();
    race.fitness.forEach((fitness, i) => expect(Math.floor(fitness)).toBe(race.pipes[i]));
  });

  it('gives a human and a network the same course and physics', () => {
    const neverJumps = new Float32Array(WEIGHT_COUNT).fill(0);
    const race = new Race(world, centred, [neverJumps, null]);
    for (let i = 0; i < 10; i++) race.step();
    expect(race.y[0]).toBe(race.y[1]);
  });
});

describe('moving gaps', () => {
  const moving = { ...world, sway: 60 };

  it('swing around their centre and stay inside the course', () => {
    const course = createCourse(4, 50, moving);
    for (let tick = 0; tick < WORLD.swayPeriod; tick++) {
      for (let i = 0; i < course.length; i++) {
        const centre = gapCentre(course, i, tick, moving);
        expect(centre - moving.gap / 2).toBeGreaterThan(0);
        expect(centre + moving.gap / 2).toBeLessThan(WORLD.height);
      }
    }
  });

  it('report the speed at which they move', () => {
    const measured = gapCentre(centred, 1, 11, moving) - gapCentre(centred, 1, 10, moving);
    expect(gapVelocity(1, 10.5, moving)).toBeCloseTo(measured, 2);
  });
});

it('remembers when each pilot crashed', () => {
  const race = new Race(world, centred, [null]).run();
  expect(race.crashTick[0]).toBe(race.tick);
});

describe('course', () => {
  it('is reproducible and keeps every gap away from the edges', () => {
    const course = createCourse(9, 500, world);
    expect(createCourse(9, 500, world)).toEqual(course);
    const limit = world.gap / 2 + WORLD.edgeMargin;
    expect(Math.min(...course)).toBeGreaterThanOrEqual(limit);
    expect(Math.max(...course)).toBeLessThanOrEqual(WORLD.height - limit);
  });

  it('gets different seeds for nearby generations and courses', () => {
    const seeds = [1, 2, 3].flatMap((a) => [1, 2, 3].map((b) => hashSeed(42, a, b)));
    expect(new Set(seeds).size).toBe(9);
  });
});

it('runs the network layout documented in Genome', () => {
  const genome = new Float32Array(WEIGHT_COUNT);
  genome[0] = 1; // first input -> first hidden neuron
  genome[5] = 0.5; // bias of the first hidden neuron
  genome[24] = 2; // first hidden neuron -> output
  genome[28] = -1; // output bias
  const hidden = new Float64Array(HIDDEN_COUNT);
  const output = forward(genome, Float64Array.of(0.25, 9, 9, 9, 9), hidden);
  expect(hidden[0]).toBeCloseTo(Math.tanh(0.75));
  expect(output).toBeCloseTo(2 * Math.tanh(0.75) - 1);
});
