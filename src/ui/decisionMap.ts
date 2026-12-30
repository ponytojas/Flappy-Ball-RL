import { WORLD } from '../engine/config';
import { gapCentre, gapVelocity, pipeX } from '../engine/course';
import { forward, type Genome, HIDDEN_COUNT, INPUT_COUNT } from '../engine/network';
import { type Race, writeInputs } from '../engine/race';

const CELL = 8;
const OPACITY = 0.4;

const buffer = document.createElement('canvas');
const inputs = new Float64Array(INPUT_COUNT);
const hidden = new Float64Array(HIDDEN_COUNT);

/**
 * Tint every place where the network would jump, if the agent were there with its current
 * fall speed. `cameraX` is where the course starts in the view.
 */
export function drawDecisionMap(
  ctx: CanvasRenderingContext2D,
  race: Race,
  genome: Genome,
  fallSpeed: number,
  cameraX: number,
  viewWidth: number,
  color: string,
): void {
  const columns = Math.ceil(viewWidth / CELL);
  const rows = WORLD.height / CELL;
  buffer.width = columns;
  buffer.height = rows;
  const map = buffer.getContext('2d');
  if (!map) return;
  map.fillStyle = color;

  const { world, course, scrollX, tick } = race;
  let pipe = 0;
  for (let column = 0; column < columns; column++) {
    const x = (column + 0.5) * CELL - cameraX;
    while (
      pipe < course.length - 1 &&
      pipeX(pipe, scrollX, world) + WORLD.pipeWidth < x - WORLD.ballRadius
    ) {
      pipe++;
    }
    const distance = pipeX(pipe, scrollX, world) - x;
    const gapY = gapCentre(course, pipe, tick, world);
    const gapSpeed = gapVelocity(pipe, tick, world);
    let start = -1;
    for (let row = 0; row <= rows; row++) {
      writeInputs(inputs, (row + 0.5) * CELL, fallSpeed, distance, gapY, gapSpeed);
      const jumps = row < rows && forward(genome, inputs, hidden) > 0;
      if (jumps && start === -1) start = row;
      if (!jumps && start !== -1) {
        map.fillRect(column, start, 1, row - start);
        start = -1;
      }
    }
  }
  ctx.globalAlpha = OPACITY;
  ctx.drawImage(buffer, 0, 0, columns * CELL, rows * CELL);
  ctx.globalAlpha = 1;
}
