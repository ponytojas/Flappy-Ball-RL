import { describe, it, expect } from 'vitest';
import { randomGenome, forward, decodeGenome, encodeGenome, cloneGenome, getExpectedWeightCount } from '../src/game/nn';
import { NETWORK_ARCHITECTURE } from '../src/game/config';

describe('Neural Network', () => {
  describe('randomGenome', () => {
    it('creates genome with correct weight count', () => {
      const genome = randomGenome(42);
      const expectedCount = getExpectedWeightCount();
      expect(genome.weights.length).toBe(expectedCount);
    });

    it('produces deterministic results with same seed', () => {
      const genome1 = randomGenome(42);
      const genome2 = randomGenome(42);
      
      expect(genome1.weights.length).toBe(genome2.weights.length);
      for (let i = 0; i < genome1.weights.length; i++) {
        expect(genome1.weights[i]).toBeCloseTo(genome2.weights[i], 10);
      }
    });

    it('produces different results with different seeds', () => {
      const genome1 = randomGenome(42);
      const genome2 = randomGenome(43);
      
      let differences = 0;
      for (let i = 0; i < genome1.weights.length; i++) {
        if (Math.abs(genome1.weights[i] - genome2.weights[i]) > 0.001) {
          differences++;
        }
      }
      
      expect(differences).toBeGreaterThan(0);
    });
  });

  describe('forward', () => {
    it('produces deterministic output for same inputs', () => {
      const genome = randomGenome(42);
      const inputs = [0.1, -0.2, 0.3, -0.4, 0.5, -0.6, 0.7, -0.8];
      
      const output1 = forward(genome, inputs);
      const output2 = forward(genome, inputs);
      
      expect(output1).toBe(output2);
    });

    it('produces output in valid range [0, 1]', () => {
      const genome = randomGenome(42);
      const inputs = [0.1, -0.2, 0.3, -0.4, 0.5, -0.6, 0.7, -0.8];
      
      const output = forward(genome, inputs);
      
      expect(output).toBeGreaterThanOrEqual(0);
      expect(output).toBeLessThanOrEqual(1);
    });

    it('handles extreme input values', () => {
      const genome = randomGenome(42);
      const extremeInputs = [-10, 10, -5, 5, 0, 1, -1, 0.5];
      
      const output = forward(genome, extremeInputs);
      
      expect(output).toBeGreaterThanOrEqual(0);
      expect(output).toBeLessThanOrEqual(1);
      expect(Number.isFinite(output)).toBe(true);
    });

    it('throws error for wrong input count', () => {
      const genome = randomGenome(42);
      const wrongInputs = [0.1, -0.2]; // Too few inputs
      
      expect(() => forward(genome, wrongInputs)).toThrow();
    });

    it('produces different outputs for different inputs', () => {
      const genome = randomGenome(42);
      const inputs1 = [0.1, -0.2, 0.3, -0.4, 0.5, -0.6, 0.7, -0.8];
      const inputs2 = [0.6, -0.5, 0.4, -0.3, 0.2, -0.1, 0.1, 0.9];
      
      const output1 = forward(genome, inputs1);
      const output2 = forward(genome, inputs2);
      
      expect(output1).not.toBe(output2);
    });
  });

  describe('encode/decode', () => {
    it('decoding and encoding preserves genome', () => {
      const original = randomGenome(42);
      const decoded = decodeGenome(original);
      const encoded = encodeGenome(decoded.layers, original.seed);
      
      expect(encoded.weights.length).toBe(original.weights.length);
      expect(encoded.seed).toBe(original.seed);
      
      for (let i = 0; i < original.weights.length; i++) {
        expect(encoded.weights[i]).toBeCloseTo(original.weights[i], 10);
      }
    });

    it('decoded weights match expected structure', () => {
      const genome = randomGenome(42);
      const decoded = decodeGenome(genome);
      
      // Check layer count
      expect(decoded.layers).toHaveLength(NETWORK_ARCHITECTURE.hiddenSizes.length + 1);
      
      // Check each layer dimensions
      const expectedSizes = [
        NETWORK_ARCHITECTURE.inputSize,
        ...NETWORK_ARCHITECTURE.hiddenSizes,
        NETWORK_ARCHITECTURE.outputSize
      ];
      
      for (let i = 0; i < decoded.layers.length; i++) {
        const layer = decoded.layers[i];
        expect(layer.weights.length).toBe(expectedSizes[i + 1]); // output size
        expect(layer.biases.length).toBe(expectedSizes[i + 1]); // bias count
        for (const weights of layer.weights) {
          expect(weights.length).toBe(expectedSizes[i]); // input size
        }
      }
    });

    it('produces same output after encode/decode cycle', () => {
      const original = randomGenome(42);
      const inputs = [0.1, -0.2, 0.3, -0.4, 0.5, -0.6, 0.7, -0.8];
      
      const originalOutput = forward(original, inputs);
      
      const decoded = decodeGenome(original);
      const reencoded = encodeGenome(decoded.layers, original.seed);
      const reencodedOutput = forward(reencoded, inputs);
      
      expect(reencodedOutput).toBeCloseTo(originalOutput, 10);
    });
  });

  describe('cloneGenome', () => {
    it('creates independent copy', () => {
      const original = randomGenome(42);
      const clone = cloneGenome(original);
      
      expect(clone.weights.length).toBe(original.weights.length);
      expect(clone.seed).toBe(original.seed);
      
      // Verify values are equal
      for (let i = 0; i < original.weights.length; i++) {
        expect(clone.weights[i]).toBe(original.weights[i]);
      }
      
      // Verify arrays are different instances
      expect(clone.weights).not.toBe(original.weights);
      
      // Verify modifying clone doesn't affect original
      clone.weights[0] = 999;
      expect(original.weights[0]).not.toBe(999);
    });

    it('cloned genome produces same output', () => {
      const original = randomGenome(42);
      const clone = cloneGenome(original);
      const inputs = [0.1, -0.2, 0.3, -0.4, 0.5, -0.6, 0.7, -0.8];
      
      const originalOutput = forward(original, inputs);
      const cloneOutput = forward(clone, inputs);
      
      expect(cloneOutput).toBe(originalOutput);
    });

    it('handles empty weights array', () => {
      const emptyGenome = { weights: new Float32Array(0), seed: 42 };
      const clone = cloneGenome(emptyGenome);
      
      expect(clone.weights.length).toBe(0);
      expect(clone.seed).toBe(42);
      expect(clone.weights).not.toBe(emptyGenome.weights);
    });
  });

  describe('getExpectedWeightCount', () => {
    it('calculates correct weight count for architecture', () => {
      const count = getExpectedWeightCount();
      
      // Manual calculation: 8→12 (8*12 + 12), 12→6 (12*6 + 6), 6→1 (6*1 + 1)
      const expected = (8 * 12 + 12) + (12 * 6 + 6) + (6 * 1 + 1);
      expect(count).toBe(expected);
    });
  });
});
