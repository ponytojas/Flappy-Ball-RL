/**
 * Flappy-Ball RL - A reinforcement learning game where AI agents learn to navigate through obstacles
 * 
 * This application demonstrates evolutionary reinforcement learning using a population of neural
 * network agents that learn to play a Flappy Bird-like game. The agents are trained using genetic
 * algorithms with selection, mutation, and elitism.
 * 
 * Features:
 * - Population of 50-500 AI agents with neural network brains
 * - Evolutionary learning with fitness-based selection
 * - Real-time visualization of training progress
 * - Configurable game physics and world parameters
 * - Save/load best performing agents
 * - Interactive controls for experimentation
 * 
 * Architecture:
 * - Feed-forward neural networks (6 inputs → 8 → 4 → 1 output)
 * - Fitness based on survival distance
 * - Mutation with adaptive sigma decay
 * - Elite preservation across generations
 */

import { useState, useRef, useEffect, useCallback } from 'react';
import type { GameConfig, SimulationState } from './game/types';
import { DEFAULT_CONFIG } from './game/config';
import { initSimulation, stepSimulation, resetSimulation, togglePause, toggleRunning } from './game/sim';
import { setupCanvas, render } from './game/render';
import { saveBest, loadBest, exportBest, importBest } from './game/persist';
import { useAnimationFrame } from './hooks/useAnimationFrame';
import { ControlsPanel } from './ui/ControlsPanel';
import { FitnessChart } from './ui/FitnessChart';
import './styles.css';

interface FitnessData {
  generation: number;
  fitness: number;
}

