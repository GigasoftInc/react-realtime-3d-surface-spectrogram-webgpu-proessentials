import type { Pe3doChart, Pe3doEnums, PesgoChart, PesgoEnums } from 'proessentials-react';
import { chartColor, PALETTES, type Palette } from './colors';
import type { Theme } from './theme';

/** A number that no source gives. */
export const NOTHING = -1e9;

/** The look that all charts share. */
export function prepare(chart: PesgoChart | Pe3doChart, E: PesgoEnums | Pe3doEnums, name: string) {
  chart.PeString.MainTitle = chart.PeString.SubTitle = '';
  chart.PeColor.BitmapGradientMode = false;
  chart.PeColor.QuickStyle = E.QuickStyle.DarkNoBorder;
  chart.PeConfigure.BorderTypes = E.TABorder.NoBorder;
  chart.PeFont.Fixed = true;
  chart.PeFont.FontSize = E.FontSize.Medium;
  chart.PeLegend.Show = false;
  chart.PeUserInterface.Allow.FocalRect = false;
  chart.PeConfigure.PrepareImages = true;
  chart.PeConfigure.CacheBmp = true;
  const { Dialog, Menu } = chart.PeUserInterface;
  Dialog.Color = false;
  Dialog.ExportFileDef = name;
  Menu.QuickStyle = Menu.ViewingStyle = Menu.PlotMethod = Menu.DataShadow = Menu.MarkDataPoints = Menu.ShowLegend = Menu.DataPrecision = E.MenuControl.Hide;
}

export function setTheme({ PeColor }: PesgoChart | Pe3doChart, { background, text }: Theme) {
  PeColor.Desk = PeColor.GraphBackground = chartColor(background);
  PeColor.GraphForeground = PeColor.Text = chartColor(text);
}

/** The chart has 100 colors at most, the mixed ones included. */
export function setPalette({ PeColor, PeFunction }: PesgoChart | Pe3doChart, E: PesgoEnums | Pe3doEnums, palette: Palette) {
  const colors = PALETTES[palette];
  PeColor.ContourColors.clear();
  colors.forEach((color, i) => { PeColor.ContourColors[i] = chartColor(color); });
  PeColor.ContourColorBlends = Math.min(Math.floor(90 / colors.length), 20);
  PeColor.ContourColorSet = E.ContourColorSet.ContourColors;
  PeFunction.Force3dxNewColors = true;
}

export interface Shared {
  /** The numbers themselves. Ask for them again each time, because the memory of the engine moves when it grows. */
  view: () => Float32Array;
  free: () => void;
}

/** A place in the memory of the engine that a chart reads directly. Nothing is copied when the numbers change. */
export function share(list: Pe3doChart['PeData']['Y'], values: Float32Array): Shared {
  const block = list.allocate(values.length);
  block.set(values);
  list.useDataAtLocation(block, values.length);
  return {
    view: () => block.array as Float32Array,
    free() {
      list.useDataAtLocation();
      block.free();
    },
  };
}
