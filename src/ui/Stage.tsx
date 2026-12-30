import { useEffect, useRef } from 'react';
import { HUMAN } from '../app/store';
import { useFrame, useLoop, useSnapshot } from '../app/useStore';
import { WORLD } from '../engine/config';
import type { Race } from '../engine/race';
import { cameraShift, drawStage, type StageColors, type TrailPoint } from './drawStage';
import { useMediaQuery } from './useMediaQuery';
import { StagePrompt } from './Status';

/**
 * Canvas cannot parse `light-dark()`, and custom properties return it verbatim. Passing each
 * variable through a real `color` property makes the browser resolve it for the current theme.
 */
function readColors(element: HTMLElement): StageColors {
  const read = (name: string) => {
    element.style.color = `var(${name})`;
    const { color } = getComputedStyle(element);
    element.style.color = '';
    return color;
  };
  return {
    sky: read('--sky'),
    pipe: read('--pipe'),
    ball: read('--ball'),
    human: read('--human'),
    outline: read('--outline'),
  };
}

export function Stage() {
  const { store } = useLoop();
  const { mode, view, canShowMap } = useSnapshot();
  const reducesMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const colorsRef = useRef<StageColors | null>(null);
  const trailRef = useRef<{ race: Race | null; pilot: number; points: TrailPoint[] }>({
    race: null,
    pilot: 0,
    points: [],
  });

  const draw = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    colorsRef.current ??= readColors(canvas);

    const ratio = window.devicePixelRatio;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const pixelWidth = Math.round(width * ratio);
    const pixelHeight = Math.round(height * ratio);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
      // The prompt sits to the right of the ball, wherever the camera puts it.
      const scale = height / WORLD.height;
      const ballX = (WORLD.ballX + cameraShift(width / scale)) * scale;
      canvas.parentElement?.style.setProperty('--ball-x', `${ballX}px`);
    }

    const { race, followed } = store;
    const trail = trailRef.current;
    if (trail.race !== race || trail.pilot !== followed) {
      trailRef.current = { race, pilot: followed, points: [] };
    }
    const { points } = trailRef.current;
    if (race.alive[followed] && points.at(-1)?.scrollX !== race.scrollX) {
      points.push({ scrollX: race.scrollX, y: race.y[followed] });
      const visible = WORLD.ballX + cameraShift((width / height) * WORLD.height);
      while (points[0].scrollX < race.scrollX - visible) points.shift();
    }

    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawStage(ctx, {
      race,
      tick: store.stageTick,
      width,
      height,
      colors: colorsRef.current,
      highlighted: followed,
      human: mode === 'play' ? HUMAN : null,
      showOthers: view.allAgents,
      showMap: view.decisionMap && canShowMap,
      showFalls: !reducesMotion,
      trail: points,
    });
  };
  useFrame(draw);

  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const forget = () => {
      colorsRef.current = null;
    };
    query.addEventListener('change', forget);
    return () => query.removeEventListener('change', forget);
  }, []);

  return (
    <div
      className="stage"
      onPointerDown={() => {
        if (mode === 'play') store.press();
      }}
    >
      {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a live canvas cannot be an img */}
      <canvas ref={canvasRef} role="img" aria-label="Agents flying through gaps between pipes" />
      <StagePrompt />
    </div>
  );
}
