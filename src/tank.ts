import { shapesOf, type Scene } from './scenes';

/** Steps of the calculation in a second. */
export const RATE = 237;
/** The square of the speed of a wave, in cells per step. From 0.5 on the calculation would explode. */
const SPEED = 0.4;
/** The slower waves in shallow water. */
const SHALLOW = 0.45 * SPEED;
const WALL_HEIGHT = 1.1;

/** What the page wants from the water. */
export interface Order {
  steps: number;
  wavelength: number;
  rain: number;
  /** Columns and rows that a finger has touched. */
  touches: [number, number][];
  /** Gets the heights. */
  heights: Float32Array;
}

/**
 * Water in a tank. Each cell is pulled towards the mean of its neighbors, that is the wave equation.
 * Near the edges the water moves as if in honey, so no wave comes back.
 */
export function createTank({ scene, size }: { scene: Scene; size: number }) {
  const cells = size * size, shore = size * 0.1;
  let now = new Float32Array(cells), before = new Float32Array(cells);
  const speeds = new Float32Array(cells).fill(SPEED), brakes = new Float32Array(cells);
  const walls: number[] = [];
  let phase = 0, count = 0;
  let finger = { column: 0, row: 0, at: -Infinity };

  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      const inside = Math.min(row, column, size - 1 - row, size - 1 - column);
      // The brake grows slowly. A sudden one would throw the waves back.
      brakes[row * size + column] = 0.002 + Math.min(110 / size, 0.3) * Math.max(1 - inside / shore, 0) ** 2;
    }
  }
  for (const { kind, box, contains } of shapesOf(scene)) {
    for (let row = Math.round(box.front * size); row < box.back * size; row++) {
      for (let column = Math.round(box.left * size); column < box.right * size; column++) {
        if (!contains(column / size, row / size)) continue;
        speeds[row * size + column] = kind === 'wall' ? 0 : SHALLOW;
        if (kind === 'wall') walls.push(row * size + column);
      }
    }
  }

  /** Lifts the water around a place, or presses it down. In one of two moments it is a push, in both it is only another height. */
  function swell(x: number, y: number, radius: number, height: number, ...moments: Float32Array[]) {
    const reach = Math.ceil(radius * 3);
    for (let row = Math.max(Math.round(y) - reach, 1); row < Math.min(Math.round(y) + reach, size - 1); row++) {
      for (let column = Math.max(Math.round(x) - reach, 1); column < Math.min(Math.round(x) + reach, size - 1); column++) {
        const more = height * Math.exp(-((column - x) ** 2 + (row - y) ** 2) / (2 * radius * radius));
        for (const moment of moments) moment[row * size + column] += more;
      }
    }
  }

  function swing(length: number) {
    phase += 2 * Math.PI * Math.sqrt(SPEED) / length;
    if (scene === 'Two sources') {
      for (const y of [0.4, 0.6]) swell(0.3 * size, y * size, size / 150, 1.8 / length * Math.sin(phase), now);
      return;
    }
    // A long wave from the left side.
    const column = Math.round(shore), force = Math.sin(phase) * 1.3 * Math.PI * Math.sqrt(SPEED) / length;
    for (let row = 1; row < size - 1; row++) now[row * size + column] += force;
  }

  function touch(column: number, row: number) {
    const radius = size / 45, moves = count - finger.at < RATE / 5;
    // A finger that moves presses only as much as it moves on.
    const part = moves ? Math.min(Math.hypot(column - finger.column, row - finger.row) / radius, 1) : 1;
    swell(column, row, radius, -0.7 * part, now, before);
    finger = { column, row, at: count };
  }

  function step() {
    for (let row = 1; row < size - 1; row++) {
      for (let cell = row * size + 1, end = cell + size - 2; cell < end; cell++) {
        const height = now[cell];
        const pull = now[cell - 1] + now[cell + 1] + now[cell - size] + now[cell + size] - 4 * height;
        before[cell] = height + (height - before[cell]) * (1 - brakes[cell]) + speeds[cell] * pull;
      }
    }
    for (const cell of walls) before[cell] = 0;
    [now, before] = [before, now];
  }

  return {
    run({ steps, wavelength, rain, touches, heights }: Order) {
      for (const [column, row] of touches) touch(column, row);
      for (let k = 0; k < steps; k++, count++) {
        if (scene !== 'Open water') swing(wavelength / 100 * size);
        if (Math.random() < rain / RATE) swell(Math.random() * size, Math.random() * size, size / 45, -1.8, now, before);
        step();
      }
      heights.set(now);
      for (const cell of walls) heights[cell] = WALL_HEIGHT;
    },
  };
}
