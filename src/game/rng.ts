/**
 * Seedable pseudo-random number generator using mulberry32 algorithm.
 * Provides deterministic random numbers for reproducible game behavior.
 */
export class SeededRNG {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0; // Ensure 32-bit unsigned integer
  }

  /**
   * Generate next random number in range [0, 1)
   */
  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /**
   * Generate random integer in range [min, max)
   */
  nextInt(min: number, max: number): number {
    return Math.floor(this.next() * (max - min)) + min;
  }

  /**
   * Generate random float in range [min, max)
   */
  nextFloat(min: number, max: number): number {
    return this.next() * (max - min) + min;
  }

  /**
   * Generate random number from normal distribution (Box-Muller transform)
   */
  nextGaussian(mean = 0, stddev = 1): number {
    if (this.spare !== undefined) {
      const result = this.spare;
      this.spare = undefined;
      return result * stddev + mean;
    }

    const u = this.next();
    const v = this.next();
    const z0 = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    const z1 = Math.sqrt(-2 * Math.log(u)) * Math.sin(2 * Math.PI * v);
    
    this.spare = z1;
    return z0 * stddev + mean;
  }

  private spare?: number;

  /**
   * Get current seed state (for serialization)
   */
  getSeed(): number {
    return this.state;
  }

  /**
   * Reset to a new seed
   */
  reseed(seed: number): void {
    this.state = seed >>> 0;
    this.spare = undefined;
  }
}

/**
 * Create a new seeded RNG instance
 */
export function createRNG(seed: number): SeededRNG {
  return new SeededRNG(seed);
}
