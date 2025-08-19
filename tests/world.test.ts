import { describe, it, expect } from 'vitest';
import { 
  initWorld, 
  updateWorld, 
  checkCollision,
  getNetworkInputs,
  calculateFitness,
  getNextPipe 
} from '../src/game/world';
import { randomGenome } from '../src/game/nn';
import type { WorldConfig, PhysicsConfig, Agent } from '../src/game/types';

const mockWorldConfig: WorldConfig = {
  canvasWidth: 640,
  canvasHeight: 480,
  scrollSpeed: 2,
  pipeWidth: 60,
  pipeSpacing: 220,
  gapHeight: 140,
};

const mockPhysicsConfig: PhysicsConfig = {
  gravity: 0.5,
  jumpImpulse: -8,
  terminalVelocity: 12,
  ballRadius: 6,
};

describe('World System', () => {
  describe('initWorld', () => {
    it('creates initial world state', () => {
      const world = initWorld(mockWorldConfig, 42);
      
      expect(world.pipes.length).toBeGreaterThan(0);
      expect(world.scrollX).toBe(0);
      expect(world.ballX).toBe(160);
    });

    it('generates pipes across visible area', () => {
      const world = initWorld(mockWorldConfig, 42);
      
      // Should have pipes covering the screen plus some ahead
      const rightmostPipe = Math.max(...world.pipes.map(p => p.x));
      expect(rightmostPipe).toBeGreaterThan(mockWorldConfig.canvasWidth);
    });

    it('generates deterministic pipe positions with same seed', () => {
      const world1 = initWorld(mockWorldConfig, 42);
      const world2 = initWorld(mockWorldConfig, 42);
      
      expect(world1.pipes.length).toBe(world2.pipes.length);
      
      for (let i = 0; i < world1.pipes.length; i++) {
        expect(world1.pipes[i].x).toBe(world2.pipes[i].x);
        expect(world1.pipes[i].gapCenterY).toBe(world2.pipes[i].gapCenterY);
      }
    });

    it('keeps all gaps within screen bounds', () => {
      const world = initWorld(mockWorldConfig, 42);
      
      for (const pipe of world.pipes) {
        const gapTop = pipe.gapCenterY - mockWorldConfig.gapHeight / 2;
        const gapBottom = pipe.gapCenterY + mockWorldConfig.gapHeight / 2;
        
        expect(gapTop).toBeGreaterThanOrEqual(0);
        expect(gapBottom).toBeLessThanOrEqual(mockWorldConfig.canvasHeight);
      }
    });
  });

  describe('updateWorld', () => {
    it('scrolls world forward', () => {
      const world = initWorld(mockWorldConfig, 42);
      const updatedWorld = updateWorld(world, mockWorldConfig, 42);
      
      expect(updatedWorld.scrollX).toBe(world.scrollX + mockWorldConfig.scrollSpeed);
    });

    it('removes off-screen pipes', () => {
      const world = initWorld(mockWorldConfig, 42);
      
      // Scroll far enough to remove some pipes
      let updatedWorld = world;
      for (let i = 0; i < 100; i++) {
        updatedWorld = updateWorld(updatedWorld, mockWorldConfig, 42 + i);
      }
      
      // Should have fewer pipes than initially (some removed)
      const leftmostPipe = Math.min(...updatedWorld.pipes.map(p => p.x));
      expect(leftmostPipe - updatedWorld.scrollX).toBeGreaterThanOrEqual(-100);
    });

    it('generates new pipes ahead', () => {
      let world = initWorld(mockWorldConfig, 42);
      const initialPipeCount = world.pipes.length;
      
      // Scroll forward significantly to trigger new pipe generation
      for (let i = 0; i < 200; i++) {
        world = updateWorld(world, mockWorldConfig, 42 + i);
      }
      
      // Should have maintained pipes (some old removed, some new added)
      expect(world.pipes.length).toBeGreaterThanOrEqual(initialPipeCount - 2);
      
      // Should have pipes far ahead of current scroll position
      const rightmostPipe = Math.max(...world.pipes.map(p => p.x));
      const expectedMinimum = world.scrollX + mockWorldConfig.canvasWidth + mockWorldConfig.pipeSpacing;
      expect(rightmostPipe).toBeGreaterThan(expectedMinimum);
    });

    it('maintains pipes ahead of visible area', () => {
      const world = initWorld(mockWorldConfig, 42);
      
      let updatedWorld = world;
      for (let i = 0; i < 20; i++) {
        updatedWorld = updateWorld(updatedWorld, mockWorldConfig, 42 + i);
        
        const rightmostPipe = Math.max(...updatedWorld.pipes.map(p => p.x));
        const screenRight = updatedWorld.scrollX + mockWorldConfig.canvasWidth;
        
        expect(rightmostPipe).toBeGreaterThan(screenRight + mockWorldConfig.pipeSpacing);
      }
    });
  });

  describe('checkCollision', () => {
    const createTestAgent = (y: number): Agent => ({
      id: 0,
      y,
      vy: 0,
      isAlive: true,
      fitness: 0,
      genome: randomGenome(42),
    });

    it('detects collision with top boundary', () => {
      const world = initWorld(mockWorldConfig, 42);
      const agent = createTestAgent(mockPhysicsConfig.ballRadius - 1);
      
      const collision = checkCollision(agent, world, mockWorldConfig, mockPhysicsConfig);
      expect(collision).toBe(true);
    });

    it('detects collision with bottom boundary', () => {
      const world = initWorld(mockWorldConfig, 42);
      const agent = createTestAgent(mockWorldConfig.canvasHeight - mockPhysicsConfig.ballRadius + 1);
      
      const collision = checkCollision(agent, world, mockWorldConfig, mockPhysicsConfig);
      expect(collision).toBe(true);
    });

    it('allows safe passage through gap', () => {
      const world = initWorld(mockWorldConfig, 42);
      
      // Find a pipe and position agent safely in its gap
      const testPipe = world.pipes.find(p => p.x - world.scrollX > world.ballX - mockWorldConfig.pipeWidth)!;
      const agent = createTestAgent(testPipe.gapCenterY);
      
      const collision = checkCollision(agent, world, mockWorldConfig, mockPhysicsConfig);
      expect(collision).toBe(false);
    });

    it('detects collision with pipe top', () => {
      // Create a specific world state for testing
      const world = {
        pipes: [{ x: 200, gapCenterY: 240 }], // Pipe aligned with ball
        scrollX: 40, // So pipe is at x=160 relative to screen (same as ballX)
        ballX: 160,
      };
      
      const gapTop = 240 - mockWorldConfig.gapHeight / 2; // 170
      const agent = createTestAgent(gapTop - mockPhysicsConfig.ballRadius - 1); // Should be in top pipe
      
      const collision = checkCollision(agent, world, mockWorldConfig, mockPhysicsConfig);
      expect(collision).toBe(true);
    });

    it('detects collision with pipe bottom', () => {
      // Create a specific world state for testing
      const world = {
        pipes: [{ x: 200, gapCenterY: 240 }], // Pipe aligned with ball
        scrollX: 40, // So pipe is at x=160 relative to screen (same as ballX)
        ballX: 160,
      };
      
      const gapBottom = 240 + mockWorldConfig.gapHeight / 2; // 310
      const agent = createTestAgent(gapBottom + mockPhysicsConfig.ballRadius + 1); // Should be in bottom pipe
      
      const collision = checkCollision(agent, world, mockWorldConfig, mockPhysicsConfig);
      expect(collision).toBe(true);
    });

    it('allows passage when not horizontally aligned with pipe', () => {
      const world = initWorld(mockWorldConfig, 42);
      
      // Position agent where no pipe overlaps horizontally
      const agent = createTestAgent(50); // Should be well above any pipe gap
      
      // Should not collide if not horizontally aligned with pipe
      const collision = checkCollision(agent, world, mockWorldConfig, mockPhysicsConfig);
      expect(collision).toBe(false);
    });
  });

  describe('getNetworkInputs', () => {
    it('returns correct number of inputs', () => {
      const world = initWorld(mockWorldConfig, 42);
      const agent: Agent = {
        id: 0,
        y: 240,
        vy: 0,
        isAlive: true,
        fitness: 0,
        genome: randomGenome(42),
      };
      
      const inputs = getNetworkInputs(agent, world, mockWorldConfig);
      expect(inputs.length).toBe(8);
    });

    it('normalizes inputs to valid ranges', () => {
      const world = initWorld(mockWorldConfig, 42);
      const agent: Agent = {
        id: 0,
        y: 240,
        vy: 5,
        isAlive: true,
        fitness: 0,
        genome: randomGenome(42),
      };
      
      const inputs = getNetworkInputs(agent, world, mockWorldConfig);
      
      // All inputs should be in reasonable ranges
      for (const input of inputs) {
        expect(Number.isFinite(input)).toBe(true);
        expect(input).toBeGreaterThanOrEqual(-1);
        expect(input).toBeLessThanOrEqual(1);
      }
    });

    it('produces different inputs for different agent states', () => {
      const world = initWorld(mockWorldConfig, 42);
      
      const agent1: Agent = {
        id: 0,
        y: 100,
        vy: -5,
        isAlive: true,
        fitness: 0,
        genome: randomGenome(42),
      };
      
      const agent2: Agent = {
        id: 1,
        y: 300,
        vy: 5,
        isAlive: true,
        fitness: 0,
        genome: randomGenome(43),
      };
      
      const inputs1 = getNetworkInputs(agent1, world, mockWorldConfig);
      const inputs2 = getNetworkInputs(agent2, world, mockWorldConfig);
      
      // Should be different due to different y position and velocity
      let differences = 0;
      for (let i = 0; i < inputs1.length; i++) {
        if (Math.abs(inputs1[i] - inputs2[i]) > 0.01) {
          differences++;
        }
      }
      
      expect(differences).toBeGreaterThan(0);
    });
  });

  describe('calculateFitness', () => {
    it('returns fitness based on multiple factors', () => {
      const world = { ...initWorld(mockWorldConfig, 42), scrollX: 1000 };
      const agent: Agent = {
        id: 0,
        y: 240,
        vy: 0,
        isAlive: true,
        fitness: 0,
        genome: randomGenome(42),
      };
      
      const fitness = calculateFitness(agent, world, mockWorldConfig);
      expect(fitness).toBeGreaterThan(1000); // Should be more than just scroll distance
    });

    it('fitness increases with scroll distance', () => {
      const world1 = { ...initWorld(mockWorldConfig, 42), scrollX: 500 };
      const world2 = { ...initWorld(mockWorldConfig, 42), scrollX: 1000 };
      const agent: Agent = {
        id: 0,
        y: 240,
        vy: 0,
        isAlive: true,
        fitness: 0,
        genome: randomGenome(42),
      };
      
      const fitness1 = calculateFitness(agent, world1, mockWorldConfig);
      const fitness2 = calculateFitness(agent, world2, mockWorldConfig);
      
      expect(fitness2).toBeGreaterThan(fitness1);
    });
  });

  describe('getNextPipe', () => {
    it('returns next pipe ahead of ball', () => {
      const world = initWorld(mockWorldConfig, 42);
      const nextPipe = getNextPipe(world, mockWorldConfig);
      
      expect(nextPipe).toBeDefined();
      if (nextPipe) {
        expect(nextPipe.x - world.scrollX).toBeGreaterThan(world.ballX - mockWorldConfig.pipeWidth);
      }
    });

    it('returns null when no pipes ahead', () => {
      // Create world with no pipes ahead
      const world = {
        pipes: [{ x: 50, gapCenterY: 240 }], // Pipe behind ball
        scrollX: 200,
        ballX: 160,
      };
      
      const nextPipe = getNextPipe(world, mockWorldConfig);
      expect(nextPipe).toBeNull();
    });

    it('returns closest pipe when multiple pipes ahead', () => {
      const world = {
        pipes: [
          { x: 400, gapCenterY: 240 },
          { x: 300, gapCenterY: 200 },
          { x: 500, gapCenterY: 280 },
        ],
        scrollX: 0,
        ballX: 160,
      };
      
      const nextPipe = getNextPipe(world, mockWorldConfig);
      expect(nextPipe).toBeDefined();
      if (nextPipe) {
        expect(nextPipe.x).toBe(300); // Closest pipe ahead
      }
    });
  });
});
