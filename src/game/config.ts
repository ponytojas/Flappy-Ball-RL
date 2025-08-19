import type { GameConfig } from './types';

/** Default configuration values for the game */
export const DEFAULT_CONFIG: GameConfig = {
  physics: {
    gravity: 0.5,
    jumpImpulse: -8,
    terminalVelocity: 12,
    ballRadius: 6,
  },
  world: {
    canvasWidth: 640,
    canvasHeight: 480,
    scrollSpeed: 2,
    pipeWidth: 60,
    pipeSpacing: 300, // Increased from 220 to 300 for more horizontal space
    gapHeight: 140,
  },
  evolution: {
    populationSize: 200,
    eliteCount: 30, // Increased from 20 to preserve more good solutions
    mutationSigma: 0.3, // Increased from 0.2 for more exploration initially
    sigmaDecay: 0.995, // Slower decay from 0.99 to allow longer exploration
    sigmaMin: 0.02, // Reduced from 0.05 for finer tuning in later generations
    injectRandomPercent: 0.1, // Increased from 0.05 for more diversity
    actionThreshold: 0.5,
    maxStepsPerEpisode: 15000, // Reduced from 20000 to speed up evolution
    algorithm: 'genetic-algorithm' as const,
    crossoverRate: 0.7,
    tournamentSize: 5,
    f: 0.8, // Differential evolution scaling factor
    cr: 0.9, // Differential evolution crossover probability
    c1: 2.0, // PSO cognitive parameter
    c2: 2.0, // PSO social parameter
    w: 0.9, // PSO inertia weight
    adaptiveMutation: true,
  },
  stepsPerFrame: 1,
  showAllAgents: true,
  seed: 42,
};

/** Neural network architecture */
export const NETWORK_ARCHITECTURE = {
  inputSize: 8, // Increased from 6 to 8 for better learning
  hiddenSizes: [12, 6] as const, // Increased from [8, 4] to handle more inputs
  outputSize: 1,
} as const;

/** UI configuration constants */
export const UI_CONFIG = {
  CHART_MAX_POINTS: 100,
  ELITE_HIGHLIGHT_COLOR: '#ff6b6b',
  AGENT_COLOR: '#4ecdc4',
  GHOST_AGENT_COLOR: '#FFCB61', // Much more transparent
  PIPE_COLOR: '#5E936C',
  BACKGROUND_COLOR: '#77BEF0',
  GAP_COLOR: '#9CAFAA30',
} as const;

/** Bounds for UI controls */
export const CONTROL_BOUNDS = {
  populationSize: { min: 50, max: 500, step: 10 },
  gravity: { min: 0.1, max: 2.0, step: 0.1 },
  jumpImpulse: { min: -15, max: -3, step: 0.5 },
  scrollSpeed: { min: 0.5, max: 5.0, step: 0.1 },
  gapHeight: { min: 80, max: 200, step: 10 },
  pipeSpacing: { min: 200, max: 400, step: 10 },
  stepsPerFrame: { min: 1, max: 100, step: 1 },
  actionThreshold: { min: 0.3, max: 0.7, step: 0.05 },
} as const;
