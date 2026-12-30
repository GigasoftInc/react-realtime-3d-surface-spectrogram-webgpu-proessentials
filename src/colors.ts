import { PERGB } from 'proessentials-react';

export const PALETTES = {
  Ocean: ['#041035', '#0b3f8a', '#1287c8', '#4fd0d8', '#e9fbf2'],
  Fire: ['#050510', '#3b0f6f', '#a3256e', '#ee6a24', '#fbf6a0'],
  Terrain: ['#0b2a6b', '#1f7fb0', '#2e8b3d', '#a9b44c', '#8a6a48', '#f4f4f2'],
  Rainbow: ['#1a1a8c', '#1e8ce6', '#28c88c', '#f0dc3c', '#e6461e'],
  Silver: ['#101418', '#4a545e', '#8d99a5', '#ccd5dd', '#ffffff'],
} as const;
export type Palette = keyof typeof PALETTES;

/** A color of the page as a color of the chart. */
export function chartColor(color: string) {
  const value = parseInt(color.slice(1), 16);
  return PERGB(255, value >> 16, (value >> 8) & 255, value & 255);
}
