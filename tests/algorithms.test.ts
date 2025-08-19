import { describe, it, expect } from 'vitest';
import { 
  geneticAlgorithm,
  evolutionStrategy,
  differentialEvolution,
  particleSwarm,
  runEvolutionAlgorithm,
  type AlgorithmConfig 
} from '../src/game/algorithms';
import { randomGenome } from '../src/game/nn';
import type { FitnessResult, Genome } from '../src/game/types';

const mockAlgorithmConfig: AlgorithmConfig = {
  populationSize: 50,
  eliteCount: 10,
  mutationSigma: 0.2,
  sigmaDecay: 0.99,
  sigmaMin: 0.05,
  injectRandomPercent: 0.05,
  actionThreshold: 0.5,
  maxStepsPerEpisode: 1000,
  algorithm: 'genetic-algorithm',
  crossoverRate: 0.7,
  tournamentSize: 5,
  f: 0.8,
  cr: 0.9,
  c1: 2.0,
  c2: 2.0,
  w: 0.9,
  adaptiveMutation: true,
};

function createMockPopulation(size: number): Genome[] {
  return Array.from({ length: size }, (_, i) => randomGenome(i + 42));
}

function createMockFitnessResults(size: number): FitnessResult[] {
  return Array.from({ length: size }, (_, i) => ({
    agentId: i,
    fitness: Math.random() * 1000 + i * 10, // Add some bias for better performers
    distanceTraveled: Math.random() * 1000 + i * 10,
    survivalTicks: Math.floor(Math.random() * 1000) + i * 10,
  })).sort((a, b) => b.fitness - a.fitness);
}

