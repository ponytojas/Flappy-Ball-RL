# Neural Network Learning Algorithm Improvements

## Problem Analysis

The original evolutionary algorithm had several issues preventing effective learning:

### Issues Identified

1. **Poor Selection Strategy**: Used aggressive exponential rank-based selection causing rapid loss of diversity
2. **Destructive Mutation**: Random weight resets (2% chance) and large mutations (10% chance) destroyed good solutions  
3. **Restrictive Weight Clamping**: [-3, 3] range was too limiting for some network topologies
4. **Quick Sigma Decay**: Mutation rate decreased too rapidly, reducing exploration over time
5. **No Crossover**: Missing genetic recombination benefits
6. **Fixed Mutation Strategy**: No adaptation based on learning progress

## Improvements Implemented

### 1. Enhanced Genetic Algorithm

- **Tournament Selection**: Replaced exponential rank-based selection with tournament selection for better diversity preservation
- **Uniform Crossover**: Added genetic crossover with configurable rate (default 70%)
- **Adaptive Mutation**: Mutation rate increases when no progress is made for several generations
- **Improved Weight Bounds**: Extended to [-5, 5] for more expressive networks
- **Elite Preservation**: Better preservation of top performers

### 2. Multiple Algorithm Options

#### Genetic Algorithm (Improved)

- Uses tournament selection and crossover
- Adaptive mutation based on progress
- Best for balanced exploration and exploitation

#### Evolution Strategy (ES)

- Self-adaptive mutation with individual step sizes
- μ+λ strategy: keeps best μ parents, generates λ offspring
- Excellent for fine-tuning and local optimization

#### Differential Evolution (DE)

- Creates trial vectors using difference vectors
- Adaptive scaling factor based on population diversity
- Good for continuous optimization problems

#### Particle Swarm Optimization (PSO)

- Maintains velocity vectors for each particle
- Balances personal best and global best guidance
- Effective for rapid convergence to good solutions

### 3. Improved Neural Network Inputs

- Expanded from 6 to 8 inputs for better environmental awareness
- Added distance from ceiling and ground
- Better normalization of input values

### 4. Enhanced Fitness Function

- Exponential survival bonus rewards longer survival
- Gap centering bonus encourages smooth navigation
- Pipe passing bonus for discrete achievements
- Movement penalty discourages erratic behavior

## Configuration Options

### Algorithm Selection

```typescript
algorithm: 'genetic-algorithm' | 'evolution-strategy' | 'differential-evolution' | 'particle-swarm'
```

### Genetic Algorithm Parameters

- `crossoverRate`: Probability of crossover (0.0-1.0, default: 0.7)
- `tournamentSize`: Size of tournament selection (2-10, default: 5)
- `adaptiveMutation`: Enable adaptive mutation (default: true)

### Differential Evolution Parameters

- `f`: Scaling factor for difference vectors (0.1-2.0, default: 0.8)
- `cr`: Crossover probability (0.1-1.0, default: 0.9)

### Particle Swarm Parameters

- `c1`: Cognitive parameter - attraction to personal best (0.5-4.0, default: 2.0)
- `c2`: Social parameter - attraction to global best (0.5-4.0, default: 2.0)
- `w`: Inertia weight - momentum preservation (0.1-1.0, default: 0.9)

## Expected Performance Improvements

### Consistency

- Reduced fitness variance between generations
- More stable learning progression
- Better preservation of good solutions

### Learning Speed

- Faster initial learning with improved algorithms
- Better fine-tuning in later generations
- Adaptive strategies respond to learning plateaus

### Final Performance

- Higher maximum fitness achievable
- More robust solutions that generalize better
- Smoother agent behavior

## Usage Recommendations

### For Fast Learning

- Use **Genetic Algorithm** with high crossover rate (0.8+)
- Enable adaptive mutation
- Higher tournament size (7-10)

### For Fine-Tuning

- Use **Evolution Strategy** with smaller population
- Lower mutation sigma (0.1-0.2)
- Higher elite count

### For Exploration

- Use **Differential Evolution** with higher F value (1.0+)
- Lower crossover rate (0.5-0.7)

### For Quick Convergence

- Use **Particle Swarm** with balanced c1/c2 (2.0 each)
- Higher inertia weight (0.9+)

## Testing and Validation

All algorithms include comprehensive test suites covering:

- Population size preservation
- Elite maintenance
- Algorithm-specific mechanics
- Cross-generational consistency
- Performance improvements over time

The improved system maintains backward compatibility while offering significantly better learning capabilities through multiple proven optimization algorithms.
