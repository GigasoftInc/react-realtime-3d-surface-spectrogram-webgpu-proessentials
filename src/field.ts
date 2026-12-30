/** The numbers along one side of a surface. */
export interface Axis {
  label: string;
  from: number;
  to: number;
  /** Equal steps are equal factors, for frequencies. */
  logarithmic?: boolean;
  /** Places and texts for a logarithmic axis. */
  marks?: [number, string][];
}

/**
 * A surface that changes all the time. This is all that the charts know about a source, so another one needs only this.
 * Row 0 is the side next to the viewer, column 0 is on the left.
 */
export interface Field {
  columns: number;
  rows: number;
  across: Axis;
  deep: Axis;
  up: Axis;
  /** Width, height and depth in the space of the chart. */
  shape: [number, number, number];
  /**
   * Writes the heights of this moment, row after row, straight into the memory of the chart. It has what was written the last time.
   * The time in seconds stands still during a pause. Returns false when nothing is new.
   */
  write: (heights: Float32Array, time: number) => boolean;
  /** Somebody touches the surface. */
  touch?: (column: number, row: number) => void;
  /** What stands in the field, for the map. Columns and rows in turns. */
  outlines?: number[][];
  close?: () => void;
}

/** Fields of the same form need the same charts, only the heights are others. */
export function formOf({ columns, rows, across, deep, up }: Field) {
  return JSON.stringify([columns, rows, across, deep, up]);
}

/** The place of each column or row on its axis. */
export function placesOn({ from, to, logarithmic }: Axis, count: number) {
  return Float32Array.from({ length: count }, (_, i) => {
    const share = i / (count - 1);
    return logarithmic ? from * (to / from) ** share : from + (to - from) * share;
  });
}
