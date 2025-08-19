import type { WorldState, Agent, GameConfig } from './types';
import { UI_CONFIG } from './config';
import { getNextPipe } from './world';

/**
 * Set up canvas with proper DPI scaling
 */
export function setupCanvas(canvas: HTMLCanvasElement, width: number, height: number): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to get 2D context');
  }

  const dpr = window.devicePixelRatio || 1;
  
  // Set canvas size
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  
  // Scale context to handle DPI
  ctx.scale(dpr, dpr);
  
  return ctx;
}

/**
 * Clear canvas with background color
 */
export function clearCanvas(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  ctx.fillStyle = UI_CONFIG.BACKGROUND_COLOR;
  ctx.fillRect(0, 0, width, height);
}

/**
 * Draw pipes on the canvas
 */
export function drawPipes(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  config: GameConfig
): void {
  const { pipes, scrollX } = world;
  const { pipeWidth, gapHeight } = config.world;
  
  ctx.fillStyle = UI_CONFIG.PIPE_COLOR;
  
  for (const pipe of pipes) {
    const x = pipe.x - scrollX;
    
    // Skip pipes that are off screen
    if (x + pipeWidth < 0 || x > config.world.canvasWidth) {
      continue;
    }
    
    const gapTop = pipe.gapCenterY - gapHeight / 2;
    const gapBottom = pipe.gapCenterY + gapHeight / 2;
    
    // Draw top pipe
    ctx.fillRect(x, 0, pipeWidth, gapTop);
    
    // Draw bottom pipe
    ctx.fillRect(x, gapBottom, pipeWidth, config.world.canvasHeight - gapBottom);
    
    // Draw gap highlight (optional visual aid)
    ctx.fillStyle = UI_CONFIG.GAP_COLOR;
    ctx.fillRect(x, gapTop, pipeWidth, gapHeight);
    ctx.fillStyle = UI_CONFIG.PIPE_COLOR;
  }
}

/**
 * Draw all agents
 */
export function drawAgents(
  ctx: CanvasRenderingContext2D,
  agents: readonly Agent[],
  config: GameConfig,
  options: {
    highlightBest?: boolean;
    showAll?: boolean;
    bestAgentId?: number;
  } = {}
): void {
  const { highlightBest = true, showAll = true, bestAgentId } = options;
  const ballX = 160; // Fixed ball position
  const radius = config.physics.ballRadius;
  
  // Draw all agents as small dots first
  if (showAll) {
    ctx.fillStyle = UI_CONFIG.GHOST_AGENT_COLOR;
    for (const agent of agents) {
      if (!agent.isAlive) continue;
      
      ctx.beginPath();
      ctx.arc(ballX, agent.y, radius * 0.7, 0, 2 * Math.PI); // Slightly larger
      ctx.fill();
    }
  }
  
  // Draw regular agents (make them more visible)
  if (!showAll && agents.length > 0) {
    // In performance mode, just draw the best few
    const topAgents = agents
      .filter(a => a.isAlive)
      .sort((a, b) => b.fitness - a.fitness)
      .slice(0, 10);
    
    ctx.fillStyle = UI_CONFIG.AGENT_COLOR;
    for (const agent of topAgents) {
      ctx.beginPath();
      ctx.arc(ballX, agent.y, radius * 0.9, 0, 2 * Math.PI); // Make them larger
      ctx.fill();
    }
  }
  
  // Highlight best agent (always visible and prominent)
  if (highlightBest && bestAgentId !== undefined) {
    const bestAgent = agents.find(a => a.id === bestAgentId);
    if (bestAgent && bestAgent.isAlive) {
      // Draw a larger, more prominent best agent
      ctx.fillStyle = UI_CONFIG.ELITE_HIGHLIGHT_COLOR;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3; // Thicker border
      
      ctx.beginPath();
      ctx.arc(ballX, bestAgent.y, radius * 1.2, 0, 2 * Math.PI); // Larger radius
      ctx.fill();
      ctx.stroke();
      
      // Add a subtle glow effect
      ctx.shadowColor = UI_CONFIG.ELITE_HIGHLIGHT_COLOR;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(ballX, bestAgent.y, radius * 1.2, 0, 2 * Math.PI);
      ctx.fill();
      ctx.shadowBlur = 0; // Reset shadow
    }
  }
}

/**
 * Draw HUD information
 */
