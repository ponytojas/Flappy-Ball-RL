import type { WorldState, Pipe, WorldConfig, Agent, PhysicsConfig } from './types';
import { createRNG } from './rng';
import { clamp } from '../lib/clamp';

/**
 * Initialize world state with initial pipe generation
 */
export function initWorld(config: WorldConfig, seed: number): WorldState {
  const rng = createRNG(seed);
  const pipes: Pipe[] = [];
  
  // Generate initial pipes to fill the screen plus some ahead
  const pipeCount = Math.ceil((config.canvasWidth + config.pipeSpacing * 3) / config.pipeSpacing);
  
  for (let i = 0; i < pipeCount; i++) {
    const x = config.canvasWidth + i * config.pipeSpacing;
    
    // Completely random gap center position (no dependency on previous pipe)
    const minY = config.gapHeight / 2 + 50;
    const maxY = config.canvasHeight - config.gapHeight / 2 - 50;
    const gapCenterY = rng.nextFloat(minY, maxY);
    
    pipes.push({ x, gapCenterY });
  }
  
  return {
    pipes,
    scrollX: 0,
    ballX: 160, // Fixed ball position
  };
}

/**
 * Update world state by scrolling and generating new pipes
 */
export function updateWorld(
  world: WorldState,
  config: WorldConfig,
  seed: number
): WorldState {
  const newScrollX = world.scrollX + config.scrollSpeed;
  const rng = createRNG(seed + Math.floor(newScrollX / 10)); // Deterministic based on scroll position
  
  // Remove pipes that are far off screen
  let pipes = world.pipes.filter(pipe => pipe.x + config.pipeWidth > newScrollX - 100);
  
  // Add new pipes if needed
  const rightmostPipe = pipes.length > 0 ? Math.max(...pipes.map(p => p.x)) : config.canvasWidth;
  const needNewPipes = rightmostPipe < newScrollX + config.canvasWidth + config.pipeSpacing * 2;
  
  if (needNewPipes) {
    const newPipeX = rightmostPipe + config.pipeSpacing;
    
    // Completely random gap position (no dependency on previous pipe)
    const minY = config.gapHeight / 2 + 50;
    const maxY = config.canvasHeight - config.gapHeight / 2 - 50;
    const newGapCenterY = rng.nextFloat(minY, maxY);
    
    pipes = [...pipes, { x: newPipeX, gapCenterY: newGapCenterY }];
  }
  
  return {
    ...world,
    pipes,
    scrollX: newScrollX,
  };
}

/**
 * Check if agent collides with pipes or boundaries
 */
export function checkCollision(
  agent: Agent,
  world: WorldState,
  config: WorldConfig,
  physicsConfig: PhysicsConfig
): boolean {
  const { y } = agent;
  const { ballX } = world;
  const radius = physicsConfig.ballRadius;
  
  // Check boundary collisions
  if (y - radius <= 0 || y + radius >= config.canvasHeight) {
    return true;
  }
  
  // Check pipe collisions
  for (const pipe of world.pipes) {
    const pipeLeft = pipe.x - world.scrollX;
    const pipeRight = pipeLeft + config.pipeWidth;
    
    // Check if ball is horizontally within pipe bounds
    if (ballX + radius > pipeLeft && ballX - radius < pipeRight) {
      const gapTop = pipe.gapCenterY - config.gapHeight / 2;
      const gapBottom = pipe.gapCenterY + config.gapHeight / 2;
      
      // Check if ball is outside the gap vertically
      if (y - radius < gapTop || y + radius > gapBottom) {
        return true;
      }
    }
  }
  
  return false;
}

/**
 * Get network inputs for an agent based on world state
 */
export function getNetworkInputs(
  agent: Agent,
  world: WorldState,
  config: WorldConfig
): number[] {
  const { y, vy } = agent;
  const { ballX, pipes, scrollX } = world;
  
  // Find next two pipes ahead of the ball
  const relevantPipes = pipes
    .filter(pipe => pipe.x - scrollX > ballX - config.pipeWidth)
    .sort((a, b) => a.x - b.x)
    .slice(0, 2);
  
  // Default values if no pipes found
  const nextPipe = relevantPipes[0] || { x: ballX + 300, gapCenterY: config.canvasHeight / 2 };
  const followingPipe = relevantPipes[1] || { x: ballX + 500, gapCenterY: config.canvasHeight / 2 };
  
  // Calculate inputs (all normalized to [-1, 1] range)
  const inputs = [
    // 1. Ball Y position normalized
    (y / config.canvasHeight) * 2 - 1,
    
    // 2. Ball vertical velocity normalized
    clamp(vy / 10, -1, 1),
    
    // 3. Next gap center Y normalized
    (nextPipe.gapCenterY / config.canvasHeight) * 2 - 1,
    
    // 4. Distance to next gap normalized
    clamp(((nextPipe.x - scrollX) - ballX) / 300, 0, 1) * 2 - 1,
    
    // 5. Vertical distance to next gap center
    clamp((nextPipe.gapCenterY - y) / (config.canvasHeight / 2), -1, 1),
    
    // 6. Following gap center Y normalized
    (followingPipe.gapCenterY / config.canvasHeight) * 2 - 1,
    
    // 7. Ball distance from ground normalized
    clamp((config.canvasHeight - y) / config.canvasHeight * 2 - 1, -1, 1),
    
    // 8. Ball distance from ceiling normalized  
    clamp(y / config.canvasHeight * 2 - 1, -1, 1),
  ];
  
  return inputs;
}

/**
 * Calculate fitness with multiple components to encourage learning
 */
export function calculateFitness(agent: Agent, world: WorldState, config: WorldConfig): number {
  const baseDistance = world.scrollX;
  
  // Bonus for staying alive longer (exponential reward)
  const survivalBonus = Math.pow(baseDistance / 100, 1.2);
  
  // Bonus for being closer to the center of gaps
  const { ballX, pipes, scrollX } = world;
  const nextPipe = pipes.find(pipe => pipe.x - scrollX > ballX - config.pipeWidth);
  
  let gapCenterBonus = 0;
  if (nextPipe) {
    const distanceFromGapCenter = Math.abs(agent.y - nextPipe.gapCenterY);
    const maxDistance = config.gapHeight / 2;
    const centeringScore = Math.max(0, 1 - distanceFromGapCenter / maxDistance);
    gapCenterBonus = centeringScore * 10; // Small but meaningful bonus
  }
  
  // Penalty for excessive movement (encourage smooth control)
  const movementPenalty = Math.abs(agent.vy) * 0.1;
  
  // Count pipes passed for additional discrete reward
  const pipesPassed = pipes.filter(pipe => pipe.x < ballX + scrollX).length;
  const pipeBonus = pipesPassed * 50;
  
  return baseDistance + survivalBonus + gapCenterBonus + pipeBonus - movementPenalty;
}

/**
 * Get the next upcoming pipe for visualization
 */
export function getNextPipe(world: WorldState, config: WorldConfig): Pipe | null {
  const { ballX, pipes, scrollX } = world;
  
  const nextPipe = pipes
    .filter(pipe => pipe.x - scrollX > ballX - config.pipeWidth)
    .sort((a, b) => a.x - b.x)[0];
    
  return nextPipe || null;
}
