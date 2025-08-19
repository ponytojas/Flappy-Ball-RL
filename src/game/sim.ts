import type { 
  SimulationState, 
  Agent, 
  GameConfig, 
  GenerationResult,
  Genome,
  WorldState 
} from './types';
import { initWorld, updateWorld, checkCollision, getNetworkInputs, calculateFitness } from './world';
import { forward } from './nn';
import { 
  initPopulation, 
  createAgentsFromGenomes, 
  evaluatePopulation, 
  selectAndMutateImproved,
  updateMutationSigma,
  createGenerationResult 
} from './evolve';
import { clamp } from '../lib/clamp';

/**
 * Initialize simulation state
 */
export function initSimulation(config: GameConfig): SimulationState {
  const population = initPopulation(config.evolution.populationSize, config.seed);
  const world = initWorld(config.world, config.seed);
  const agents = createAgentsFromGenomes(population, config.world.canvasHeight / 2);

  return {
    isRunning: false,
    isPaused: false,
    generation: 1,
    tick: 0,
    agents,
    world,
    bestEver: null,
    algorithmState: undefined,
  };
}

/**
 * Step simulation forward by one physics tick
 */
export function stepSimulation(
  state: SimulationState,
  config: GameConfig,
  currentMutationSigma: number
): {
  newState: SimulationState;
  generationResult?: GenerationResult;
  newMutationSigma: number;
} {
  if (state.isPaused || !state.isRunning) {
    return { newState: state, newMutationSigma: currentMutationSigma };
  }

  // Update world
  const newWorld = updateWorld(state.world, config.world, config.seed + state.tick);
  
  // Update agents
  const updatedAgents = state.agents.map(agent => {
    if (!agent.isAlive) return agent;

    // Get network inputs and decision
    const inputs = getNetworkInputs(agent, newWorld, config.world);
    const jumpProbability = forward(agent.genome, inputs);
    const shouldJump = jumpProbability > config.evolution.actionThreshold;

    // Apply physics
    let newVy = agent.vy + config.physics.gravity;
    if (shouldJump) {
      newVy += config.physics.jumpImpulse;
    }
    newVy = clamp(newVy, -config.physics.terminalVelocity, config.physics.terminalVelocity);

    const newY = agent.y + newVy;
    
    // Check collision
    const updatedAgent = { ...agent, y: newY, vy: newVy };
    const isColliding = checkCollision(updatedAgent, newWorld, config.world, config.physics);
    
    if (isColliding) {
      return {
        ...agent,
        isAlive: false,
        fitness: calculateFitness(agent, newWorld, config.world),
      };
    }

    return {
      ...updatedAgent,
      fitness: calculateFitness(updatedAgent, newWorld, config.world),
    };
  });

  const aliveCount = updatedAgents.filter(a => a.isAlive).length;
  const newTick = state.tick + 1;
  
  // Check if generation is complete
  const isGenerationComplete = 
    aliveCount === 0 || newTick >= config.evolution.maxStepsPerEpisode;

  if (isGenerationComplete) {
    // Evaluate population and create next generation
    const fitnessResults = evaluatePopulation(updatedAgents);
    const genomes = updatedAgents.map(a => a.genome);
    
    // Use improved algorithm
    const { newPopulation, bestGenome, newAlgorithmState } = selectAndMutateImproved(
      genomes,
      fitnessResults,
      config.evolution,
      config.seed + state.generation,
      state.algorithmState
    );

    // Update best ever
    const currentBest = fitnessResults[0];
    const newBestEver = !state.bestEver || currentBest.fitness > state.bestEver.fitness
      ? { genome: bestGenome, fitness: currentBest.fitness, generation: state.generation }
      : state.bestEver;

    // Create new generation
    const newAgents = createAgentsFromGenomes(newPopulation, config.world.canvasHeight / 2);
    const newWorldReset = initWorld(config.world, config.seed + state.generation + 1);
    
    const generationResult = createGenerationResult(
      state.generation,
      fitnessResults,
      bestGenome,
      aliveCount
    );

    const newMutationSigma = updateMutationSigma(currentMutationSigma, config.evolution);

    return {
      newState: {
        ...state,
        generation: state.generation + 1,
        tick: 0,
        agents: newAgents,
        world: newWorldReset,
        bestEver: newBestEver,
        algorithmState: newAlgorithmState,
      },
      generationResult,
      newMutationSigma,
    };
  }

  return {
    newState: {
      ...state,
      tick: newTick,
      agents: updatedAgents,
      world: newWorld,
    },
    newMutationSigma: currentMutationSigma,
  };
}

/**
 * Run simulation for a single best agent (playback mode)
 */
export function stepPlayback(
  genome: Genome,
  world: WorldState,
  config: GameConfig,
  tick: number
): {
  agent: Agent;
  newWorld: WorldState;
  isComplete: boolean;
} {
  // Initialize agent if starting
  const agent: Agent = {
    id: 0,
    y: config.world.canvasHeight / 2,
    vy: 0,
    isAlive: true,
    fitness: 0,
    genome,
  };

  // Update world
  const newWorld = updateWorld(world, config.world, config.seed + tick);
  
  if (!agent.isAlive) {
    return { agent, newWorld, isComplete: true };
  }

  // Get network decision
  const inputs = getNetworkInputs(agent, newWorld, config.world);
  const jumpProbability = forward(agent.genome, inputs);
  const shouldJump = jumpProbability > config.evolution.actionThreshold;

  // Apply physics
  let newVy = agent.vy + config.physics.gravity;
  if (shouldJump) {
    newVy += config.physics.jumpImpulse;
  }
  newVy = clamp(newVy, -config.physics.terminalVelocity, config.physics.terminalVelocity);

  const newY = agent.y + newVy;
  
  // Check collision
  const updatedAgent = { ...agent, y: newY, vy: newVy };
  const isColliding = checkCollision(updatedAgent, newWorld, config.world, config.physics);
  
  if (isColliding) {
    return {
      agent: {
        ...agent,
        isAlive: false,
        fitness: calculateFitness(agent, newWorld, config.world),
      },
      newWorld,
      isComplete: true,
    };
  }

  const finalAgent = {
    ...updatedAgent,
    fitness: calculateFitness(updatedAgent, newWorld, config.world),
  };

  const isComplete = tick >= config.evolution.maxStepsPerEpisode;

  return { agent: finalAgent, newWorld, isComplete };
}

/**
 * Reset simulation to initial state
 */
export function resetSimulation(config: GameConfig): SimulationState {
  return initSimulation(config);
}

/**
 * Pause/resume simulation
 */
export function togglePause(state: SimulationState): SimulationState {
  return { ...state, isPaused: !state.isPaused };
}

/**
 * Start/stop simulation
 */
export function toggleRunning(state: SimulationState): SimulationState {
  return { ...state, isRunning: !state.isRunning };
}
