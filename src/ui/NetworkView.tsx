import { type KeyboardEvent, useRef, useState } from 'react';
import { useFrame, useLoop, useSnapshot } from '../app/useStore';
import { forward, HIDDEN_COUNT, INPUT_COUNT } from '../engine/network';
import { signed } from './labels';
import { NetworkDetails, type Selection } from './NetworkDetails';
import { contribution, EDGES, NODES, OUTPUT_NODE, type Sample } from './networkModel';
import { useElementWidth } from './useElementWidth';
import { useMediaQuery } from './useMediaQuery';

const HEIGHT = 340;
const COMPACT_WIDTH = 520;
/** Numbers change slowly enough to read, while colours and signals move every frame. */
const TEXT_INTERVAL_MS = 125;
/** Keep the jump light on long enough to see: a jump lasts a single tick. */
const JUMP_GLOW_MS = 120;
const METER_HEIGHT = 140;
/** Contributions below this carry no visible signal. */
const QUIET = 0.05;

const LAYER_SIZE = { input: INPUT_COUNT, hidden: HIDDEN_COUNT, output: 1 };

function createLayout(width: number) {
  const isCompact = width < COMPACT_WIDTH;
  const radius = isCompact ? 18 : 22;
  const inputX = (isCompact ? 112 : 150) + radius;
  const outputX = width - (isCompact ? 62 : 96);
  const columns = { input: inputX, hidden: (inputX + outputX) / 2, output: outputX };
  const positions = NODES.map(({ layer, index }) => ({
    x: columns[layer],
    y: (HEIGHT / LAYER_SIZE[layer]) * (index + 0.5),
  }));
  return { radius, positions, meterX: outputX + radius + 14 };
}

