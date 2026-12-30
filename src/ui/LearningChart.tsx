import { memo, type PointerEvent, useState } from 'react';
import type { GenerationRecord, Lane } from '../app/session';
import { useLoop, useSnapshot } from '../app/useStore';
import { TEST_PIPES } from '../engine/config';
import { LAST_LEVEL, PASS_PIPES } from '../engine/levels';
import { ALGORITHM_LABELS, SHORT_NAMES } from './labels';
import { useElementWidth } from './useElementWidth';

const HEIGHT = 240;
const MARGIN = { top: 10, bottom: 26, left: 32 };
const LABEL_WIDTH = 104;
const LABEL_GAP = 15;
const TABLE_ROWS = 50;
/** An unconfirmed pass stays just below the next level. */
const ALMOST = 0.98;

/** Levels passed plus the share of the current one, or plain pipes on a custom course. */
function progress({ level, pipes, passed }: GenerationRecord): number {
  if (level === 0) return pipes;
  return level - 1 + (passed ? 1 : Math.min(ALMOST, pipes / PASS_PIPES));
}

const describe = ({ level, pipes }: GenerationRecord) =>
  `${level > 0 ? `level ${level}, ` : ''}${Number(pipes.toFixed(1))} pipes`;

/** Push labels down until none overlap, keeping their order. */
function spreadLabels(positions: readonly number[]): number[] {
  const result = [...positions];
  const order = positions.map((_, i) => i).toSorted((a, b) => positions[a] - positions[b]);
  order.forEach((index, rank) => {
    if (rank === 0) return;
    result[index] = Math.max(result[index], result[order[rank - 1]] + LABEL_GAP);
  });
  const overflow = Math.max(0, Math.max(...result) - (HEIGHT - MARGIN.bottom));
  return result.map((y) => y - overflow);
}

export function LearningChart() {
  const { store } = useLoop();
  const { lanes, shownLane, settings } = useSnapshot();
  return (
    <>
      <Chart
        lanes={lanes}
        shownLane={shownLane}
        isLevels={settings.course === 'levels'}
        onShowLane={(lane) => store.showLane(lane)}
      />
      {lanes.length === 1 && (
        <p className="actions">
          <button type="button" onClick={() => store.restart({ ...settings, algorithm: 'all' })}>
            Race all four algorithms
          </button>
          <span className="hint">Starts a new run. You can undo it.</span>
        </p>
      )}
    </>
  );
}

interface ChartProps {
  readonly lanes: readonly Lane[];
  readonly shownLane: number;
  readonly isLevels: boolean;
  readonly onShowLane: (lane: number) => void;
}

