import type { Genome, FitnessResult, EvolutionConfig } from './types';
import { cloneGenome, randomGenome } from './nn';
import { createRNG } from './rng';
import { clamp } from '../lib/clamp';

export type EvolutionAlgorithm = 
  | 'genetic-algorithm'
  | 'evolution-strategy'
  | 'differential-evolution'
  | 'particle-swarm'
  | 'cma-es';

export interface AlgorithmConfig extends EvolutionConfig {
  algorithm: EvolutionAlgorithm;
  crossoverRate: number;
  tournamentSize: number;
  f: number; // Differential evolution scaling factor
  cr: number; // Differential evolution crossover probability
  c1: number; // PSO cognitive parameter
  c2: number; // PSO social parameter
  w: number; // PSO inertia weight
  adaptiveMutation: boolean;
}

export interface ParticleState {
  position: Float32Array;
  velocity: Float32Array;
  bestPosition: Float32Array;
  bestFitness: number;
}

export interface AlgorithmState {
  particles?: ParticleState[];
  globalBest?: Genome;
  globalBestFitness?: number;
  generationsSinceImprovement?: number;
  adaptiveMutationRate?: number;
}

/**
 * Enhanced Genetic Algorithm with tournament selection and crossover
 */
export function geneticAlgorithm(
  population: readonly Genome[],
  fitnessResults: readonly FitnessResult[],
  config: AlgorithmConfig,
  generationSeed: number,
  state?: AlgorithmState
): { newPopulation: Genome[]; bestGenome: Genome; avgFitness: number; newState: AlgorithmState } {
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
  
  // Adaptive mutation rate
  const currentBestFitness = fitnessResults[0].fitness;
  const prevBestFitness = state?.globalBestFitness ?? 0;
  const generationsSinceImprovement = currentBestFitness > prevBestFitness ? 0 : (state?.generationsSinceImprovement ?? 0) + 1;
  
  let adaptiveMutationRate = config.mutationSigma;
  if (config.adaptiveMutation) {
    adaptiveMutationRate = Math.min(
      0.5,
      config.mutationSigma * (1 + generationsSinceImprovement * 0.1)
    );
  }
  
  // Keep elites
  const eliteCount = Math.min(config.eliteCount, sortedGenomes.length);
  for (let i = 0; i < eliteCount; i++) {
    newPopulation.push(cloneGenome(sortedGenomes[i]));
  }
  
  // Fill rest with crossover and mutation
  while (newPopulation.length < config.populationSize) {
    if (rng.next() < config.injectRandomPercent) {
      // Inject random genome
      newPopulation.push(randomGenome(rng.nextInt(0, 1000000)));
    } else if (rng.next() < config.crossoverRate && newPopulation.length < config.populationSize - 1) {
      // Crossover
      const parent1 = tournamentSelection(sortedGenomes, fitnessResults, config.tournamentSize, rng);
      const parent2 = tournamentSelection(sortedGenomes, fitnessResults, config.tournamentSize, rng);
      const [child1, child2] = uniformCrossover(parent1, parent2, rng);
      
      newPopulation.push(mutateGenome(child1, adaptiveMutationRate, rng));
      if (newPopulation.length < config.populationSize) {
        newPopulation.push(mutateGenome(child2, adaptiveMutationRate, rng));
      }
    } else {
      // Mutation only
      const parent = tournamentSelection(sortedGenomes, fitnessResults, config.tournamentSize, rng);
      newPopulation.push(mutateGenome(parent, adaptiveMutationRate, rng));
    }
  }
  
  const newState: AlgorithmState = {
    globalBest: bestGenome,
    globalBestFitness: currentBestFitness,
    generationsSinceImprovement,
    adaptiveMutationRate,
  };
  
  return { newPopulation, bestGenome, avgFitness, newState };
}

/**
 * Evolution Strategy (μ+λ) with self-adaptive mutation
 */
