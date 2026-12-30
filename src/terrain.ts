import type { Field } from './field';

const FILE = './data/terrain.bin.gz';
/** The whole land, in 16 bit numbers. */
const WIDTH = 1000, LENGTH = 1500;

export async function loadTerrain() {
  const response = await fetch(FILE);
  if (!response.ok) throw new Error('The terrain could not be loaded.');
  const blob = await response.blob();
  // Some servers unpack the file on the way.
  const [first, second] = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
  const packed = first === 0x1f && second === 0x8b;
  const steps = new Int16Array(await new Response(packed ? blob.stream().pipeThrough(new DecompressionStream('gzip')) : blob).arrayBuffer());
  // Each number is the step from its left neighbor, that packs better.
  for (let row = 0; row < LENGTH; row++) for (let i = row * WIDTH + 1; i < (row + 1) * WIDTH; i++) steps[i] += steps[i - 1];
  return steps;
}

/** A flight over a land without an end: at its border the way goes back, so there is no jump. */
export function createTerrain(land: Int16Array, columns: number, rows: number, speed: () => number): Field {
  let flown = 0, last = 0, seen = -rows;
  const left = Math.floor((WIDTH - columns) / 2);
  const rowOf = (number: number) => {
    const turn = 2 * (LENGTH - 1), place = (number % turn + turn) % turn;
    return place < LENGTH ? place : turn - place;
  };
  return {
    columns, rows,
    across: { label: 'West to east', from: 0, to: columns },
    deep: { label: 'Ahead', from: 0, to: rows },
    up: { label: 'Height', from: 600, to: 1950 },
    shape: [3, 0.55, 3 * rows / columns],
    write(heights, time) {
      flown += Math.max(time - last, 0) * speed();
      last = time;
      const now = Math.floor(flown), added = Math.min(now - seen, rows);
      if (added <= 0) return false;
      // What was ahead comes nearer.
      heights.copyWithin(0, added * columns);
      for (let k = rows - added; k < rows; k++) {
        const from = rowOf(now + k) * WIDTH + left;
        for (let column = 0; column < columns; column++) heights[k * columns + column] = land[from + column];
      }
      seen = now;
      return true;
    },
  };
}
