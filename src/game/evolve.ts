import type { Genome, Agent, FitnessResult, EvolutionConfig, GenerationResult } from './types';
import { randomGenome, cloneGenome } from './nn';
import { createRNG } from './rng';
import { clamp } from '../lib/clamp';
import { runEvolutionAlgorithm, type AlgorithmConfig, type AlgorithmState } from './algorithms';

/**
 * Initialize a population of agents with random genomes
 */
export function initPopulation(size: number, seed: number): Genome[] {
  const rng = createRNG(seed);
  const population: Genome[] = [];
  
  for (let i = 0; i < size; i++) {
    const genomeSeed = rng.nextInt(0, 1000000);
    population.push(randomGenome(genomeSeed));
  }
  
  return population;
}

/**
 * Create agents from genomes with initial physics state
 */
export function createAgentsFromGenomes(
  genomes: readonly Genome[],
  startY: number
): Agent[] {
  return genomes.map((genome, index) => ({
    id: index,
    y: startY,
    vy: 0,
    isAlive: true,
    fitness: 0,
    genome,
  }));
}

/**
 * Evaluate population fitness and return sorted results
 */
export function evaluatePopulation(
  agents: readonly Agent[]
): FitnessResult[] {
  const results = agents.map(agent => ({
    agentId: agent.id,
    fitness: agent.fitness,
    distanceTraveled: agent.fitness, // In our case, fitness = distance
    survivalTicks: Math.floor(agent.fitness / 2), // Approximate ticks based on scroll speed
  }));
  
  // Sort by fitness descending
  return results.sort((a, b) => b.fitness - a.fitness);
}

/**
 * Perform selection and mutation to create next generation (improved version)
 */
export function selectAndMutateImproved(
  population: readonly Genome[],
  fitnessResults: readonly FitnessResult[],
  config: EvolutionConfig,
  generationSeed: number,
  algorithmState?: AlgorithmState
): { newPopulation: Genome[]; bestGenome: Genome; avgFitness: number; newAlgorithmState: AlgorithmState } {
  const algorithmConfig: AlgorithmConfig = {
    ...config,
    algorithm: config.algorithm,
    crossoverRate: config.crossoverRate,
    tournamentSize: config.tournamentSize,
    f: config.f,
    cr: config.cr,
    c1: config.c1,
    c2: config.c2,
    w: config.w,
    adaptiveMutation: config.adaptiveMutation,
  };
  
  const result = runEvolutionAlgorithm(
    population,
    fitnessResults,
    algorithmConfig,
    generationSeed,
    algorithmState
  );
  
  return {
    newPopulation: result.newPopulation,
    bestGenome: result.bestGenome,
    avgFitness: result.avgFitness,
    newAlgorithmState: result.newState,
  };
}

/**
 * Perform selection and mutation to create next generation (original version for compatibility)
 */
export function selectAndMutate(
  population: readonly Genome[],
  fitnessResults: readonly FitnessResult[],
  config: EvolutionConfig,
  generationSeed: number
): { newPopulation: Genome[]; bestGenome: Genome; avgFitness: number } {
  const rng = createRNG(generationSeed);
  const newPopulation: Genome[] = [];
  
  // Sort genomes by fitness
  const sortedIndices = fitnessResults
    .map((result, index) => ({ index, fitness: result.fitness }))
    .sort((a, b) => b.fitness - a.fitness)
    .map(item => item.index);
  
  const sortedGenomes = sortedIndices.map(i => population[i]);
  const bestGenome = sortedGenomes[0];
  const avgFitness = fitnessResults.reduce((sum, r) => sum + r.fitness, 0) / fitnessResults.length;
  
  // Keep elites unchanged
  const eliteCount = Math.min(config.eliteCount, sortedGenomes.length);
  for (let i = 0; i < eliteCount; i++) {
    newPopulation.push(cloneGenome(sortedGenomes[i]));
  }
  
  // Fill rest of population with mutated offspring
  const remainingSlots = config.populationSize - eliteCount;
  const injectRandomCount = Math.floor(remainingSlots * config.injectRandomPercent);
  const mutationCount = remainingSlots - injectRandomCount;
  
  // Add mutated offspring
  for (let i = 0; i < mutationCount; i++) {
    // Select parent using rank-based selection
    const parentIndex = selectParentRankBased(rng, eliteCount);
    const parent = sortedGenomes[parentIndex];
    const mutated = mutateGenome(parent, config, rng);
    newPopulation.push(mutated);
  }
  
  // Inject completely random genomes for diversity
  for (let i = 0; i < injectRandomCount; i++) {
    const randomSeed = rng.nextInt(0, 1000000);
    newPopulation.push(randomGenome(randomSeed));
  }
  
  return { newPopulation, bestGenome, avgFitness };
}

/**
 * Select parent using rank-based selection (higher rank = higher selection probability)
 */
function selectParentRankBased(rng: ReturnType<typeof createRNG>, eliteCount: number): number {
  // Use exponential distribution favoring top performers
  const rank = Math.floor(-Math.log(rng.next()) * eliteCount / 3);
  return clamp(rank, 0, eliteCount - 1);
}

/**
 * Mutate a genome by adding Gaussian noise to weights
 */
function mutateGenome(
  parent: Genome,
  config: EvolutionConfig,
  rng: ReturnType<typeof createRNG>
): Genome {
  const newWeights = new Float32Array(parent.weights.length);
  
  for (let i = 0; i < parent.weights.length; i++) {
    if (rng.next() < 0.02) {
      // 2% chance to reset weight completely (reduced from 5%)
      newWeights[i] = rng.nextGaussian(0, 0.8);
    } else if (rng.next() < 0.1) {
      // 10% chance for large mutation
      const noise = rng.nextGaussian(0, config.mutationSigma * 2);
      newWeights[i] = clamp(parent.weights[i] + noise, -3, 3);
    } else {
      // Regular small mutation
      const noise = rng.nextGaussian(0, config.mutationSigma);
      newWeights[i] = clamp(parent.weights[i] + noise, -3, 3);
    }
  }
  
  return {
    weights: newWeights,
    seed: rng.nextInt(0, 1000000),
  };
}

/**
 * Update mutation sigma with decay
 */
export function updateMutationSigma(currentSigma: number, config: EvolutionConfig): number {
  return Math.max(
    config.sigmaMin,
    currentSigma * config.sigmaDecay
  );
}

/**
 * Find the best genome from a population based on fitness results
 */
export function findBestGenome(
  population: readonly Genome[],
  fitnessResults: readonly FitnessResult[]
): { genome: Genome; fitness: number } {
  if (fitnessResults.length === 0) {
    throw new Error('Cannot find best genome from empty fitness results');
  }
  
  const bestResult = fitnessResults.reduce((best, current) => 
    current.fitness > best.fitness ? current : best
  );
  
  return {
    genome: population[bestResult.agentId],
    fitness: bestResult.fitness,
  };
}

/**
 * Create a generation result summary
 */
export function createGenerationResult(
  generation: number,
  fitnessResults: readonly FitnessResult[],
  bestGenome: Genome,
  aliveCount: number
): GenerationResult {
  const bestFitness = Math.max(...fitnessResults.map(r => r.fitness));
  const avgFitness = fitnessResults.reduce((sum, r) => sum + r.fitness, 0) / fitnessResults.length;
  
  return {
    generation,
    bestFitness,
    averageFitness: avgFitness,
    aliveCount,
    bestGenome,
  };
}
