import { useMemo } from 'react';
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import {
    type ChartConfig,
    ChartContainer,
    ChartTooltip,
    ChartTooltipContent,
} from "@/components/ui/chart";
import { UI_CONFIG } from '../game/config';

interface FitnessData {
    generation: number;
    fitness: number;
}

interface FitnessChartProps {
    data: readonly FitnessData[];
    maxPoints?: number;
}

const chartConfig = {
    fitness: {
        label: "Fitness",
        color: "hsl(var(--chart-1))",
    },
} satisfies ChartConfig;

export function FitnessChart({
    data,
    maxPoints = UI_CONFIG.CHART_MAX_POINTS,
}: FitnessChartProps) {
    const chartData = useMemo(() => {
        // Keep only the most recent points
        const recentData = data.slice(-maxPoints);
        return recentData.map(d => ({
            generation: d.generation,
            fitness: Math.floor(d.fitness),
        }));
    }, [data, maxPoints]);

    const currentFitness = data[data.length - 1]?.fitness || 0;
    const bestFitness = Math.max(...data.map(d => d.fitness));

    if (chartData.length < 2) {
        return (
            <div className="p-4 bg-zinc-800 rounded-lg border border-zinc-600">
                <h4 className="text-sm font-semibold text-white mb-2">Best Fitness Over Time</h4>
                <div className="flex items-center justify-center h-[120px] bg-zinc-900/50 rounded border-2 border-dashed border-zinc-600">
                    <div className="text-zinc-400 text-xs">
                        Waiting for fitness data...
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="p-4 bg-zinc-800 rounded-lg border border-zinc-600">
            <div className="flex justify-between items-center mb-3">
                <h4 className="text-sm font-semibold text-white">Best Fitness Over Time</h4>
                <span className="text-xs text-zinc-400">{data.length} gens</span>
            </div>

            <ChartContainer config={chartConfig} className="h-[120px] w-full">
                <LineChart
                    accessibilityLayer
                    data={chartData}
                    margin={{
                        top: 5,
                        left: 5,
                        right: 5,
                        bottom: 5,
                    }}
                >
                    <CartesianGrid vertical={false} stroke="#374151" strokeOpacity={0.3} />
                    <XAxis
                        dataKey="generation"
                        tickLine={false}
                        axisLine={false}
                        tickMargin={4}
                        tick={{ fontSize: 10, fill: '#9CA3AF' }}
                        tickFormatter={(value) => `${value}`}
                    />
                    <YAxis
                        tickLine={false}
                        axisLine={false}
                        tickMargin={4}
                        tick={{ fontSize: 10, fill: '#9CA3AF' }}
                        tickFormatter={(value) => value.toString()}
                    />
                    <ChartTooltip
                        cursor={{ stroke: '#60A5FA', strokeWidth: 1 }}
                        content={
                            <ChartTooltipContent
                                hideLabel
                                className="bg-zinc-900 border-zinc-600"
                                formatter={(value, _name, item) => (
                                    <div className="flex flex-col gap-1">
                                        <span className="text-xs text-zinc-400">
                                            Generation {item.payload.generation}
                                        </span>
                                        <span className="font-mono font-medium text-white">
                                            Fitness: {value}
                                        </span>
                                    </div>
                                )}
                            />
                        }
                    />
                    <Line
                        dataKey="fitness"
                        type="monotone"
                        stroke="#3B82F6"
                        strokeWidth={2}
                        dot={{
                            fill: "#3B82F6",
                            strokeWidth: 1,
                            stroke: "#ffffff",
                            r: 2,
                        }}
                        activeDot={{
                            r: 4,
                            stroke: "#ffffff",
                            strokeWidth: 2,
                            fill: "#3B82F6",
                        }}
                    />
                </LineChart>
            </ChartContainer>

            <div className="flex justify-between mt-3 text-xs">
                <div className="flex items-center gap-1.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-blue-500"></div>
                    <span className="text-zinc-400">Current:</span>
                    <span className="font-mono text-white">{Math.floor(currentFitness)}</span>
                </div>
                <div className="flex items-center gap-1.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-green-500"></div>
                    <span className="text-zinc-400">Best:</span>
                    <span className="font-mono text-white">{Math.floor(bestFitness)}</span>
                </div>
            </div>
        </div>
    );
}