export function evolutionStrategy(
  population: readonly Genome[],
  fitnessResults: readonly FitnessResult[],
  config: AlgorithmConfig,
  generationSeed: number,
  state?: AlgorithmState
): { newPopulation: Genome[]; bestGenome: Genome; avgFitness: number; newState: AlgorithmState } {
  const rng = createRNG(generationSeed);
  const mu = config.eliteCount; // Parent population size
  const lambda = config.populationSize - mu; // Offspring population size
  
  // Sort genomes by fitness
  const sortedIndices = fitnessResults
    .map((result, index) => ({ index, fitness: result.fitness }))
    .sort((a, b) => b.fitness - a.fitness)
    .map(item => item.index);
  
  const sortedGenomes = sortedIndices.map(i => population[i]);
  const bestGenome = sortedGenomes[0];
  const avgFitness = fitnessResults.reduce((sum, r) => sum + r.fitness, 0) / fitnessResults.length;
  
  // Adaptive mutation based on progress
  const currentBestFitness = fitnessResults[0].fitness;
  const prevBestFitness = state?.globalBestFitness ?? 0;
  const generationsSinceImprovement = currentBestFitness > prevBestFitness ? 0 : (state?.generationsSinceImprovement ?? 0) + 1;
  
  const newPopulation: Genome[] = [];
  
  // Keep best μ individuals
  for (let i = 0; i < mu; i++) {
    newPopulation.push(cloneGenome(sortedGenomes[i]));
  }
  
  // Generate λ offspring with adaptive mutation
  const adaptiveSigma = config.mutationSigma * (1 + generationsSinceImprovement * 0.05);
  for (let i = 0; i < lambda; i++) {
    const parentIndex = rng.nextInt(0, mu);
    const parent = sortedGenomes[parentIndex];
    
    // Self-adaptive mutation with individual step sizes
    const offspring = mutateGenomeES(parent, adaptiveSigma, rng);
    newPopulation.push(offspring);
  }
  
  const newState: AlgorithmState = {
    globalBest: bestGenome,
    globalBestFitness: currentBestFitness,
    generationsSinceImprovement,
  };
  
  return { newPopulation, bestGenome, avgFitness, newState };
}

/**
 * Differential Evolution
 */
export function differentialEvolution(
  population: readonly Genome[],
  fitnessResults: readonly FitnessResult[],
  config: AlgorithmConfig,
  generationSeed: number,
  state?: AlgorithmState
): { newPopulation: Genome[]; bestGenome: Genome; avgFitness: number; newState: AlgorithmState } {
  const rng = createRNG(generationSeed);
  const newPopulation: Genome[] = [];
  
  const sortedIndices = fitnessResults
    .map((result, index) => ({ index, fitness: result.fitness }))
    .sort((a, b) => b.fitness - a.fitness)
    .map(item => item.index);
  
  const sortedGenomes = sortedIndices.map(i => population[i]);
  const bestGenome = sortedGenomes[0];
  const avgFitness = fitnessResults.reduce((sum, r) => sum + r.fitness, 0) / fitnessResults.length;
  
  // Adaptive scaling factor based on diversity
  const currentBestFitness = fitnessResults[0].fitness;
  const prevBestFitness = state?.globalBestFitness ?? 0;
  const adaptiveF = currentBestFitness > prevBestFitness ? config.f : Math.min(1.0, config.f * 1.2);
  
  for (let i = 0; i < population.length; i++) {
    const target = population[i];
    
    // Select three random individuals different from target
    const candidates = [...population];
    candidates.splice(i, 1); // Remove target
    
    const indices = [];
    for (let j = 0; j < 3; j++) {
      const idx = rng.nextInt(0, candidates.length);
      indices.push(idx);
      candidates.splice(idx, 1);
    }
    
    const [a, b, c] = indices.map(idx => population[idx === i ? 0 : idx > i ? idx : idx]);
    
    // Create mutant vector: V = a + F * (b - c)
    const mutant = createMutantVector(a, b, c, adaptiveF, rng);
    
    // Crossover
    const trial = crossoverDE(target, mutant, config.cr, rng);
    
    newPopulation.push(trial);
  }
  
  const newState: AlgorithmState = {
    globalBest: bestGenome,
    globalBestFitness: currentBestFitness,
  };
  
  return { newPopulation, bestGenome, avgFitness, newState };
}

