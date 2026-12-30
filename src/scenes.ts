export const SCENES = ['Two sources', 'Double slit', 'Lens', 'Island', 'Open water'] as const;
export type Scene = typeof SCENES[number];

/** Something in the tank. All places are shares of its width, from the left and from the front. */
export interface Shape {
  /** Waves cannot go through a wall. Where the water is shallow they are slower. */
  kind: 'wall' | 'shallow';
  box: { left: number; right: number; front: number; back: number };
  contains: (x: number, y: number) => boolean;
  /** Places from the left and from the front in turns. */
  outline: number[];
}

const board = (left: number, right: number, front: number, back: number): Shape => ({
  kind: 'wall', box: { left, right, front, back }, contains: () => true,
  outline: [left, front, right, front, right, back, left, back, left, front],
});

const circle = (kind: Shape['kind'], x: number, y: number, radius: number): Shape => ({
  kind, box: { left: x - radius, right: x + radius, front: y - radius, back: y + radius },
  contains: (column, row) => Math.hypot(column - x, row - y) < radius,
  outline: Array.from({ length: 65 }, (_, k) => [x + radius * Math.cos(k / 32 * Math.PI), y + radius * Math.sin(k / 32 * Math.PI)]).flat(),
});

export function shapesOf(scene: Scene): Shape[] {
  switch (scene) {
    case 'Double slit': return [board(0.25, 0.262, 0, 0.37), board(0.25, 0.262, 0.42, 0.58), board(0.25, 0.262, 0.63, 1)];
    case 'Lens': return [circle('shallow', 0.4, 0.5, 0.2)];
    case 'Island': return [circle('wall', 0.42, 0.5, 0.09)];
    default: return [];
  }
}
