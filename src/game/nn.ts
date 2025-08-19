import type { Genome, NetworkArchitecture } from './types';
import { NETWORK_ARCHITECTURE } from './config';
import { createRNG } from './rng';
import { clamp } from '../lib/clamp';

/**
 * Calculate total number of weights needed for the network
 */
function calculateWeightCount(arch: NetworkArchitecture): number {
  const layers = [arch.inputSize, ...arch.hiddenSizes, arch.outputSize];
  let totalWeights = 0;
  
  for (let i = 0; i < layers.length - 1; i++) {
    // Weights + biases for each layer
    totalWeights += (layers[i] + 1) * layers[i + 1];
  }
  
  return totalWeights;
}

/**
 * Generate a random genome with weights initialized from normal distribution
 */
export function randomGenome(seed: number): Genome {
  const rng = createRNG(seed);
  const weightCount = calculateWeightCount(NETWORK_ARCHITECTURE);
  const weights = new Float32Array(weightCount);
  
  for (let i = 0; i < weightCount; i++) {
    weights[i] = rng.nextGaussian(0, 0.5);
  }
  
  return { weights, seed };
}

/**
 * Apply activation functions
 */
function tanh(x: number): number {
  return Math.tanh(x);
}

function sigmoid(x: number): number {
  return 1 / (1 + Math.exp(-clamp(x, -500, 500))); // Prevent overflow
}

/**
 * Forward pass through the neural network
 * @param genome The genome containing weights
 * @param inputs Array of 6 normalized input values
 * @returns Probability of jumping (0-1)
 */
export function forward(genome: Genome, inputs: readonly number[]): number {
  if (inputs.length !== NETWORK_ARCHITECTURE.inputSize) {
    throw new Error(`Expected ${NETWORK_ARCHITECTURE.inputSize} inputs, got ${inputs.length}`);
  }

  const { weights } = genome;
  const layers = [NETWORK_ARCHITECTURE.inputSize, ...NETWORK_ARCHITECTURE.hiddenSizes, NETWORK_ARCHITECTURE.outputSize];
  
  let activations = [...inputs];
  let weightIndex = 0;
  
  // Process each layer
  for (let layerIdx = 0; layerIdx < layers.length - 1; layerIdx++) {
    const inputSize = layers[layerIdx];
    const outputSize = layers[layerIdx + 1];
    const newActivations: number[] = [];
    
    // Calculate each neuron in the current layer
    for (let outputIdx = 0; outputIdx < outputSize; outputIdx++) {
      let sum = 0;
      
      // Add weighted inputs
      for (let inputIdx = 0; inputIdx < inputSize; inputIdx++) {
        sum += activations[inputIdx] * weights[weightIndex++];
      }
      
      // Add bias
      sum += weights[weightIndex++];
      
      // Apply activation function
      const isOutputLayer = layerIdx === layers.length - 2;
      const activated = isOutputLayer ? sigmoid(sum) : tanh(sum);
      newActivations.push(activated);
    }
    
    activations = newActivations;
  }
  
  return activations[0];
}

/**
 * Decode genome weights into layer matrices for inspection/debugging
 */
export function decodeGenome(genome: Genome): {
  layers: Array<{ weights: number[][]; biases: number[] }>;
} {
  const { weights } = genome;
  const layers = [NETWORK_ARCHITECTURE.inputSize, ...NETWORK_ARCHITECTURE.hiddenSizes, NETWORK_ARCHITECTURE.outputSize];
  const result: Array<{ weights: number[][]; biases: number[] }> = [];
  
  let weightIndex = 0;
  
  for (let layerIdx = 0; layerIdx < layers.length - 1; layerIdx++) {
    const inputSize = layers[layerIdx];
    const outputSize = layers[layerIdx + 1];
    
    const layerWeights: number[][] = [];
    const layerBiases: number[] = [];
    
    for (let outputIdx = 0; outputIdx < outputSize; outputIdx++) {
      const neuronWeights: number[] = [];
      
      for (let inputIdx = 0; inputIdx < inputSize; inputIdx++) {
        neuronWeights.push(weights[weightIndex++]);
      }
      
      layerWeights.push(neuronWeights);
      layerBiases.push(weights[weightIndex++]);
    }
    
    result.push({ weights: layerWeights, biases: layerBiases });
  }
  
  return { layers: result };
}

/**
 * Create a genome from decoded layer structure (inverse of decodeGenome)
 */
export function encodeGenome(layers: Array<{ weights: number[][]; biases: number[] }>, seed: number): Genome {
  const flatWeights: number[] = [];
  
  for (const layer of layers) {
    for (let i = 0; i < layer.weights.length; i++) {
      flatWeights.push(...layer.weights[i]);
      flatWeights.push(layer.biases[i]);
    }
  }
  
  return {
    weights: new Float32Array(flatWeights),
    seed,
  };
}

/**
 * Clone a genome with optional weight modifications
 */
export function cloneGenome(genome: Genome, newSeed?: number): Genome {
  return {
    weights: new Float32Array(genome.weights),
    seed: newSeed ?? genome.seed,
  };
}

/**
 * Get the expected weight count for validation
 */
export function getExpectedWeightCount(): number {
  return calculateWeightCount(NETWORK_ARCHITECTURE);
}
