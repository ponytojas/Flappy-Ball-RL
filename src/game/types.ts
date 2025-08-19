/** Game world and agent state types */
export interface Vector2 {
  readonly x: number;
  readonly y: number;
}

export interface Pipe {
  readonly x: number;
  readonly gapCenterY: number;
}

export interface WorldState {
  readonly pipes: readonly Pipe[];
  readonly scrollX: number;
  readonly ballX: number;
}

export interface Agent {
  readonly id: number;
  readonly y: number;
  readonly vy: number;
  readonly isAlive: boolean;
  readonly fitness: number;
  readonly genome: Genome;
}

export interface Genome {
  readonly weights: Float32Array;
  readonly seed: number;
}

export interface NetworkArchitecture {
  readonly inputSize: number;
  readonly hiddenSizes: readonly number[];
  readonly outputSize: number;
}

export interface FitnessResult {
  readonly agentId: number;
  readonly fitness: number;
  readonly distanceTraveled: number;
  readonly survivalTicks: number;
}

export interface GenerationResult {
  readonly generation: number;
  readonly bestFitness: number;
  readonly averageFitness: number;
  readonly aliveCount: number;
  readonly bestGenome: Genome;
}

export interface AlgorithmState {
  particles?: Array<{
    position: Float32Array;
    velocity: Float32Array;
    bestPosition: Float32Array;
    bestFitness: number;
  }>;
  globalBest?: Genome;
  globalBestFitness?: number;
  generationsSinceImprovement?: number;
  adaptiveMutationRate?: number;
}

export interface SimulationState {
  readonly isRunning: boolean;
  readonly isPaused: boolean;
  readonly generation: number;
  readonly tick: number;
  readonly agents: readonly Agent[];
  readonly world: WorldState;
  readonly bestEver: {
    readonly genome: Genome;
    readonly fitness: number;
    readonly generation: number;
  } | null;
  readonly algorithmState?: AlgorithmState;
}

export interface EvolutionConfig {
  readonly populationSize: number;
  readonly eliteCount: number;
  readonly mutationSigma: number;
  readonly sigmaDecay: number;
  readonly sigmaMin: number;
  readonly injectRandomPercent: number;
  readonly actionThreshold: number;
  readonly maxStepsPerEpisode: number;
  readonly algorithm: 'genetic-algorithm' | 'evolution-strategy' | 'differential-evolution' | 'particle-swarm' | 'cma-es';
  readonly crossoverRate: number;
  readonly tournamentSize: number;
  readonly f: number; // Differential evolution scaling factor
  readonly cr: number; // Differential evolution crossover probability
  readonly c1: number; // PSO cognitive parameter
  readonly c2: number; // PSO social parameter
  readonly w: number; // PSO inertia weight
  readonly adaptiveMutation: boolean;
}

export interface PhysicsConfig {
  readonly gravity: number;
  readonly jumpImpulse: number;
  readonly terminalVelocity: number;
  readonly ballRadius: number;
}

export interface WorldConfig {
  readonly canvasWidth: number;
  readonly canvasHeight: number;
  readonly scrollSpeed: number;
  readonly pipeWidth: number;
  readonly pipeSpacing: number;
  readonly gapHeight: number;
}

export interface GameConfig {
  readonly physics: PhysicsConfig;
  readonly world: WorldConfig;
  readonly evolution: EvolutionConfig;
  readonly stepsPerFrame: number;
  readonly showAllAgents: boolean;
  readonly seed: number;
}

export interface PersistenceData {
  readonly genome: Genome;
  readonly fitness: number;
  readonly generation: number;
  readonly timestamp: number;
  readonly config: GameConfig;
}