/**
 * Particle Swarm Optimization
 */
export function particleSwarm(
  population: readonly Genome[],
  fitnessResults: readonly FitnessResult[],
  config: AlgorithmConfig,
  generationSeed: number,
  state?: AlgorithmState
): { newPopulation: Genome[]; bestGenome: Genome; avgFitness: number; newState: AlgorithmState } {
  const rng = createRNG(generationSeed);
  
  // Initialize particles if not exists
  let particles = state?.particles;
  if (!particles) {
    particles = population.map((genome, i) => ({
      position: new Float32Array(genome.weights),
      velocity: new Float32Array(genome.weights.length).map(() => rng.nextGaussian(0, 0.1)),
      bestPosition: new Float32Array(genome.weights),
      bestFitness: fitnessResults[i].fitness,
    }));
  }
  
  // Update global best
  const bestFitnessIndex = fitnessResults.reduce((best, current, index) => 
    current.fitness > fitnessResults[best].fitness ? index : best, 0);
  
  let globalBest = state?.globalBest;
  let globalBestFitness = state?.globalBestFitness ?? -Infinity;
  
  if (fitnessResults[bestFitnessIndex].fitness > globalBestFitness) {
    globalBest = cloneGenome(population[bestFitnessIndex]);
    globalBestFitness = fitnessResults[bestFitnessIndex].fitness;
  }
  
  // Update particles
  const newPopulation: Genome[] = [];
  const newParticles: ParticleState[] = [];
  
  for (let i = 0; i < particles.length; i++) {
    const particle = particles[i];
    const currentFitness = fitnessResults[i].fitness;
    
    // Update personal best
    if (currentFitness > particle.bestFitness) {
      particle.bestFitness = currentFitness;
      particle.bestPosition = new Float32Array(particle.position);
    }
    
    // Update velocity and position
    const newVelocity = new Float32Array(particle.velocity.length);
    const newPosition = new Float32Array(particle.position.length);
    
    for (let j = 0; j < particle.velocity.length; j++) {
      const r1 = rng.next();
      const r2 = rng.next();
      
      newVelocity[j] = config.w * particle.velocity[j] +
                       config.c1 * r1 * (particle.bestPosition[j] - particle.position[j]) +
                       config.c2 * r2 * (globalBest!.weights[j] - particle.position[j]);
      
      newPosition[j] = clamp(particle.position[j] + newVelocity[j], -5, 5);
    }
    
    newParticles.push({
      position: newPosition,
      velocity: newVelocity,
      bestPosition: particle.bestPosition,
      bestFitness: particle.bestFitness,
    });
    
    newPopulation.push({
      weights: newPosition,
      seed: rng.nextInt(0, 1000000),
    });
  }
  
  const avgFitness = fitnessResults.reduce((sum, r) => sum + r.fitness, 0) / fitnessResults.length;
  
  const newState: AlgorithmState = {
    particles: newParticles,
    globalBest,
    globalBestFitness,
  };
  
  return { newPopulation, bestGenome: globalBest!, avgFitness, newState };
}

// Helper functions

function tournamentSelection(
  genomes: readonly Genome[],
  fitnessResults: readonly FitnessResult[],
  tournamentSize: number,
  rng: ReturnType<typeof createRNG>
): Genome {
  let bestIndex = rng.nextInt(0, genomes.length);
  let bestFitness = fitnessResults[bestIndex].fitness;
  
  for (let i = 1; i < tournamentSize; i++) {
    const candidateIndex = rng.nextInt(0, genomes.length);
    const candidateFitness = fitnessResults[candidateIndex].fitness;
    
    if (candidateFitness > bestFitness) {
      bestIndex = candidateIndex;
      bestFitness = candidateFitness;
    }
  }
  
  return genomes[bestIndex];
}

