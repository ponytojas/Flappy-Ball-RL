import { type Genome, HIDDEN_COUNT, INPUT_COUNT } from '../engine/network';

export interface NodeInfo {
  readonly layer: 'input' | 'hidden' | 'output';
  /** Position within its layer. */
  readonly index: number;
  readonly name: string;
  readonly meaning: string;
}

const INPUTS: readonly [name: string, meaning: string][] = [
  ['Height to gap', 'Where the centre of the gap is. Above zero means it is lower than the agent.'],
  ['Fall speed', 'Above zero while falling, below zero while rising.'],
  ['Distance to pipe', 'One is far away. Zero means the pipe has reached the agent.'],
  ['Own height', 'Minus one at the ceiling, one at the floor.'],
  ['Gap speed', 'Above zero while the gap moves down. Always zero when the pipes stand still.'],
];

/** Inputs, then hidden neurons, then the output. Edges and signals use these positions. */
export const NODES: readonly NodeInfo[] = [
  ...INPUTS.map(([name, meaning], index) => ({ layer: 'input', index, name, meaning }) as const),
  ...Array.from(
    { length: HIDDEN_COUNT },
    (_, index) =>
      ({
        layer: 'hidden',
        index,
        name: `Neuron ${index + 1}`,
        meaning: 'Adds up what it receives and squeezes the total between −1 and 1.',
      }) as const,
  ),
  { layer: 'output', index: 0, name: 'Decision', meaning: 'Above zero, the agent jumps.' },
];

export const OUTPUT_NODE = NODES.length - 1;

export interface Edge {
  readonly from: number;
  readonly to: number;
  /** Position of its weight in the genome. */
  readonly weight: number;
}

export const EDGES: readonly Edge[] = [
  ...Array.from({ length: HIDDEN_COUNT * INPUT_COUNT }, (_, k) => {
    const h = Math.floor(k / INPUT_COUNT);
    const from = k % INPUT_COUNT;
    return { from, to: INPUT_COUNT + h, weight: h * (INPUT_COUNT + 1) + from };
  }),
  ...Array.from({ length: HIDDEN_COUNT }, (_, h) => ({
    from: INPUT_COUNT + h,
    to: OUTPUT_NODE,
    weight: HIDDEN_COUNT * (INPUT_COUNT + 1) + h,
  })),
];

/** Bias of a hidden neuron or the output. Inputs have none. */
export function biasOf(genome: Genome, node: number): number {
  const { layer, index } = NODES[node];
  if (layer === 'input') return 0;
  if (layer === 'output') return genome[genome.length - 1];
  return genome[index * (INPUT_COUNT + 1) + INPUT_COUNT];
}

/** One moment of a network at work. */
export interface Sample {
  readonly genome: Genome;
  /** Value of every node, in the order of NODES. The output is the raw sum. */
  readonly values: readonly number[];
}

export const contribution = ({ genome, values }: Sample, edge: Edge): number =>
  values[edge.from] * genome[edge.weight];
