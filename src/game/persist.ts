import type { Genome, PersistenceData, GameConfig } from './types';

const STORAGE_KEY = 'flappyball.best';

/**
 * Save the best genome to localStorage
 */
export function saveBest(
  genome: Genome,
  fitness: number,
  generation: number,
  config: GameConfig
): void {
  const data: PersistenceData = {
    genome,
    fitness,
    generation,
    timestamp: Date.now(),
    config,
  };
  
  try {
    const json = JSON.stringify(data);
    localStorage.setItem(STORAGE_KEY, json);
  } catch (error) {
    console.error('Failed to save best genome:', error);
  }
}

/**
 * Load the best genome from localStorage
 */
export function loadBest(): PersistenceData | null {
  try {
    const json = localStorage.getItem(STORAGE_KEY);
    if (!json) return null;
    
    const data = JSON.parse(json) as PersistenceData;
    
    // Validate the data structure
    if (!isValidPersistenceData(data)) {
      console.warn('Invalid persistence data format, ignoring');
      return null;
    }
    
    return data;
  } catch (error) {
    console.error('Failed to load best genome:', error);
    return null;
  }
}

/**
 * Export best genome as JSON string for sharing
 */
export function exportBest(): string | null {
  const data = loadBest();
  if (!data) return null;
  
  try {
    return JSON.stringify(data, null, 2);
  } catch (error) {
    console.error('Failed to export best genome:', error);
    return null;
  }
}

/**
 * Import best genome from JSON string
 */
export function importBest(json: string): boolean {
  try {
    const data = JSON.parse(json) as PersistenceData;
    
    if (!isValidPersistenceData(data)) {
      console.error('Invalid import data format');
      return false;
    }
    
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (error) {
    console.error('Failed to import best genome:', error);
    return false;
  }
}

/**
 * Clear saved data
 */
export function clearSaved(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    console.error('Failed to clear saved data:', error);
  }
}

/**
 * Check if persistence data has the expected structure
 */
function isValidPersistenceData(data: unknown): data is PersistenceData {
  if (!data || typeof data !== 'object') return false;
  
  const obj = data as Record<string, unknown>;
  
  // Check required fields
  if (!obj.genome || typeof obj.genome !== 'object') return false;
  
  const genome = obj.genome as Record<string, unknown>;
  if (!genome.weights || !(genome.weights instanceof Array)) return false;
  if (typeof genome.seed !== 'number') return false;
  
  if (typeof obj.fitness !== 'number') return false;
  if (typeof obj.generation !== 'number') return false;
  if (typeof obj.timestamp !== 'number') return false;
  
  // Config validation (basic)
  if (!obj.config || typeof obj.config !== 'object') return false;
  
  return true;
}

/**
 * Get storage usage information
 */
export function getStorageInfo(): {
  hasData: boolean;
  size: number;
  lastSaved: Date | null;
} {
  const data = loadBest();
  
  if (!data) {
    return { hasData: false, size: 0, lastSaved: null };
  }
  
  const json = localStorage.getItem(STORAGE_KEY) || '';
  
  return {
    hasData: true,
    size: new Blob([json]).size,
    lastSaved: new Date(data.timestamp),
  };
}

/**
 * Convert genome to a shareable format (base64 encoded)
 */
export function genomeToShareCode(genome: Genome): string {
  try {
    const data = {
      weights: Array.from(genome.weights),
      seed: genome.seed,
    };
    const json = JSON.stringify(data);
    return btoa(json);
  } catch (error) {
    console.error('Failed to create share code:', error);
    return '';
  }
}

/**
 * Parse a share code back to a genome
 */
export function shareCodeToGenome(shareCode: string): Genome | null {
  try {
    const json = atob(shareCode);
    const data = JSON.parse(json);
    
    if (!Array.isArray(data.weights) || typeof data.seed !== 'number') {
      return null;
    }
    
    return {
      weights: new Float32Array(data.weights),
      seed: data.seed,
    };
  } catch (error) {
    console.error('Failed to parse share code:', error);
    return null;
  }
}