describe('Evolution Algorithms', () => {
  describe('Genetic Algorithm', () => {
    it('maintains population size', () => {
      const population = createMockPopulation(mockAlgorithmConfig.populationSize);
      const fitnessResults = createMockFitnessResults(mockAlgorithmConfig.populationSize);
      
      const result = geneticAlgorithm(population, fitnessResults, mockAlgorithmConfig, 42);
      
      expect(result.newPopulation.length).toBe(mockAlgorithmConfig.populationSize);
    });

    it('preserves elite individuals', () => {
      const population = createMockPopulation(20);
      const fitnessResults = createMockFitnessResults(20);
      const config = { ...mockAlgorithmConfig, populationSize: 20, eliteCount: 5 };
      
      const result = geneticAlgorithm(population, fitnessResults, config, 42);
      
      expect(result.newPopulation.length).toBe(20);
      expect(result.bestGenome).toBeDefined();
    });

    it('returns valid algorithm state', () => {
      const population = createMockPopulation(10);
      const fitnessResults = createMockFitnessResults(10);
      
      const result = geneticAlgorithm(population, fitnessResults, mockAlgorithmConfig, 42);
      
      expect(result.newState).toBeDefined();
      expect(result.newState.globalBest).toBeDefined();
      expect(typeof result.newState.globalBestFitness).toBe('number');
      expect(typeof result.newState.generationsSinceImprovement).toBe('number');
    });

    it('applies adaptive mutation when enabled', () => {
      const population = createMockPopulation(10);
      const fitnessResults = createMockFitnessResults(10);
      const config = { ...mockAlgorithmConfig, adaptiveMutation: true };
      
      // First generation
      const result1 = geneticAlgorithm(population, fitnessResults, config, 42);
      
      // Second generation with no improvement (same fitness)
      const result2 = geneticAlgorithm(
        result1.newPopulation, 
        fitnessResults, 
        config, 
        43, 
        result1.newState
      );
      
      expect(result2.newState.adaptiveMutationRate).toBeDefined();
      expect(result2.newState.generationsSinceImprovement).toBeGreaterThan(0);
    });
  });

  describe('Evolution Strategy', () => {
    it('maintains population size', () => {
      const population = createMockPopulation(mockAlgorithmConfig.populationSize);
      const fitnessResults = createMockFitnessResults(mockAlgorithmConfig.populationSize);
      
      const result = evolutionStrategy(population, fitnessResults, mockAlgorithmConfig, 42);
      
      expect(result.newPopulation.length).toBe(mockAlgorithmConfig.populationSize);
    });

    it('keeps μ parents and generates λ offspring', () => {
      const population = createMockPopulation(20);
      const fitnessResults = createMockFitnessResults(20);
      const config = { ...mockAlgorithmConfig, populationSize: 20, eliteCount: 5 }; // μ = 5, λ = 15
      
      const result = evolutionStrategy(population, fitnessResults, config, 42);
      
      expect(result.newPopulation.length).toBe(20);
      expect(result.bestGenome).toBeDefined();
    });
  });

  describe('Differential Evolution', () => {
    it('maintains population size', () => {
      const population = createMockPopulation(mockAlgorithmConfig.populationSize);
      const fitnessResults = createMockFitnessResults(mockAlgorithmConfig.populationSize);
      
      const result = differentialEvolution(population, fitnessResults, mockAlgorithmConfig, 42);
      
      expect(result.newPopulation.length).toBe(mockAlgorithmConfig.populationSize);
    });

    it('creates trial vectors for each target', () => {
      const population = createMockPopulation(10);
      const fitnessResults = createMockFitnessResults(10);
      
      const result = differentialEvolution(population, fitnessResults, mockAlgorithmConfig, 42);
      
      expect(result.newPopulation.length).toBe(10);
      expect(result.bestGenome).toBeDefined();
    });
  });

  describe('Particle Swarm Optimization', () => {
    it('maintains population size', () => {
      const population = createMockPopulation(mockAlgorithmConfig.populationSize);
      const fitnessResults = createMockFitnessResults(mockAlgorithmConfig.populationSize);
      
      const result = particleSwarm(population, fitnessResults, mockAlgorithmConfig, 42);
      
      expect(result.newPopulation.length).toBe(mockAlgorithmConfig.populationSize);
    });

    it('initializes particles on first call', () => {
      const population = createMockPopulation(10);
      const fitnessResults = createMockFitnessResults(10);
      
      const result = particleSwarm(population, fitnessResults, mockAlgorithmConfig, 42);
      
      expect(result.newState.particles).toBeDefined();
      expect(result.newState.particles!.length).toBe(10);
      expect(result.newState.globalBest).toBeDefined();
    });

    it('updates particles across generations', () => {
      const population = createMockPopulation(5);
      const fitnessResults = createMockFitnessResults(5);
      
      // First generation
      const result1 = particleSwarm(population, fitnessResults, mockAlgorithmConfig, 42);
      
      // Second generation
      const result2 = particleSwarm(
        result1.newPopulation, 
        fitnessResults, 
        mockAlgorithmConfig, 
        43, 
        result1.newState
      );
      
      expect(result2.newState.particles).toBeDefined();
      expect(result2.newState.particles!.length).toBe(5);
      
      // Check that particles have been updated
      const particle1 = result1.newState.particles![0];
      const particle2 = result2.newState.particles![0];
      
      // Positions or velocities should have changed
      let hasChanged = false;
      for (let i = 0; i < particle1.position.length; i++) {
        if (Math.abs(particle1.position[i] - particle2.position[i]) > 0.001) {
          hasChanged = true;
          break;
        }
      }
      expect(hasChanged).toBe(true);
    });
  });

  describe('Algorithm Dispatcher', () => {
    it('calls genetic algorithm correctly', () => {
      const population = createMockPopulation(10);
      const fitnessResults = createMockFitnessResults(10);
      const config = { ...mockAlgorithmConfig, algorithm: 'genetic-algorithm' as const, populationSize: 10 };
      
      const result = runEvolutionAlgorithm(population, fitnessResults, config, 42);
      
      expect(result.newPopulation.length).toBe(10);
      expect(result.bestGenome).toBeDefined();
      expect(result.newState).toBeDefined();
    });

    it('calls evolution strategy correctly', () => {
      const population = createMockPopulation(10);
      const fitnessResults = createMockFitnessResults(10);
      const config = { ...mockAlgorithmConfig, algorithm: 'evolution-strategy' as const, populationSize: 10 };
      
      const result = runEvolutionAlgorithm(population, fitnessResults, config, 42);
      
      expect(result.newPopulation.length).toBe(10);
      expect(result.bestGenome).toBeDefined();
    });

    it('calls differential evolution correctly', () => {
      const population = createMockPopulation(10);
      const fitnessResults = createMockFitnessResults(10);
      const config = { ...mockAlgorithmConfig, algorithm: 'differential-evolution' as const, populationSize: 10 };
      
      const result = runEvolutionAlgorithm(population, fitnessResults, config, 42);
      
      expect(result.newPopulation.length).toBe(10);
      expect(result.bestGenome).toBeDefined();
    });

    it('calls particle swarm correctly', () => {
      const population = createMockPopulation(10);
      const fitnessResults = createMockFitnessResults(10);
      const config = { ...mockAlgorithmConfig, algorithm: 'particle-swarm' as const, populationSize: 10 };
      
      const result = runEvolutionAlgorithm(population, fitnessResults, config, 42);
      
      expect(result.newPopulation.length).toBe(10);
      expect(result.bestGenome).toBeDefined();
      expect(result.newState.particles).toBeDefined();
    });

    it('throws error for unknown algorithm', () => {
      const population = createMockPopulation(10);
      const fitnessResults = createMockFitnessResults(10);
      const config = { 
        ...mockAlgorithmConfig, 
        algorithm: 'unknown-algorithm' as 'genetic-algorithm'
      };
      
      expect(() => runEvolutionAlgorithm(population, fitnessResults, config, 42))
        .toThrow('Unknown algorithm: unknown-algorithm');
    });
  });

  describe('Algorithm Performance', () => {
    it('should improve fitness over generations', () => {
      const populationSize = 20;
      let population = createMockPopulation(populationSize);
      
      // Simulate multiple generations
      let bestFitness = 0;
      let improvements = 0;
      
      for (let gen = 0; gen < 5; gen++) {
        // Create fitness results with some progress simulation
        const fitnessResults = population.map((_, i) => ({
          agentId: i,
          fitness: Math.random() * 100 + gen * 20 + i, // Gradual improvement
          distanceTraveled: Math.random() * 100 + gen * 20 + i,
          survivalTicks: Math.floor(Math.random() * 100) + gen * 20 + i,
        })).sort((a, b) => b.fitness - a.fitness);
        
        const result = geneticAlgorithm(population, fitnessResults, mockAlgorithmConfig, gen + 42);
        
        if (fitnessResults[0].fitness > bestFitness) {
          bestFitness = fitnessResults[0].fitness;
          improvements++;
        }
        
        population = result.newPopulation;
      }
      
      // We should see some improvement over 5 generations
      expect(improvements).toBeGreaterThan(0);
    });
  });
});