export default function App() {
  // Core state
  const [config, setConfig] = useState<GameConfig>(DEFAULT_CONFIG);
  const [simulation, setSimulation] = useState<SimulationState>(() => initSimulation(DEFAULT_CONFIG));
  const [fitnessHistory, setFitnessHistory] = useState<FitnessData[]>([]);
  const [mutationSigma, setMutationSigma] = useState(DEFAULT_CONFIG.evolution.mutationSigma);
  const [fps, setFps] = useState(0);
  const [isPlaybackMode, setIsPlaybackMode] = useState(false);

  // Refs
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const fpsRef = useRef({ lastTime: 0, frameCount: 0 });

  // Initialize canvas
  useEffect(() => {
    if (canvasRef.current) {
      ctxRef.current = setupCanvas(
        canvasRef.current,
        config.world.canvasWidth,
        config.world.canvasHeight
      );
    }
  }, [config.world.canvasWidth, config.world.canvasHeight]);

  // Load best genome on startup
  useEffect(() => {
    const saved = loadBest();
    if (saved) {
      console.log(`Loaded best genome: fitness ${saved.fitness}, generation ${saved.generation}`);
      setSimulation(prev => ({
        ...prev,
        bestEver: {
          genome: saved.genome,
          fitness: saved.fitness,
          generation: saved.generation,
        },
      }));
    }
  }, []);

  // Animation frame callback
  const frameCallback = useCallback(() => {
    if (!ctxRef.current) return;

    // Calculate FPS
    const currentTime = performance.now();
    fpsRef.current.frameCount++;
    if (currentTime - fpsRef.current.lastTime >= 1000) {
      setFps(fpsRef.current.frameCount);
      fpsRef.current.frameCount = 0;
      fpsRef.current.lastTime = currentTime;
    }

    // Step simulation multiple times per frame if configured
    let currentSim = simulation;
    let currentSigma = mutationSigma;

    for (let i = 0; i < config.stepsPerFrame; i++) {
      const result = stepSimulation(currentSim, config, currentSigma);
      currentSim = result.newState;
      currentSigma = result.newMutationSigma;

      // Handle generation completion
      if (result.generationResult) {
        const generationResult = result.generationResult;

        // Update fitness history
        setFitnessHistory(prev => [
          ...prev,
          { generation: generationResult.generation, fitness: generationResult.bestFitness }
        ].slice(-100)); // Keep last 100 generations

        // Auto-save best genome
        if (currentSim.bestEver) {
          saveBest(
            currentSim.bestEver.genome,
            currentSim.bestEver.fitness,
            currentSim.bestEver.generation,
            config
          );
        }
      }
    }

    // Update state
    setSimulation(currentSim);
    setMutationSigma(currentSigma);

    // Render
    const aliveAgents = currentSim.agents.filter(a => a.isAlive);
    const bestAgent = aliveAgents.reduce((best, agent) =>
      agent.fitness > best.fitness ? agent : best, aliveAgents[0]);

    render(ctxRef.current, currentSim.world, currentSim.agents, config, {
      generation: currentSim.generation,
      aliveCount: aliveAgents.length,
      bestFitness: bestAgent?.fitness || 0,
      bestEver: currentSim.bestEver?.fitness || 0,
      tick: currentSim.tick,
      fps,
    }, {
      showAllAgents: config.showAllAgents,
      bestAgentId: bestAgent?.id,
    });
  }, [simulation, config, mutationSigma, fps]);

  // Animation loop
  useAnimationFrame(frameCallback, simulation.isRunning && !simulation.isPaused);

  // Handlers
  const handleStart = useCallback(() => {
    setSimulation(prev => toggleRunning(prev));
  }, []);

  const handlePause = useCallback(() => {
    setSimulation(prev => togglePause(prev));
  }, []);

  const handleReset = useCallback(() => {
    const newSim = resetSimulation(config);
    setSimulation(newSim);
    setFitnessHistory([]);
    setMutationSigma(config.evolution.mutationSigma);
    setIsPlaybackMode(false);
  }, [config]);

  const handleConfigChange = useCallback((newConfig: GameConfig) => {
    setConfig(newConfig);
    // Reset simulation if running to apply new config
    if (simulation.isRunning) {
      const newSim = resetSimulation(newConfig);
      setSimulation(newSim);
      setFitnessHistory([]);
      setMutationSigma(newConfig.evolution.mutationSigma);
    }
  }, [simulation.isRunning]);

  const handleSaveBest = useCallback(() => {
    if (simulation.bestEver) {
      saveBest(
        simulation.bestEver.genome,
        simulation.bestEver.fitness,
        simulation.bestEver.generation,
        config
      );
      alert('Best genome saved!');
    } else {
      alert('No best genome to save yet.');
    }
  }, [simulation.bestEver, config]);

  const handleLoadBest = useCallback(() => {
    const saved = loadBest();
    if (saved) {
      setSimulation(prev => ({
        ...prev,
        bestEver: {
          genome: saved.genome,
          fitness: saved.fitness,
          generation: saved.generation,
        },
      }));
      alert(`Loaded genome with fitness ${saved.fitness} from generation ${saved.generation}`);
    } else {
      alert('No saved genome found.');
    }
  }, []);

  const handleExportBest = useCallback(() => {
    const exported = exportBest();
    if (exported) {
      const blob = new Blob([exported], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `flappy-best-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } else {
      alert('No genome to export.');
    }
  }, []);

  const handleImportBest = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const content = e.target?.result as string;
        if (importBest(content)) {
          handleLoadBest();
          alert('Genome imported successfully!');
        } else {
          alert('Failed to import genome: invalid format.');
        }
      } catch {
        alert('Failed to import genome: file read error.');
      }
    };
    reader.readAsText(file);
  }, [handleLoadBest]);

  const handlePlaybackBest = useCallback(() => {
    if (simulation.bestEver) {
      // TODO: Implement playback mode
      setIsPlaybackMode(!isPlaybackMode);
      alert(isPlaybackMode ? 'Exited playback mode' : 'Playback mode not yet implemented');
    } else {
      alert('No best genome to playback.');
    }
  }, [simulation.bestEver, isPlaybackMode]);

  const handleNewSeed = useCallback(() => {
    const newSeed = Math.floor(Math.random() * 1000000);
    handleConfigChange({ ...config, seed: newSeed });
  }, [config, handleConfigChange]);

  // Keyboard controls
  useEffect(() => {
    const handleKeyPress = (event: KeyboardEvent) => {
      switch (event.code) {
        case 'Space':
          event.preventDefault();
          // TODO: Manual control in demo mode
          break;
        case 'KeyP':
          handlePause();
          break;
        case 'KeyR':
          handleReset();
          break;
        case 'KeyB':
          handlePlaybackBest();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [handlePause, handleReset, handlePlaybackBest]);

  const currentStats = {
    generation: simulation.generation,
    aliveCount: simulation.agents.filter(a => a.isAlive).length,
    bestFitness: Math.max(...simulation.agents.map(a => a.fitness), 0),
    bestEver: simulation.bestEver?.fitness || 0,
  };

  return (
    <div className="h-screen w-screen bg-black text-white overflow-hidden">
      <div className="flex flex-col lg:flex-row h-full">
        {/* Sidebar */}
        <div className="w-full lg:w-80 lg:min-w-80 bg-zinc-900 border-b lg:border-b-0 lg:border-r border-zinc-700 flex flex-col max-h-96 lg:max-h-full">
          <div className="p-4 lg:p-6 flex-1 overflow-y-auto">
            <div className="mb-6">
              <h1 className="text-xl lg:text-2xl font-bold text-white">
                Flappy-Ball RL
              </h1>
              <p className="text-xs lg:text-sm text-zinc-400 mt-1">
                Evolutionary Neural Network Training
              </p>
            </div>

            <ControlsPanel
              config={config}
              onConfigChange={handleConfigChange}
              isRunning={simulation.isRunning}
              isPaused={simulation.isPaused}
              currentStats={currentStats}
              onStart={handleStart}
              onPause={handlePause}
              onReset={handleReset}
              onSaveBest={handleSaveBest}
              onLoadBest={handleLoadBest}
              onExportBest={handleExportBest}
              onImportBest={handleImportBest}
              onPlaybackBest={handlePlaybackBest}
              onNewSeed={handleNewSeed}
            />
          </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 flex flex-col items-center justify-center p-4 lg:p-6 gap-4 lg:gap-6 bg-zinc-950 overflow-y-auto">
          {/* Game Canvas */}
          <div className="relative bg-zinc-800 rounded-2xl overflow-hidden border-2 border-zinc-600 shadow-2xl flex-shrink-0">
            <canvas
              ref={canvasRef}
              className="block bg-gradient-to-b from-sky-400 to-sky-600 cursor-crosshair w-full h-auto max-w-full scale-75 md:scale-90 lg:scale-100 origin-center"
              width={config.world.canvasWidth}
              height={config.world.canvasHeight}
            />
          </div>

          {/* Charts and Info */}
          <div className="flex flex-col lg:flex-row flex-wrap gap-4 lg:gap-6 justify-center w-full max-w-6xl flex-shrink-0">
            <div className="bg-zinc-900 rounded-2xl border border-zinc-700 shadow-xl flex-1 min-w-0">
              <FitnessChart data={fitnessHistory} />
            </div>

            <div className="bg-zinc-900 rounded-2xl border border-zinc-700 p-4 lg:p-6 shadow-xl lg:max-w-80 flex-shrink-0">
              <h4 className="text-base lg:text-lg font-semibold mb-4 text-white">Controls</h4>
              <div className="space-y-2 text-sm text-zinc-300">
                <div className="flex items-center gap-2">
                  <kbd className="px-2 py-1 bg-zinc-800 border border-zinc-600 rounded text-xs font-mono">P</kbd>
                  <span>Pause/Resume</span>
                </div>
                <div className="flex items-center gap-2">
                  <kbd className="px-2 py-1 bg-zinc-800 border border-zinc-600 rounded text-xs font-mono">R</kbd>
                  <span>Reset</span>
                </div>
                <div className="flex items-center gap-2">
                  <kbd className="px-2 py-1 bg-zinc-800 border border-zinc-600 rounded text-xs font-mono">B</kbd>
                  <span>Playback Best</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
