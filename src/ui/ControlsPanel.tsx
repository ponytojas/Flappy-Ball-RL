import React from 'react';
import type { GameConfig } from '../game/types';
import { CONTROL_BOUNDS } from '../game/config';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Slider } from '../components/ui/slider';
import { Switch } from '../components/ui/switch';
import { Label } from '../components/ui/label';
import { Badge } from '../components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Play, Pause, RotateCcw, Download, Upload, Shuffle, Save, FolderOpen, Brain } from 'lucide-react';

interface ControlsPanelProps {
    config: GameConfig;
    onConfigChange: (newConfig: GameConfig) => void;
    isRunning: boolean;
    isPaused: boolean;
    currentStats: {
        generation: number;
        aliveCount: number;
        bestFitness: number;
        bestEver: number;
    };
    onStart: () => void;
    onPause: () => void;
    onReset: () => void;
    onSaveBest: () => void;
    onLoadBest: () => void;
    onExportBest: () => void;
    onImportBest: (file: File) => void;
    onPlaybackBest: () => void;
    onNewSeed: () => void;
}

export function ControlsPanel({
    config,
    onConfigChange,
    isRunning,
    isPaused,
    currentStats,
    onStart,
    onPause,
    onReset,
    onSaveBest,
    onLoadBest,
    onExportBest,
    onImportBest,
    onPlaybackBest,
    onNewSeed,
}: ControlsPanelProps) {
    const updateConfig = (updates: Partial<GameConfig>) => {
        onConfigChange({ ...config, ...updates });
    };

    const updatePhysics = (updates: Partial<typeof config.physics>) => {
        updateConfig({ physics: { ...config.physics, ...updates } });
    };

    const updateWorld = (updates: Partial<typeof config.world>) => {
        updateConfig({ world: { ...config.world, ...updates } });
    };

    const updateEvolution = (updates: Partial<typeof config.evolution>) => {
        updateConfig({ evolution: { ...config.evolution, ...updates } });
    };

    const handleFileImport = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            onImportBest(file);
            event.target.value = ''; // Reset input
        }
    };

    return (
        <div className="space-y-4">
            {/* Simulation Controls */}
            <Card className="bg-zinc-800 border-zinc-600">
                <CardHeader className="pb-3">
                    <CardTitle className="text-white text-base flex items-center gap-2">
                        <Play className="h-4 w-4" />
                        Simulation Controls
                    </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                        <Button
                            onClick={onStart}
                            disabled={isRunning && !isPaused}
                            variant={isRunning && !isPaused ? "secondary" : "default"}
                            size="sm"
                            className="flex items-center gap-2 text-black"
                        >
                            <Play className="h-3 w-3" />
                            {isRunning ? 'Running' : 'Start'}
                        </Button>
                        <Button
                            onClick={onPause}
                            disabled={!isRunning}
                            variant="outline"
                            size="sm"
                            className="flex items-center gap-2"
                        >
                            <Pause className="h-3 w-3" />
                            {isPaused ? 'Resume' : 'Pause'}
                        </Button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                        <Button
                            onClick={onReset}
                            variant="outline"
                            size="sm"
                            className="flex items-center gap-2"
                        >
                            <RotateCcw className="h-3 w-3" />
                            Reset
                        </Button>
                        <Button
                            onClick={onPlaybackBest}
                            variant="ghost"
                            size="sm"
                            className="flex items-center gap-2"
                        >
                            <Play className="h-3 w-3" />
                            Playback
                        </Button>
                    </div>
                </CardContent>
            </Card>

            {/* Current Stats */}
            <Card className="bg-zinc-800 border-zinc-600">
                <CardHeader className="pb-3">
                    <CardTitle className="text-white text-base">Current Stats</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <div className="text-xs text-zinc-400">Generation</div>
                            <Badge variant="secondary" className="font-mono">
                                {currentStats.generation}
                            </Badge>
                        </div>
                        <div className="space-y-1">
                            <div className="text-xs text-zinc-400">Alive</div>
                            <Badge variant="secondary" className="font-mono">
                                {currentStats.aliveCount}
                            </Badge>
                        </div>
                        <div className="space-y-1">
                            <div className="text-xs text-zinc-400">Best</div>
                            <Badge variant="default" className="font-mono">
                                {Math.floor(currentStats.bestFitness)}
                            </Badge>
                        </div>
                        <div className="space-y-1">
                            <div className="text-xs text-zinc-400">Best Ever</div>
                            <Badge variant="default" className="font-mono bg-white text-black">
                                {Math.floor(currentStats.bestEver)}
                            </Badge>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Algorithm Settings */}
            <Card className="bg-zinc-800 border-zinc-600">
                <CardHeader className="pb-3">
                    <CardTitle className="text-white text-base flex items-center gap-2">
                        <Brain className="h-4 w-4" />
                        Learning Algorithm
                    </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="space-y-2">
                        <Label className="text-sm text-zinc-300">Algorithm Type</Label>
                        <Select
                            value={config.evolution.algorithm}
                            onValueChange={(value) => updateEvolution({
                                algorithm: value as typeof config.evolution.algorithm
                            })}
                        >
                            <SelectTrigger className="bg-zinc-700 border-zinc-600 text-black">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="genetic-algorithm">Genetic Algorithm</SelectItem>
                                <SelectItem value="evolution-strategy">Evolution Strategy</SelectItem>
                                <SelectItem value="differential-evolution">Differential Evolution</SelectItem>
                                <SelectItem value="particle-swarm">Particle Swarm</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    {config.evolution.algorithm === 'genetic-algorithm' && (
                        <>
                            <div className="space-y-2">
                                <div className="flex justify-between items-center">
                                    <Label className="text-sm text-zinc-300">Crossover Rate</Label>
                                    <Badge variant="secondary" className="font-mono text-xs">
                                        {config.evolution.crossoverRate.toFixed(2)}
                                    </Badge>
                                </div>
                                <Slider
                                    value={[config.evolution.crossoverRate]}
                                    onValueChange={([value]) => updateEvolution({ crossoverRate: value })}
                                    min={0.1}
                                    max={1.0}
                                    step={0.05}
                                    className="w-full"
                                />
                            </div>
                            <div className="space-y-2">
                                <div className="flex justify-between items-center">
                                    <Label className="text-sm text-zinc-300">Tournament Size</Label>
                                    <Badge variant="secondary" className="font-mono text-xs">
                                        {config.evolution.tournamentSize}
                                    </Badge>
                                </div>
                                <Slider
                                    value={[config.evolution.tournamentSize]}
                                    onValueChange={([value]) => updateEvolution({ tournamentSize: value })}
                                    min={2}
                                    max={10}
                                    step={1}
                                    className="w-full"
                                />
                            </div>
                        </>
                    )}

                    {config.evolution.algorithm === 'differential-evolution' && (
                        <>
                            <div className="space-y-2">
                                <div className="flex justify-between items-center">
                                    <Label className="text-sm text-zinc-300">Scaling Factor (F)</Label>
                                    <Badge variant="secondary" className="font-mono text-xs">
                                        {config.evolution.f.toFixed(2)}
                                    </Badge>
                                </div>
                                <Slider
                                    value={[config.evolution.f]}
                                    onValueChange={([value]) => updateEvolution({ f: value })}
                                    min={0.1}
                                    max={2.0}
                                    step={0.1}
                                    className="w-full"
                                />
                            </div>
                            <div className="space-y-2">
                                <div className="flex justify-between items-center">
                                    <Label className="text-sm text-zinc-300">Crossover Rate (CR)</Label>
                                    <Badge variant="secondary" className="font-mono text-xs">
                                        {config.evolution.cr.toFixed(2)}
                                    </Badge>
                                </div>
                                <Slider
                                    value={[config.evolution.cr]}
                                    onValueChange={([value]) => updateEvolution({ cr: value })}
                                    min={0.1}
                                    max={1.0}
                                    step={0.05}
                                    className="w-full"
                                />
                            </div>
                        </>
                    )}

                    {config.evolution.algorithm === 'particle-swarm' && (
                        <>
                            <div className="space-y-2">
                                <div className="flex justify-between items-center">
                                    <Label className="text-sm text-zinc-300">Cognitive (C1)</Label>
                                    <Badge variant="secondary" className="font-mono text-xs">
                                        {config.evolution.c1.toFixed(1)}
                                    </Badge>
                                </div>
                                <Slider
                                    value={[config.evolution.c1]}
                                    onValueChange={([value]) => updateEvolution({ c1: value })}
                                    min={0.5}
                                    max={4.0}
                                    step={0.1}
                                    className="w-full"
                                />
                            </div>
                            <div className="space-y-2">
                                <div className="flex justify-between items-center">
                                    <Label className="text-sm text-zinc-300">Social (C2)</Label>
                                    <Badge variant="secondary" className="font-mono text-xs">
                                        {config.evolution.c2.toFixed(1)}
                                    </Badge>
                                </div>
                                <Slider
                                    value={[config.evolution.c2]}
                                    onValueChange={([value]) => updateEvolution({ c2: value })}
                                    min={0.5}
                                    max={4.0}
                                    step={0.1}
                                    className="w-full"
                                />
                            </div>
                            <div className="space-y-2">
                                <div className="flex justify-between items-center">
                                    <Label className="text-sm text-zinc-300">Inertia (W)</Label>
                                    <Badge variant="secondary" className="font-mono text-xs">
                                        {config.evolution.w.toFixed(2)}
                                    </Badge>
                                </div>
                                <Slider
                                    value={[config.evolution.w]}
                                    onValueChange={([value]) => updateEvolution({ w: value })}
                                    min={0.1}
                                    max={1.0}
                                    step={0.05}
                                    className="w-full"
                                />
                            </div>
                        </>
                    )}

                    <div className="flex items-center justify-between">
                        <Label className="text-sm text-zinc-300">Adaptive Mutation</Label>
                        <Switch
                            checked={config.evolution.adaptiveMutation}
                            onCheckedChange={(checked) => updateEvolution({ adaptiveMutation: checked })}
                        />
                    </div>
                </CardContent>
            </Card>

            {/* Population Settings */}
            <Card className="bg-zinc-800 border-zinc-600">
                <CardHeader className="pb-3">
                    <CardTitle className="text-white text-base">Population Settings</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="space-y-2">
                        <div className="flex justify-between items-center">
                            <Label className="text-sm text-zinc-300">Population Size</Label>
                            <Badge variant="secondary" className="font-mono text-xs">
                                {config.evolution.populationSize}
                            </Badge>
                        </div>
                        <Slider
                            value={[config.evolution.populationSize]}
                            onValueChange={([value]) => updateEvolution({ populationSize: value })}
                            min={CONTROL_BOUNDS.populationSize.min}
                            max={CONTROL_BOUNDS.populationSize.max}
                            step={CONTROL_BOUNDS.populationSize.step}
                            className="w-full"
                        />
                    </div>

                    <div className="space-y-2">
                        <div className="flex justify-between items-center">
                            <Label className="text-sm text-zinc-300">Action Threshold</Label>
                            <Badge variant="secondary" className="font-mono text-xs">
                                {config.evolution.actionThreshold.toFixed(2)}
                            </Badge>
                        </div>
                        <Slider
                            value={[config.evolution.actionThreshold]}
                            onValueChange={([value]) => updateEvolution({ actionThreshold: value })}
                            min={CONTROL_BOUNDS.actionThreshold.min}
                            max={CONTROL_BOUNDS.actionThreshold.max}
                            step={CONTROL_BOUNDS.actionThreshold.step}
                            className="w-full"
                        />
                    </div>
                </CardContent>
            </Card>

            {/* Physics Settings */}
            <Card className="bg-zinc-800 border-zinc-600">
                <CardHeader className="pb-3">
                    <CardTitle className="text-white text-base">Physics Settings</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="space-y-2">
                        <div className="flex justify-between items-center">
                            <Label className="text-sm text-zinc-300">Gravity</Label>
                            <Badge variant="secondary" className="font-mono text-xs">
                                {config.physics.gravity.toFixed(1)}
                            </Badge>
                        </div>
                        <Slider
                            value={[config.physics.gravity]}
                            onValueChange={([value]) => updatePhysics({ gravity: value })}
                            min={CONTROL_BOUNDS.gravity.min}
                            max={CONTROL_BOUNDS.gravity.max}
                            step={CONTROL_BOUNDS.gravity.step}
                            className="w-full"
                        />
                    </div>

                    <div className="space-y-2">
                        <div className="flex justify-between items-center">
                            <Label className="text-sm text-zinc-300">Jump Impulse</Label>
                            <Badge variant="secondary" className="font-mono text-xs">
                                {config.physics.jumpImpulse.toFixed(1)}
                            </Badge>
                        </div>
                        <Slider
                            value={[config.physics.jumpImpulse]}
                            onValueChange={([value]) => updatePhysics({ jumpImpulse: value })}
                            min={CONTROL_BOUNDS.jumpImpulse.min}
                            max={CONTROL_BOUNDS.jumpImpulse.max}
                            step={CONTROL_BOUNDS.jumpImpulse.step}
                            className="w-full"
                        />
                    </div>
                </CardContent>
            </Card>

            {/* World Settings */}
            <Card className="bg-zinc-800 border-zinc-600">
                <CardHeader className="pb-3">
                    <CardTitle className="text-white text-base">World Settings</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="space-y-2">
                        <div className="flex justify-between items-center">
                            <Label className="text-sm text-zinc-300">Scroll Speed</Label>
                            <Badge variant="secondary" className="font-mono text-xs">
                                {config.world.scrollSpeed.toFixed(1)}
                            </Badge>
                        </div>
                        <Slider
                            value={[config.world.scrollSpeed]}
                            onValueChange={([value]) => updateWorld({ scrollSpeed: value })}
                            min={CONTROL_BOUNDS.scrollSpeed.min}
                            max={CONTROL_BOUNDS.scrollSpeed.max}
                            step={CONTROL_BOUNDS.scrollSpeed.step}
                            className="w-full"
                        />
                    </div>

                    <div className="space-y-2">
                        <div className="flex justify-between items-center">
                            <Label className="text-sm text-zinc-300">Gap Height</Label>
                            <Badge variant="secondary" className="font-mono text-xs">
                                {config.world.gapHeight}
                            </Badge>
                        </div>
                        <Slider
                            value={[config.world.gapHeight]}
                            onValueChange={([value]) => updateWorld({ gapHeight: value })}
                            min={CONTROL_BOUNDS.gapHeight.min}
                            max={CONTROL_BOUNDS.gapHeight.max}
                            step={CONTROL_BOUNDS.gapHeight.step}
                            className="w-full"
                        />
                    </div>

                    <div className="space-y-2">
                        <div className="flex justify-between items-center">
                            <Label className="text-sm text-zinc-300">Pipe Spacing</Label>
                            <Badge variant="secondary" className="font-mono text-xs">
                                {config.world.pipeSpacing}
                            </Badge>
                        </div>
                        <Slider
                            value={[config.world.pipeSpacing]}
                            onValueChange={([value]) => updateWorld({ pipeSpacing: value })}
                            min={CONTROL_BOUNDS.pipeSpacing.min}
                            max={CONTROL_BOUNDS.pipeSpacing.max}
                            step={CONTROL_BOUNDS.pipeSpacing.step}
                            className="w-full"
                        />
                    </div>
                </CardContent>
            </Card>

            {/* Performance */}
            <Card className="bg-zinc-800 border-zinc-600">
                <CardHeader className="pb-3">
                    <CardTitle className="text-white text-base">Performance</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="space-y-2">
                        <div className="flex justify-between items-center">
                            <Label className="text-sm text-zinc-300">Steps per Frame</Label>
                            <Badge variant="secondary" className="font-mono text-xs">
                                {config.stepsPerFrame}
                            </Badge>
                        </div>
                        <Slider
                            value={[config.stepsPerFrame]}
                            onValueChange={([value]) => updateConfig({ stepsPerFrame: value })}
                            min={CONTROL_BOUNDS.stepsPerFrame.min}
                            max={CONTROL_BOUNDS.stepsPerFrame.max}
                            step={CONTROL_BOUNDS.stepsPerFrame.step}
                            className="w-full"
                        />
                    </div>

                    <div className="flex items-center justify-between">
                        <Label className="text-sm text-zinc-300">Show All Agents</Label>
                        <Switch
                            className='text-black'
                            checked={config.showAllAgents}
                            onCheckedChange={(checked) => updateConfig({ showAllAgents: checked })}
                        />
                    </div>
                </CardContent>
            </Card>

            {/* Random Seed */}
            <Card className="bg-zinc-800 border-zinc-600">
                <CardHeader className="pb-3">
                    <CardTitle className="text-white text-base">Random Seed</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Label className="text-sm text-zinc-300">Seed:</Label>
                            <Badge variant="secondary" className="font-mono">
                                {config.seed}
                            </Badge>
                        </div>
                        <Button onClick={onNewSeed} variant="outline" size="sm">
                            <Shuffle className="h-3 w-3" />
                        </Button>
                    </div>
                </CardContent>
            </Card>

            {/* Save/Load */}
            <Card className="bg-zinc-800 border-zinc-600">
                <CardHeader className="pb-3">
                    <CardTitle className="text-white text-base">Save/Load</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                        <Button onClick={onSaveBest} variant="outline" size="sm">
                            <Save className="h-3 w-3 mr-1" />
                            Save
                        </Button>
                        <Button onClick={onLoadBest} variant="outline" size="sm">
                            <FolderOpen className="h-3 w-3 mr-1" />
                            Load
                        </Button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                        <Button onClick={onExportBest} variant="ghost" size="sm">
                            <Download className="h-3 w-3 mr-1" />
                            Export
                        </Button>
                        <Label className="cursor-pointer">
                            <Button variant="ghost" size="sm" asChild>
                                <span>
                                    <Upload className="h-3 w-3 mr-1" />
                                    Import
                                </span>
                            </Button>
                            <input
                                type="file"
                                accept=".json"
                                onChange={handleFileImport}
                                className="sr-only"
                            />
                        </Label>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