const Chart = memo(
  function Chart({ lanes, shownLane, isLevels, onShowLane }: ChartProps) {
    const [ref, width] = useElementWidth<HTMLDivElement>(600);
    const [hovered, setHovered] = useState<number | null>(null);
    const isRace = lanes.length > 1;
    const { length } = lanes[0].history;

    // Keep a minimum span so the first generations do not stretch across the whole chart.
    const lastX = Math.max(10, length);
    const top = isLevels ? LAST_LEVEL : TEST_PIPES;
    const right = isRace ? LABEL_WIDTH : 8;
    const plotWidth = width - MARGIN.left - right;
    const x = (generation: number) => MARGIN.left + ((generation - 1) / (lastX - 1)) * plotWidth;
    const y = (value: number) =>
      HEIGHT - MARGIN.bottom - (value / top) * (HEIGHT - MARGIN.top - MARGIN.bottom);

    const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
      const offset = event.clientX - event.currentTarget.getBoundingClientRect().left;
      const index = Math.round(((offset - MARGIN.left) / plotWidth) * (lastX - 1));
      setHovered(Math.max(0, Math.min(length - 1, index)));
    };

    const index = Math.min(hovered ?? length - 1, length - 1);
    const marker = hovered !== null && length > 0 ? index + 1 : null;
    const points = lanes.map(({ history }) => history[index]).filter((p) => p !== undefined);
    const labels = spreadLabels(points.map((point) => y(progress(point))));

    return (
      <div className="chart" ref={ref}>
        <fieldset className="legend">
          <legend>
            {isLevels ? 'Levels passed by the best agent' : 'Pipes cleared by the best agent'}
            {length > 0 && `, generation ${index + 1}`}
          </legend>
          {lanes.map(({ algorithm, history }, lane) => (
            <label key={algorithm} className={`key lane-${lane}`}>
              {isRace && (
                <input
                  type="radio"
                  name="lane"
                  checked={lane === shownLane}
                  onChange={() => onShowLane(lane)}
                />
              )}
              {ALGORITHM_LABELS[algorithm].name}
              {history[index] && <b>{describe(history[index])}</b>}
            </label>
          ))}
          {isRace && <p className="hint">The one you choose is shown on the course above.</p>}
        </fieldset>
        <svg
          width={width}
          height={HEIGHT}
          aria-hidden
          onPointerMove={length > 0 ? onPointerMove : undefined}
          onPointerLeave={() => setHovered(null)}
        >
          {[0, top / 2, top].map((tick) => (
            <g key={tick}>
              <line
                className="grid"
                x1={MARGIN.left}
                x2={width - right}
                y1={y(tick)}
                y2={y(tick)}
              />
              <text x={MARGIN.left - 8} y={y(tick)} dy="0.32em" textAnchor="end">
                {tick}
              </text>
            </g>
          ))}
          <text x={x(1)} y={HEIGHT - 4}>
            Generation 1
          </text>
          <text x={x(lastX)} y={HEIGHT - 4} textAnchor="end">
            {lastX}
          </text>
          {marker !== null && (
            <line
              className="crosshair"
              x1={x(marker)}
              x2={x(marker)}
              y1={MARGIN.top}
              y2={HEIGHT - MARGIN.bottom}
            />
          )}
          {lanes.map(({ algorithm, history }, lane) => (
            <polyline
              key={algorithm}
              className={`line lane-${lane}`}
              strokeWidth={lane === shownLane ? 2.5 : 1.75}
              points={history.map((r) => `${x(r.generation)},${y(progress(r))}`).join(' ')}
            />
          ))}
          {points.map((point, lane) => (
            <g key={lanes[lane].algorithm} className={`lane-${lane}`}>
              <circle className="dot" cx={x(point.generation)} cy={y(progress(point))} r={4} />
              {isRace && (
                <>
                  <line
                    className="line"
                    strokeWidth={3}
                    x1={width - right + 8}
                    x2={width - right + 16}
                    y1={labels[lane]}
                    y2={labels[lane]}
                  />
                  <text x={width - right + 21} y={labels[lane]} dy="0.32em">
                    {SHORT_NAMES[lanes[lane].algorithm]}
                  </text>
                </>
              )}
            </g>
          ))}
        </svg>
        <HistoryTable lanes={lanes} />
      </div>
    );
  },
  (a, b) => a.lanes === b.lanes && a.shownLane === b.shownLane && a.isLevels === b.isLevels,
);

/** The same data for screen readers. */
function HistoryTable({ lanes }: { lanes: readonly Lane[] }) {
  const { length } = lanes[0].history;
  const first = Math.max(0, length - TABLE_ROWS);
  return (
    <div className="visually-hidden">
      <table>
        <caption>Best agent of the latest {TABLE_ROWS} generations</caption>
        <thead>
          <tr>
            <th scope="col">Generation</th>
            {lanes.map(({ algorithm }) => (
              <th key={algorithm} scope="col">
                {ALGORITHM_LABELS[algorithm].name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lanes[0].history.slice(first).map(({ generation }) => (
            <tr key={generation}>
              <th scope="row">{generation}</th>
              {lanes.map(({ algorithm, history }) => (
                <td key={algorithm}>{describe(history[generation - 1])}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
