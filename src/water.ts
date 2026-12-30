import type { Field } from './field';
import { shapesOf, type Scene } from './scenes';
import { RATE, type Order } from './tank';

export interface Tide {
  /** From crest to crest, in percent of the width. */
  wavelength: number;
  /** Drops in a second. */
  rain: number;
}

/** So many steps at once at most. On a slow computer the water is slower. */
const MOST_STEPS = 6;
const BUFFERS = 3;

/** A ripple tank. A worker calculates it, so the page has its time for the charts. */
export function createWater(scene: Scene, size: number, tide: () => Tide): Field {
  const worker = new Worker(new URL('./water.worker.ts', import.meta.url), { type: 'module' });
  // While one is shown the worker already fills the next one.
  const resting = Array.from({ length: BUFFERS }, () => new Float32Array(size * size)), ready: typeof resting = [];
  let touches: Order['touches'] = [];
  /** Steps that were ordered, and steps that were left out because there were too many. */
  let ordered = 0, skipped = 0;
  worker.onmessage = ({ data }: MessageEvent<Float32Array<ArrayBuffer>>) => { ready.push(data); };
  worker.postMessage({ scene, size });

  return {
    columns: size, rows: size,
    outlines: shapesOf(scene).map(shape => shape.outline.map(share => share * size)),
    across: { label: 'Width (cm)', from: 0, to: 100 },
    deep: { label: 'Depth (cm)', from: 0, to: 100 },
    up: { label: 'Height', from: -1.2, to: 1.2 },
    shape: [3, 0.45, 3],
    write(heights, time) {
      const fresh = ready.shift();
      if (fresh) {
        heights.set(fresh);
        resting.push(fresh);
      }
      const due = Math.floor(time * RATE) - skipped - ordered;
      if (resting.length && due > 0) {
        const steps = Math.min(due, MOST_STEPS);
        ordered += steps;
        skipped += due - steps;
        // The same memory goes to the worker and comes back, nothing is copied on the way.
        const buffer = resting.pop()!;
        worker.postMessage({ steps, touches, ...tide(), heights: buffer } satisfies Order, [buffer.buffer]);
        touches = [];
      }
      return fresh !== undefined;
    },
    touch(column, row) { touches.push([column, row]); },
    close() { worker.terminate(); },
  };
}