export function drawHUD(
  ctx: CanvasRenderingContext2D,
  _config: GameConfig,
  data: {
    generation: number;
    aliveCount: number;
    bestFitness: number;
    bestEver: number;
    tick: number;
    fps?: number;
  }
): void {
  const { generation, aliveCount, bestFitness, bestEver, tick, fps } = data;
  
  ctx.fillStyle = '#ffffff';
  ctx.font = '14px monospace';
  ctx.textAlign = 'left';
  
  const lines = [
    `Generation: ${generation}`,
    `Alive: ${aliveCount}`,
    `Best: ${Math.floor(bestFitness)}`,
    `Best Ever: ${Math.floor(bestEver)}`,
    `Tick: ${tick}`,
  ];
  
  if (fps !== undefined) {
    lines.push(`FPS: ${Math.round(fps)}`);
  }
  
  const x = 10;
  let y = 20;
  const lineHeight = 18;
  
  // Draw background
  ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
  ctx.fillRect(x - 5, y - 15, 150, lines.length * lineHeight + 10);
  
  // Draw text
  ctx.fillStyle = '#ffffff';
  for (const line of lines) {
    ctx.fillText(line, x, y);
    y += lineHeight;
  }
}

/**
 * Draw upcoming pipes preview
 */
export function drawPipePreview(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  config: GameConfig
): void {
  const nextPipe = getNextPipe(world, config.world);
  if (!nextPipe) return;
  
  const previewX = config.world.canvasWidth - 100;
  const previewY = 50;
  const previewWidth = 80;
  const previewHeight = 60;
  
  // Draw preview background
  ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
  ctx.fillRect(previewX, previewY, previewWidth, previewHeight);
  
  // Draw mini pipe
  const pipeX = nextPipe.x - world.scrollX;
  const distance = Math.max(0, pipeX - world.ballX);
  
  ctx.fillStyle = UI_CONFIG.PIPE_COLOR;
  ctx.font = '12px monospace';
  ctx.fillText(`Next: ${Math.floor(distance)}px`, previewX + 5, previewY + 15);
  
  // Draw gap position indicator
  const gapY = (nextPipe.gapCenterY / config.world.canvasHeight) * previewHeight;
  ctx.fillStyle = UI_CONFIG.GAP_COLOR;
  ctx.fillRect(previewX + previewWidth - 10, previewY + gapY - 5, 8, 10);
}

/**
 * Draw debug information for neural network
 */
export function drawDebugInfo(
  ctx: CanvasRenderingContext2D,
  _agent: Agent,
  inputs: readonly number[],
  output: number,
  config: GameConfig
): void {
  const debugX = config.world.canvasWidth - 200;
  const debugY = config.world.canvasHeight - 150;
  
  // Background
  ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
  ctx.fillRect(debugX, debugY, 190, 140);
  
  // Title
  ctx.fillStyle = '#ffffff';
  ctx.font = '12px monospace';
  ctx.fillText('Neural Network Debug', debugX + 5, debugY + 15);
  
  // Inputs
  ctx.font = '10px monospace';
  const inputLabels = ['Y pos', 'Y vel', 'Gap Y', 'Gap dist', 'Gap height', 'Next gap'];
  
  for (let i = 0; i < inputs.length; i++) {
    const y = debugY + 30 + i * 12;
    const value = inputs[i].toFixed(3);
    ctx.fillText(`${inputLabels[i]}: ${value}`, debugX + 5, y);
  }
  
  // Output
  ctx.fillStyle = output > config.evolution.actionThreshold ? '#ff6b6b' : '#ffffff';
  ctx.font = '12px monospace';
  ctx.fillText(`Jump: ${output.toFixed(3)}`, debugX + 5, debugY + 125);
}

/**
 * Main render function
 */
export function render(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  agents: readonly Agent[],
  config: GameConfig,
  hudData: {
    generation: number;
    aliveCount: number;
    bestFitness: number;
    bestEver: number;
    tick: number;
    fps?: number;
  },
  options: {
    showAllAgents?: boolean;
    showDebug?: boolean;
    bestAgentId?: number;
  } = {}
): void {
  const { showAllAgents = true, showDebug = false, bestAgentId } = options;
  
  // Clear canvas
  clearCanvas(ctx, config.world.canvasWidth, config.world.canvasHeight);
  
  // Draw world elements
  drawPipes(ctx, world, config);
  
  // Draw agents
  drawAgents(ctx, agents, config, {
    highlightBest: true,
    showAll: showAllAgents,
    bestAgentId,
  });
  
  // Draw UI elements
  drawHUD(ctx, config, hudData);
  
  // Debug mode
  if (showDebug && bestAgentId !== undefined) {
    const bestAgent = agents.find(a => a.id === bestAgentId);
    if (bestAgent) {
      // This would require importing getNetworkInputs and forward from other modules
      // For now, skip debug rendering to avoid circular dependencies
    }
  }
}
