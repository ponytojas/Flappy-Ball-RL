import { WORLD } from '../engine/config';
import { gapCentre, pipeX } from '../engine/course';
import type { Race } from '../engine/race';
import { drawDecisionMap } from './decisionMap';

export interface StageColors {
  readonly sky: string;
  readonly pipe: string;
  readonly ball: string;
  readonly human: string;
  readonly outline: string;
}

export interface TrailPoint {
  readonly scrollX: number;
  readonly y: number;
}

export interface Scene {
  readonly race: Race;
  /** Race time, which keeps running for a moment after the last crash. */
  readonly tick: number;
  /** Size in CSS pixels. The height always shows the whole world; the width shows more or less. */
  readonly width: number;
  readonly height: number;
  readonly colors: StageColors;
  readonly highlighted: number;
  readonly human: number | null;
  readonly showOthers: boolean;
  readonly showMap: boolean;
  readonly showFalls: boolean;
  readonly trail: readonly TrailPoint[];
}

const PIPE_CORNER = 8;
/** Balls are filled at their true collision radius; the outline is drawn around it. */
const OUTLINE = 1.5;
const NARROW_VIEW = 640;
const FALL_ACCELERATION = 0.35;
const MARK = 3.5;

/** Wide screens show more of what has been left behind, where the crash marks are. */
export const cameraShift = (viewWidth: number): number =>
  Math.max(0, (viewWidth - NARROW_VIEW) * 0.25);

export function drawStage(ctx: CanvasRenderingContext2D, scene: Scene): void {
  const { race, colors, highlighted, human } = scene;
  const scale = scene.height / WORLD.height;
  const viewWidth = scene.width / scale;
  const cameraX = cameraShift(viewWidth);

  ctx.save();
  ctx.scale(scale, scale);
  ctx.fillStyle = colors.sky;
  ctx.fillRect(0, 0, viewWidth, WORLD.height);
  const pilot = race.pilots[highlighted];
  if (scene.showMap && pilot && race.alive[highlighted]) {
    drawDecisionMap(ctx, race, pilot, race.vy[highlighted], cameraX, viewWidth, colors.ball);
  }
  ctx.translate(cameraX, 0);
  drawPipes(ctx, scene, viewWidth - cameraX, cameraX);
  drawTrail(ctx, scene);
  drawCrashes(ctx, scene, cameraX);

  if (scene.showOthers) {
    ctx.fillStyle = colors.ball;
    ctx.globalAlpha = 0.45;
    for (let i = 0; i < race.pilots.length; i++) {
      if (race.alive[i] && i !== highlighted && i !== human) drawBall(ctx, WORLD.ballX, race.y[i]);
    }
    ctx.globalAlpha = 1;
  }
  if (race.alive[highlighted]) {
    drawOutlinedBall(ctx, WORLD.ballX, race.y[highlighted], colors.ball, colors.outline);
  }
  if (human !== null && race.alive[human]) {
    drawOutlinedBall(ctx, WORLD.ballX, race.y[human], colors.human, colors.outline);
  }
  ctx.restore();
}

function drawPipes(
  ctx: CanvasRenderingContext2D,
  { race, colors }: Scene,
  right: number,
  cameraX: number,
) {
  ctx.fillStyle = colors.pipe;
  const { spacing, gap } = race.world;
  const hidden = race.scrollX - WORLD.firstPipeX - WORLD.pipeWidth - cameraX;
  for (let i = Math.max(0, Math.floor(hidden / spacing)); i < race.course.length; i++) {
    const x = pipeX(i, race.scrollX, race.world);
    if (x > right) break;
    const centre = gapCentre(race.course, i, race.tick, race.world);
    const top = centre - gap / 2;
    const bottom = centre + gap / 2;
    ctx.beginPath();
    ctx.roundRect(x, 0, WORLD.pipeWidth, top, [0, 0, PIPE_CORNER, PIPE_CORNER]);
    ctx.roundRect(x, bottom, WORLD.pipeWidth, WORLD.height - bottom, [
      PIPE_CORNER,
      PIPE_CORNER,
      0,
      0,
    ]);
    ctx.fill();
  }
}

function drawTrail(ctx: CanvasRenderingContext2D, { race, colors, trail }: Scene) {
  if (trail.length < 2) return;
  ctx.beginPath();
  for (const point of trail) ctx.lineTo(WORLD.ballX - (race.scrollX - point.scrollX), point.y);
  ctx.strokeStyle = colors.outline;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 1.5;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/** A cross where each agent crashed, and the agent itself falling off the screen. */
function drawCrashes(ctx: CanvasRenderingContext2D, scene: Scene, cameraX: number) {
  const { race, colors, highlighted, human } = scene;
  ctx.strokeStyle = colors.outline;
  ctx.lineWidth = 1.5;
  for (let i = 0; i < race.pilots.length; i++) {
    if (race.alive[i]) continue;
    const isMain = i === highlighted || i === human;
    if (!isMain && !scene.showOthers) continue;
    const x = WORLD.ballX - (race.scrollX - race.crashTick[i] * race.world.scrollSpeed);
    if (x < -cameraX - WORLD.ballRadius) continue;
    const y = Math.min(WORLD.height - MARK, Math.max(MARK, race.y[i]));

    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    ctx.moveTo(x - MARK, y - MARK);
    ctx.lineTo(x + MARK, y + MARK);
    ctx.moveTo(x + MARK, y - MARK);
    ctx.lineTo(x - MARK, y + MARK);
    ctx.stroke();

    const age = scene.tick - race.crashTick[i];
    const fallY = y + FALL_ACCELERATION * age ** 2;
    if (scene.showFalls && fallY < WORLD.height + WORLD.ballRadius) {
      ctx.globalAlpha = isMain ? 1 : 0.45;
      const color = i === human ? colors.human : colors.ball;
      if (isMain) {
        drawOutlinedBall(ctx, x, fallY, color, colors.outline);
      } else {
        ctx.fillStyle = color;
        drawBall(ctx, x, fallY);
      }
    }
  }
  ctx.globalAlpha = 1;
}

function drawBall(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number = WORLD.ballRadius,
) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
  ctx.fill();
}

function drawOutlinedBall(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  fill: string,
  outline: string,
) {
  ctx.fillStyle = outline;
  drawBall(ctx, x, y, WORLD.ballRadius + OUTLINE);
  ctx.fillStyle = fill;
  drawBall(ctx, x, y);
}
