# Flappy-Ball RL

A reinforcement learning demonstration where AI agents learn to play a Flappy Bird-like game using evolutionary neural networks.

## Inspiration

This project is heavily inspired by [this tweet from @TanayVasishtha](https://x.com/tanayvasishtha/status/1957363146240545216?s=46)

## 🎯 Overview

This project implements a population-based evolutionary learning system where hundreds of neural network agents simultaneously learn to navigate through moving obstacles. The agents use simple feed-forward networks and evolve over generations through genetic algorithms with fitness-based selection.

## 🚀 Features

- **Population Training**: 50-500 AI agents learning simultaneously
- **Real-time Visualization**: Watch agents learn and improve over generations
- **Interactive Controls**: Adjust physics, neural network parameters, and evolution settings
- **Performance Analytics**: Live fitness charts and generation statistics
- **Persistence**: Save and load the best-performing agents
- **Deterministic**: Fully reproducible results with seed-based randomness

## 🧠 AI Architecture

### Neural Network

- **Input Layer**: 6 neurons (position, velocity, gap information)
- **Hidden Layers**: 8 → 4 neurons with tanh activation
- **Output Layer**: 1 neuron with sigmoid activation (jump probability)

### Evolution Strategy

- **Selection**: Elite preservation + rank-based selection
- **Mutation**: Gaussian noise with adaptive decay
- **Diversity**: Random genome injection each generation
- **Fitness**: Survival distance through the obstacle course

## 🎮 Controls

### Keyboard Shortcuts

- `P` - Pause/Resume training
- `R` - Reset population and restart
- `B` - Playback best agent (demo mode)

### UI Controls

- **Population Settings**: Size, action threshold, mutation parameters
- **Physics**: Gravity, jump impulse, terminal velocity
- **World**: Scroll speed, gap height, pipe spacing
- **Performance**: Steps per frame, visualization options

## 📊 Game Mechanics

### World Physics

- **Gravity**: Constant downward acceleration
- **Jump**: Instantaneous upward velocity impulse
- **Collision**: Ball radius vs. pipe boundaries
- **Scrolling**: Fixed horizontal movement speed

### Pipe Generation

- **Gap Height**: Constant opening size
- **Vertical Position**: Smooth random walk within bounds
- **Spacing**: Regular horizontal intervals
- **Generation**: Procedural, deterministic based on seed

## 🛠️ Technical Implementation

### Technologies

- **React 19** + **TypeScript** - UI framework
- **Vite** - Build tool and dev server
- **Canvas 2D API** - High-performance rendering
- **Vitest** - Testing framework

### Architecture

- **Modular Design**: Separate concerns for NN, evolution, world, rendering
- **Zero Dependencies**: Custom implementations for RNG, math utilities
- **Type Safety**: Full TypeScript coverage with strict mode
- **Performance**: 60 FPS with hundreds of agents

### Key Modules

- `game/nn.ts` - Neural network forward pass and genome handling
- `game/evolve.ts` - Genetic algorithm implementation
- `game/world.ts` - Physics simulation and collision detection
- `game/sim.ts` - Training loop orchestration
- `game/render.ts` - Canvas rendering optimizations

## 🏃‍♂️ Getting Started

### Prerequisites

- Node.js 18+
- pnpm (recommended) or npm

### Installation

```bash
# Clone the repository
git clone <repository-url>
cd auto-flappy

# Install dependencies
pnpm install

# Start development server
pnpm dev

# Run tests
pnpm test

# Build for production
pnpm build
```

### Usage

1. Open <http://localhost:5173> in your browser
2. Click "Start" to begin training
3. Adjust parameters in the control panel
4. Watch agents evolve and improve over generations!

## 📈 Training Tips

### Optimal Settings

- **Population Size**: 200-300 for good diversity vs. performance
- **Elite Count**: 10-20% of population
- **Mutation Sigma**: Start at 0.2, let it decay naturally
- **Gap Height**: 140px provides moderate difficulty

### Debugging

- Use "Show All Agents" to see population diversity
- Monitor mutation sigma - too low = stagnation, too high = chaos
- Save best genomes when you find good performers
- Try different seeds for varied training scenarios

## 🔬 Experiments

Try these variations to explore different learning dynamics:

1. **Difficulty Scaling**: Gradually reduce gap height over generations
2. **Multi-Objective**: Add speed bonus to fitness function
3. **Curriculum Learning**: Start with easier pipe spacing
4. **Network Architecture**: Experiment with different layer sizes
5. **Selection Pressure**: Vary elite count and mutation rates

## 📋 Performance Notes

### Optimization Features

- Efficient collision detection using spatial bounds
- Minimal garbage collection through object reuse
- Canvas rendering optimizations (off-screen culling)
- Configurable simulation speed (steps per frame)

### Browser Compatibility

- Modern browsers with Canvas 2D support
- Recommended: Chrome/Firefox for best performance
- Mobile: Basic functionality, desktop recommended for full experience

## 🧪 Testing

Comprehensive test suite covering:

- Neural network determinism and output bounds
- Evolution algorithm correctness and population invariants  
- World physics and collision detection edge cases
- Genetic operators (selection, mutation, crossover)

```bash
# Run all tests
pnpm test

# Watch mode for development
pnpm test:watch
```

## 🎯 Future Enhancements

- **Policy Gradient Methods**: Compare with REINFORCE/PPO
- **Multi-Agent Scenarios**: Competitive/cooperative variants
- **Neural Architecture Search**: Evolve network topology
- **Transfer Learning**: Pre-trained agents for different environments
- **Real-time Analysis**: Network visualization and weight evolution

## 📜 License

MIT License - feel free to experiment and extend!
