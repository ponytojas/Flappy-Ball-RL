import type { Rng } from './rng';

/** Weights of a 5-4-1 network: for each neuron, its input weights followed by its bias. */
export type Genome = Float32Array;

export const INPUT_COUNT = 5;
export const HIDDEN_COUNT = 4;
export const WEIGHT_COUNT = (INPUT_COUNT + 1) * HIDDEN_COUNT + HIDDEN_COUNT + 1;
export const WEIGHT_LIMIT = 8;

export function randomGenome(rng: Rng): Genome {
  return Float32Array.from({ length: WEIGHT_COUNT }, () => rng.gaussian());
}

/**
 * Run the network. Writes the hidden activations into `hidden` and returns the raw output.
 * The agent jumps when the output is above zero.
 */
export function forward(genome: Genome, inputs: Float64Array, hidden: Float64Array): number {
  let k = 0;
  for (let h = 0; h < HIDDEN_COUNT; h++) {
    let sum = 0;
    for (let i = 0; i < INPUT_COUNT; i++) sum += genome[k++] * inputs[i];
    hidden[h] = Math.tanh(sum + genome[k++]);
  }
  let output = 0;
  for (let h = 0; h < HIDDEN_COUNT; h++) output += genome[k++] * hidden[h];
  return output + genome[k];
}

/** Copy genomes into one array that can be transferred between threads. */
export function packGenomes(genomes: readonly Genome[]): Float32Array<ArrayBuffer> {
  const packed = new Float32Array(genomes.length * WEIGHT_COUNT);
  genomes.forEach((genome, i) => packed.set(genome, i * WEIGHT_COUNT));
  return packed;
}

/** Views into a packed array, without copying. */
export function unpackGenomes(packed: Float32Array): Genome[] {
  return Array.from({ length: packed.length / WEIGHT_COUNT }, (_, i) =>
    packed.subarray(i * WEIGHT_COUNT, (i + 1) * WEIGHT_COUNT),
  );
}