function uniformCrossover(
  parent1: Genome,
  parent2: Genome,
  rng: ReturnType<typeof createRNG>
): [Genome, Genome] {
  const child1Weights = new Float32Array(parent1.weights.length);
  const child2Weights = new Float32Array(parent1.weights.length);
  
  for (let i = 0; i < parent1.weights.length; i++) {
    if (rng.next() < 0.5) {
      child1Weights[i] = parent1.weights[i];
      child2Weights[i] = parent2.weights[i];
    } else {
      child1Weights[i] = parent2.weights[i];
      child2Weights[i] = parent1.weights[i];
    }
  }
  
  return [
    { weights: child1Weights, seed: rng.nextInt(0, 1000000) },
    { weights: child2Weights, seed: rng.nextInt(0, 1000000) }
  ];
}

function mutateGenome(
  parent: Genome,
  mutationRate: number,
  rng: ReturnType<typeof createRNG>
): Genome {
  const newWeights = new Float32Array(parent.weights.length);
  
  for (let i = 0; i < parent.weights.length; i++) {
    if (rng.next() < 0.05) {
      // Small chance to reset weight
      newWeights[i] = rng.nextGaussian(0, 0.5);
    } else {
      // Add noise based on current value
      const noise = rng.nextGaussian(0, mutationRate);
      newWeights[i] = clamp(parent.weights[i] + noise, -5, 5);
    }
  }
  
  return {
    weights: newWeights,
    seed: rng.nextInt(0, 1000000),
  };
}

function mutateGenomeES(
  parent: Genome,
  baseSigma: number,
  rng: ReturnType<typeof createRNG>
): Genome {
  const newWeights = new Float32Array(parent.weights.length);
  
  // Self-adaptive mutation: each weight has its own mutation rate
  for (let i = 0; i < parent.weights.length; i++) {
    const adaptiveSigma = baseSigma * Math.exp(rng.nextGaussian(0, 0.1));
    const noise = rng.nextGaussian(0, adaptiveSigma);
    newWeights[i] = clamp(parent.weights[i] + noise, -5, 5);
  }
  
  return {
    weights: newWeights,
    seed: rng.nextInt(0, 1000000),
  };
}

function createMutantVector(
  a: Genome,
  b: Genome,
  c: Genome,
  f: number,
  rng: ReturnType<typeof createRNG>
): Genome {
  const mutantWeights = new Float32Array(a.weights.length);
  
  for (let i = 0; i < a.weights.length; i++) {
    mutantWeights[i] = clamp(
      a.weights[i] + f * (b.weights[i] - c.weights[i]),
      -5,
      5
    );
  }
  
  return {
    weights: mutantWeights,
    seed: rng.nextInt(0, 1000000),
  };
}

function crossoverDE(
  target: Genome,
  mutant: Genome,
  cr: number,
  rng: ReturnType<typeof createRNG>
): Genome {
  const trialWeights = new Float32Array(target.weights.length);
  const jrand = rng.nextInt(0, target.weights.length);
  
  for (let i = 0; i < target.weights.length; i++) {
    if (rng.next() < cr || i === jrand) {
      trialWeights[i] = mutant.weights[i];
    } else {
      trialWeights[i] = target.weights[i];
    }
  }
  
  return {
    weights: trialWeights,
    seed: rng.nextInt(0, 1000000),
  };
}

/**
 * Main algorithm dispatcher
 */
export function runEvolutionAlgorithm(
  population: readonly Genome[],
  fitnessResults: readonly FitnessResult[],
  config: AlgorithmConfig,
  generationSeed: number,
  state?: AlgorithmState
): { newPopulation: Genome[]; bestGenome: Genome; avgFitness: number; newState: AlgorithmState } {
  switch (config.algorithm) {
    case 'genetic-algorithm':
      return geneticAlgorithm(population, fitnessResults, config, generationSeed, state);
    case 'evolution-strategy':
      return evolutionStrategy(population, fitnessResults, config, generationSeed, state);
    case 'differential-evolution':
      return differentialEvolution(population, fitnessResults, config, generationSeed, state);
    case 'particle-swarm':
      return particleSwarm(population, fitnessResults, config, generationSeed, state);
    default:
      throw new Error(`Unknown algorithm: ${config.algorithm}`);
  }
}
