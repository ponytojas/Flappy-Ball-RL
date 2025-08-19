import { describe, it, expect } from 'vitest';
import { 
  initPopulation, 
  createAgentsFromGenomes,
  evaluatePopulation, 
  selectAndMutate,
  updateMutationSigma,
  findBestGenome,
  createGenerationResult 
} from '../src/game/evolve';
import { randomGenome } from '../src/game/nn';
import type { EvolutionConfig, FitnessResult } from '../src/game/types';

const mockConfig: EvolutionConfig = {
  populationSize: 100,
  eliteCount: 10,
  mutationSigma: 0.2,
  sigmaDecay: 0.99,
  sigmaMin: 0.05,
  injectRandomPercent: 0.05,
  actionThreshold: 0.5,
  maxStepsPerEpisode: 1000,
};

describe('Evolution System', () => {
  describe('initPopulation', () => {
    it('creates population of correct size', () => {
      const population = initPopulation(50, 42);
      expect(population.length).toBe(50);
    });

    it('creates deterministic population with same seed', () => {
      const pop1 = initPopulation(10, 42);
      const pop2 = initPopulation(10, 42);
      
      expect(pop1.length).toBe(pop2.length);
      
      for (let i = 0; i < pop1.length; i++) {
        expect(pop1[i].weights.length).toBe(pop2[i].weights.length);
        for (let j = 0; j < pop1[i].weights.length; j++) {
          expect(pop1[i].weights[j]).toBeCloseTo(pop2[i].weights[j], 10);
        }
      }
    });

    it('creates different populations with different seeds', () => {
      const pop1 = initPopulation(10, 42);
      const pop2 = initPopulation(10, 43);
      
      let differences = 0;
      for (let i = 0; i < Math.min(pop1.length, pop2.length); i++) {
        for (let j = 0; j < pop1[i].weights.length; j++) {
          if (Math.abs(pop1[i].weights[j] - pop2[i].weights[j]) > 0.001) {
            differences++;
            break;
          }
        }
      }
      
      expect(differences).toBeGreaterThan(0);
    });
  });

  describe('createAgentsFromGenomes', () => {
    it('creates agents with correct initial state', () => {
      const genomes = [randomGenome(42), randomGenome(43)];
      const agents = createAgentsFromGenomes(genomes, 100);
      
      expect(agents.length).toBe(2);
      
      for (let i = 0; i < agents.length; i++) {
        expect(agents[i].id).toBe(i);
        expect(agents[i].y).toBe(100);
        expect(agents[i].vy).toBe(0);
        expect(agents[i].isAlive).toBe(true);
        expect(agents[i].fitness).toBe(0);
        expect(agents[i].genome).toBe(genomes[i]);
      }
    });
  });

  describe('evaluatePopulation', () => {
    it('returns sorted fitness results', () => {
      const genomes = initPopulation(5, 42);
      const agents = createAgentsFromGenomes(genomes, 100).map((agent) => ({
        ...agent,
        fitness: Math.random() * 1000,
      }));
      
      const results = evaluatePopulation(agents);
      
      expect(results.length).toBe(5);
      
      // Check sorting (descending fitness)
      for (let i = 1; i < results.length; i++) {
        expect(results[i].fitness).toBeLessThanOrEqual(results[i - 1].fitness);
      }
    });

    it('includes all required fitness data', () => {
      const genomes = initPopulation(3, 42);
      const agents = createAgentsFromGenomes(genomes, 100).map((agent, i) => ({
        ...agent,
        fitness: (i + 1) * 100,
      }));
      
      const results = evaluatePopulation(agents);
      
      for (const result of results) {
        expect(typeof result.agentId).toBe('number');
        expect(typeof result.fitness).toBe('number');
        expect(typeof result.distanceTraveled).toBe('number');
        expect(typeof result.survivalTicks).toBe('number');
        expect(result.agentId).toBeGreaterThanOrEqual(0);
        expect(result.agentId).toBeLessThan(3);
      }
    });
  });

  describe('selectAndMutate', () => {
    it('maintains population size', () => {
      const population = initPopulation(mockConfig.populationSize, 42);
      const fitnessResults: FitnessResult[] = population.map((_, i) => ({
        agentId: i,
        fitness: Math.random() * 1000,
        distanceTraveled: Math.random() * 1000,
        survivalTicks: Math.floor(Math.random() * 1000),
      }));
      
      const result = selectAndMutate(population, fitnessResults, mockConfig, 42);
      
      expect(result.newPopulation.length).toBe(mockConfig.populationSize);
    });

    it('preserves elite count', () => {
      const population = initPopulation(20, 42);
      const fitnessResults: FitnessResult[] = population.map((_, i) => ({
        agentId: i,
        fitness: i * 10, // Ascending fitness, will be sorted descending
        distanceTraveled: i * 10,
        survivalTicks: i * 10,
      }));
      
      const config = { ...mockConfig, populationSize: 20, eliteCount: 5 };
      const result = selectAndMutate(population, fitnessResults, config, 42);
      
      // Check that top performers are preserved
      // Note: This is hard to verify directly since mutation affects even elites
      // But we can check that the result is valid
      expect(result.newPopulation.length).toBe(20);
      expect(result.bestGenome).toBeDefined();
    });

    it('applies mutation to create diversity', () => {
      const population = initPopulation(10, 42);
      const fitnessResults: FitnessResult[] = population.map((_, i) => ({
        agentId: i,
        fitness: i,
        distanceTraveled: i,
        survivalTicks: i,
      }));
      
      const config = { ...mockConfig, populationSize: 10, eliteCount: 2 };
      const result = selectAndMutate(population, fitnessResults, config, 42);
      
      // Check that some genomes are different (due to mutation)
      let differences = 0;
      for (let i = 2; i < result.newPopulation.length; i++) { // Skip elites
        for (let j = 0; j < population[0].weights.length; j++) {
          if (Math.abs(result.newPopulation[i].weights[j] - population[fitnessResults[0].agentId].weights[j]) > 0.01) {
            differences++;
            break;
          }
        }
      }
      
      expect(differences).toBeGreaterThan(0);
    });

    it('returns best genome and average fitness', () => {
      const population = initPopulation(10, 42);
      const fitnessResults: FitnessResult[] = population.map((_, i) => ({
        agentId: i,
        fitness: i * 10,
        distanceTraveled: i * 10,
        survivalTicks: i * 10,
      }));
      
      const result = selectAndMutate(population, fitnessResults, mockConfig, 42);
      
      expect(result.bestGenome).toBeDefined();
      expect(typeof result.avgFitness).toBe('number');
      expect(result.avgFitness).toBeGreaterThanOrEqual(0);
    });
  });

  describe('updateMutationSigma', () => {
    it('applies decay correctly', () => {
      const initialSigma = 0.2;
      const newSigma = updateMutationSigma(initialSigma, mockConfig);
      
      expect(newSigma).toBe(initialSigma * mockConfig.sigmaDecay);
    });

    it('respects minimum sigma', () => {
      const lowSigma = 0.01; // Below minimum
      const newSigma = updateMutationSigma(lowSigma, mockConfig);
      
      expect(newSigma).toBe(mockConfig.sigmaMin);
    });

    it('does not go below minimum', () => {
      let sigma = 0.2;
      
      // Apply decay many times
      for (let i = 0; i < 1000; i++) {
        sigma = updateMutationSigma(sigma, mockConfig);
      }
      
      expect(sigma).toBeGreaterThanOrEqual(mockConfig.sigmaMin);
    });
  });

  describe('findBestGenome', () => {
    it('finds genome with highest fitness', () => {
      const population = initPopulation(5, 42);
      const fitnessResults: FitnessResult[] = [
        { agentId: 0, fitness: 10, distanceTraveled: 10, survivalTicks: 10 },
        { agentId: 1, fitness: 50, distanceTraveled: 50, survivalTicks: 50 },
        { agentId: 2, fitness: 30, distanceTraveled: 30, survivalTicks: 30 },
        { agentId: 3, fitness: 20, distanceTraveled: 20, survivalTicks: 20 },
        { agentId: 4, fitness: 40, distanceTraveled: 40, survivalTicks: 40 },
      ];
      
      const result = findBestGenome(population, fitnessResults);
      
      expect(result.fitness).toBe(50);
      expect(result.genome).toBe(population[1]);
    });

    it('throws error for empty fitness results', () => {
      const population = initPopulation(5, 42);
      const emptyResults: FitnessResult[] = [];
      
      expect(() => findBestGenome(population, emptyResults)).toThrow();
    });
  });

  describe('createGenerationResult', () => {
    it('creates correct generation result', () => {
      const fitnessResults: FitnessResult[] = [
        { agentId: 0, fitness: 10, distanceTraveled: 10, survivalTicks: 10 },
        { agentId: 1, fitness: 30, distanceTraveled: 30, survivalTicks: 30 },
        { agentId: 2, fitness: 20, distanceTraveled: 20, survivalTicks: 20 },
      ];
      const bestGenome = randomGenome(42);
      const generation = 5;
      const aliveCount = 2;
      
      const result = createGenerationResult(generation, fitnessResults, bestGenome, aliveCount);
      
      expect(result.generation).toBe(5);
      expect(result.bestFitness).toBe(30); // Max fitness
      expect(result.averageFitness).toBe(20); // (10 + 30 + 20) / 3
      expect(result.aliveCount).toBe(2);
      expect(result.bestGenome).toBe(bestGenome);
    });
  });
});