export function NetworkView() {
  const { store } = useLoop();
  const { mode, isShowcase, isGuest, pick } = useSnapshot();
  const [ref, width] = useElementWidth<HTMLDivElement>(720);
  const reducesMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [sample, setSample] = useState<Sample | null>(null);
  const [pinned, setPinned] = useState<Selection | null>(null);
  const [hovered, setHovered] = useState<Selection | null>(null);
  const [tabStop, setTabStop] = useState(OUTPUT_NODE);
  const selection = hovered ?? pinned;
  const { radius, positions, meterX } = createLayout(width);

  const edgeRefs = useRef<(SVGLineElement | null)[]>([]);
  const signalRefs = useRef<(SVGCircleElement | null)[]>([]);
  const glowRefs = useRef<(SVGCircleElement | null)[]>([]);
  const nodeRefs = useRef<(SVGGElement | null)[]>([]);
  const meterRef = useRef<SVGRectElement>(null);
  const live = useRef({
    inputs: new Float64Array(INPUT_COUNT),
    hidden: new Float64Array(HIDDEN_COUNT),
    phases: EDGES.map((_, k) => (k * 0.37) % 1),
    race: null as object | null,
    tick: 0,
    jumpedAt: -Infinity,
    textAt: -Infinity,
  });

  useFrame(() => {
    const state = live.current;
    const { race, followed } = store;
    const genome = race.pilots[followed];
    if (!genome || race.finished) return;

    race.readInputs(followed, state.inputs);
    const output = forward(genome, state.inputs, state.hidden);
    const next: Sample = { genome, values: [...state.inputs, ...state.hidden, output] };
    const now = performance.now();
    if (output > 0) state.jumpedAt = now;

    // Signals advance with the race, so they stop when it is paused.
    const ticks = state.race === race ? Math.min(4, Math.max(0, race.tick - state.tick)) : 0;
    state.race = race;
    state.tick = race.tick;

    EDGES.forEach((edge, k) => {
      const strength = Math.min(1, Math.abs(contribution(next, edge)));
      edgeRefs.current[k]?.setAttribute('stroke-opacity', String(0.15 + 0.85 * strength));
      const signal = signalRefs.current[k];
      if (!signal) return;
      state.phases[k] = (state.phases[k] + ticks * (0.004 + 0.02 * strength)) % 1;
      const from = positions[edge.from];
      const to = positions[edge.to];
      signal.setAttribute('cx', String(from.x + (to.x - from.x) * state.phases[k]));
      signal.setAttribute('cy', String(from.y + (to.y - from.y) * state.phases[k]));
      signal.setAttribute('opacity', strength < QUIET ? '0' : '1');
    });
    next.values.forEach((value, node) => {
      const glow = glowRefs.current[node];
      if (!glow || node === OUTPUT_NODE) return;
      glow.setAttribute('fill-opacity', String(0.45 * Math.min(1, Math.abs(value))));
      glow.setAttribute('class', value < 0 ? 'glow negative' : 'glow');
    });
    const isJumping = now - state.jumpedAt < JUMP_GLOW_MS;
    glowRefs.current[OUTPUT_NODE]?.setAttribute('fill-opacity', isJumping ? '1' : '0');

    const level = (Math.tanh(output / 3) * METER_HEIGHT) / 2;
    meterRef.current?.setAttribute('y', String(HEIGHT / 2 - Math.max(0, level)));
    meterRef.current?.setAttribute('height', String(Math.abs(level)));
    meterRef.current?.setAttribute('class', output > 0 ? 'meter-jump' : 'meter-fall');

    // Show the moment of a jump at once, so the number agrees with the light.
    const isTextDue = output > 0 || now - state.textAt >= TEXT_INTERVAL_MS;
    if (isTextDue && (ticks > 0 || sample?.genome !== genome)) {
      state.textAt = now;
      setSample(next);
    }
  });

  const isRelated = (k: number) => {
    if (!selection) return true;
    if (selection.kind === 'edge') return selection.edge === k;
    return EDGES[k].from === selection.node || EDGES[k].to === selection.node;
  };

  const focusNode = (node: number) => {
    setTabStop(node);
    nodeRefs.current[node]?.focus();
  };

  const togglePin = (node: number) => {
    const isPinned = pinned?.kind === 'node' && pinned.node === node;
    setPinned(isPinned ? null : { kind: 'node', node });
  };

  const onKeyDown = (event: KeyboardEvent, node: number) => {
    const { layer, index } = NODES[node];
    const starts = { input: 0, hidden: INPUT_COUNT, output: OUTPUT_NODE };
    const layers = ['input', 'hidden', 'output'] as const;
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    const target = step && layers[layers.indexOf(layer) + step];
    if (target) focusNode(starts[target] + Math.min(index, LAYER_SIZE[target] - 1));
    else if (event.key === 'ArrowUp' && index > 0) focusNode(node - 1);
    else if (event.key === 'ArrowDown' && index < LAYER_SIZE[layer] - 1) focusNode(node + 1);
    else if (event.key === 'Enter' || event.key === ' ') togglePin(node);
    else if (event.key === 'Escape') setPinned(null);
    else return;
    event.preventDefault();
  };

  let title = 'Inside the outlined agent';
  if (mode !== 'train' || isShowcase) {
    title = pick === null && !isShowcase ? 'Inside the champion' : 'Inside the best agent';
  }
  if (isGuest) title = 'Inside the shared champion';

  return (
    <section className="section" aria-labelledby="network-title">
      <header className="lead">
        <h2 id="network-title">{title}</h2>
        <p>
          Five senses feed four neurons, and they decide whether to jump.{' '}
          <span className="sign">Green pushes towards</span>,{' '}
          <span className="sign negative">dashed orange holds back</span>. Choose a neuron to see
          its sum.
        </p>
      </header>
      <div className="network-layout">
        <div ref={ref}>
          <svg className="network" width={width} height={HEIGHT}>
            <title>Neural network of the agent, live</title>
            {EDGES.map(({ from, to, weight }, k) => {
              const a = positions[from];
              const b = positions[to];
              const value = sample?.genome[weight] ?? 0;
              const line = { x1: a.x, y1: a.y, x2: b.x, y2: b.y };
              return (
                <g
                  key={weight}
                  className={`${value < 0 ? 'edge negative' : 'edge'}${isRelated(k) ? '' : ' faded'}`}
                  onPointerEnter={() => setHovered({ kind: 'edge', edge: k })}
                  onPointerLeave={() => setHovered(null)}
                >
                  <line
                    ref={(element) => {
                      edgeRefs.current[k] = element;
                    }}
                    {...line}
                    strokeWidth={Math.min(6, 0.75 + Math.abs(value))}
                  />
                  {!reducesMotion && (
                    <circle
                      ref={(element) => {
                        signalRefs.current[k] = element;
                      }}
                      r={3}
                      opacity={0}
                    />
                  )}
                  <line className="edge-target" {...line} />
                </g>
              );
            })}
            {NODES.map(({ name, layer }, node) => {
              const { x, y } = positions[node];
              const value = sample ? signed(sample.values[node]) : '';
              return (
                <g
                  key={name}
                  ref={(element) => {
                    nodeRefs.current[node] = element;
                  }}
                  className="node"
                  // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- SVG has no button element
                  role="button"
                  tabIndex={node === tabStop ? 0 : -1}
                  aria-label={name}
                  aria-pressed={pinned?.kind === 'node' && pinned.node === node}
                  onClick={() => togglePin(node)}
                  onKeyDown={(event) => onKeyDown(event, node)}
                  onFocus={() => {
                    setTabStop(node);
                    setHovered({ kind: 'node', node });
                  }}
                  onBlur={() => setHovered(null)}
                  onPointerEnter={(event) => {
                    if (event.pointerType === 'mouse') setHovered({ kind: 'node', node });
                  }}
                  onPointerLeave={() => setHovered(null)}
                >
                  <circle className="node-body" cx={x} cy={y} r={radius} />
                  <circle
                    ref={(element) => {
                      glowRefs.current[node] = element;
                    }}
                    className={node === OUTPUT_NODE ? 'glow jump' : 'glow'}
                    fillOpacity={0}
                    cx={x}
                    cy={y}
                    r={radius}
                  />
                  <text
                    className={node === OUTPUT_NODE ? 'node-value output-value' : 'node-value'}
                    x={x}
                    y={y}
                    dy="0.35em"
                    textAnchor="middle"
                  >
                    {value}
                  </text>
                  {layer === 'input' && (
                    <text x={x - radius - 8} y={y} dy="0.35em" textAnchor="end">
                      {name}
                    </text>
                  )}
                </g>
              );
            })}
            <g aria-hidden>
              <rect
                className="meter"
                x={meterX}
                y={(HEIGHT - METER_HEIGHT) / 2}
                width={8}
                height={METER_HEIGHT}
                rx={4}
              />
              <rect ref={meterRef} x={meterX} width={8} />
              <line
                className="threshold"
                x1={meterX - 4}
                x2={meterX + 12}
                y1={HEIGHT / 2}
                y2={HEIGHT / 2}
              />
              <text x={meterX + 4} y={(HEIGHT - METER_HEIGHT) / 2 - 10} textAnchor="middle">
                Jump
              </text>
              <text x={meterX + 4} y={(HEIGHT + METER_HEIGHT) / 2 + 20} textAnchor="middle">
                Fall
              </text>
            </g>
          </svg>
        </div>
        <div className="network-details">
          <NetworkDetails sample={sample} selection={selection} />
        </div>
      </div>
    </section>
  );
}
