import { useEffect, useImperativeHandle, useRef, useState, type MouseEvent, type PointerEvent, type Ref } from 'react';
import { Pesgo, type PesgoChart, type PesgoEnums } from 'proessentials-react';
import type { Palette } from './colors';
import { formOf, placesOn, type Field } from './field';
import { NOTHING, prepare, setPalette, setTheme, share, type Shared } from './prepare';
import { useTheme } from './theme';

/** More columns than this cannot be seen on a small map. */
const MOST = 420;

export interface MapHandle {
  draw: (heights: Float32Array) => void;
}

interface Props {
  field: Field;
  palette: Palette;
  /** The row of the line. */
  row: number;
  onTouch: (column: number, row: number) => void;
  handle: Ref<MapHandle>;
}

/** The same surface from above. A touch moves the line, and the water. */
export function MapChart({ field, palette, row, onTouch, handle }: Props) {
  const { columns, rows } = field, step = Math.ceil(Math.max(columns, rows) / MOST);
  const [wide, high] = [Math.floor(columns / step), Math.floor(rows / step)];
  const theme = useTheme(), form = formOf(field);
  const chart = useRef<PesgoChart>(null);
  const control = useRef<PeControl>(undefined);
  /** What the chart reads, and the form that it was made for. */
  const memory = useRef<{ form: string; heights: Shared; across: Shared; deep: Shared }>(undefined);
  const host = useRef<HTMLDivElement>(null);
  /** Where the grid stands in the chart, in pixels. */
  const [area, setArea] = useState<{ left: number; top: number; width: number; height: number }>();

  function free() {
    if (!memory.current) return;
    const { heights, across, deep } = memory.current;
    for (const shared of [heights, across, deep]) shared.free();
    memory.current = undefined;
  }
  useEffect(() => free, []);

  useImperativeHandle(handle, () => ({
    draw(heights) {
      if (!chart.current || memory.current?.form !== form) return;
      const map = memory.current.heights.view();
      // Outside of the scale there is no color.
      const { from, to } = field.up;
      for (let y = 0; y < high; y++) for (let x = 0; x < wide; x++) map[y * wide + x] = Math.min(Math.max(heights[y * step * columns + x * step], from), to);
      chart.current.PeFunction.Force3dxVerticeRebuild = true;
      control.current!.invalidate();
    },
  }));

  function measure(Pesgo1: PesgoChart) {
    const { left, top, right, bottom } = Pesgo1.PeFunction.GetRectGraph();
    setArea({ left, top, width: right - left, height: bottom - top });
  }
  useEffect(() => {
    // After the chart has taken its new size.
    const observer = new ResizeObserver(() => requestAnimationFrame(() => { if (chart.current) measure(chart.current); }));
    observer.observe(host.current!);
    return () => observer.disconnect();
  }, []);

  /** Another number of points, or other scales. */
  function setForm(Pesgo1: PesgoChart, E: PesgoEnums) {
    free();
    Pesgo1.PeData.Subsets = high;
    Pesgo1.PeData.Points = wide;
    setScales(Pesgo1, E, field);
    memory.current = {
      form,
      heights: share(Pesgo1.PeData.Z, new Float32Array(wide * high).fill(field.up.from)),
      across: share(Pesgo1.PeData.X, placesOn(field.across, wide)),
      deep: share(Pesgo1.PeData.Y, placesOn(field.deep, high)),
    };
  }

  function show(Pesgo1: PesgoChart, E: PesgoEnums) {
    if (memory.current?.form !== form) setForm(Pesgo1, E);
    setTheme(Pesgo1, theme);
    setPalette(Pesgo1, E, palette);
    Pesgo1.PeFunction.Force3dxVerticeRebuild = true;
    Pesgo1.PeFunction.ReinitializeResetImage();
    measure(Pesgo1);
  }

  function touch(event: PointerEvent<SVGElement>) {
    if (!(event.buttons & 1)) return;
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width, y = 1 - (event.clientY - box.top) / box.height;
    if (x >= 0 && x <= 1 && y >= 0 && y <= 1) onTouch(Math.round(x * (columns - 1)), Math.round(y * (rows - 1)));
  }

  /** The drawing lies above the chart, so it hands a right click on. */
  function openMenu(event: MouseEvent) {
    event.preventDefault();
    host.current!.querySelector('canvas')!.dispatchEvent(new globalThis.MouseEvent('contextmenu', event.nativeEvent));
  }

  return (
    <div className="map" ref={host}>
      <Pesgo
        ref={chart}
        className="chart"
        deps={[form, palette, theme]}
        onInit={(Pesgo1, E, created) => {
          control.current = created;
          initialize(Pesgo1, E);
          show(Pesgo1, E);
        }}
        onUpdate={show}
      />
      {area && (
        <svg
          style={area} viewBox={`0 0 ${columns} ${rows}`} preserveAspectRatio="none" onContextMenu={openMenu}
          onPointerDown={event => {
            event.currentTarget.setPointerCapture(event.pointerId);
            touch(event);
          }}
          onPointerMove={touch}
        >
          <rect width={columns} height={rows} />
          {field.outlines?.map((points, i) => <polyline key={i} points={points.map((place, k) => k % 2 ? rows - place : place).join(' ')} />)}
          <line x1="0" y1={rows - row} x2={columns} y2={rows - row} />
        </svg>
      )}
    </div>
  );
}

function initialize(Pesgo1: PesgoChart, E: PesgoEnums) {
  Pesgo1.PeConfigure.RenderEngine = E.RenderEngine.Direct3D;
  prepare(Pesgo1, E, 'map');
  Pesgo1.PeData.DuplicateDataX = E.DuplicateData.PointIncrement;
  Pesgo1.PeData.DuplicateDataY = E.DuplicateData.SubsetIncrement;
  // Usually 0 means that a value is missing.
  Pesgo1.PeData.NullDataValueZ = NOTHING;
  Pesgo1.PePlot.Allow.ContourColors = true;
  Pesgo1.PePlot.Method = E.SGraphPlottingMethod.ContourColors;
  Pesgo1.PeData.ComputeShader = true;
  Pesgo1.PeData.StagingBufferX = Pesgo1.PeData.StagingBufferY = Pesgo1.PeData.StagingBufferZ = true;
  Pesgo1.PeGrid.LineControl = E.GridLineControl.None;
  Pesgo1.PeGrid.GridBands = false;
  Pesgo1.PeUserInterface.Allow.Zooming = E.AllowZooming.None;
  // Room for the caption and for the name of the axis.
  Pesgo1.PeConfigure.ImageAdjustTop = 200;
  Pesgo1.PeConfigure.ImageAdjustLeft = 60;
}

function setScales(Pesgo1: PesgoChart, E: PesgoEnums, { across, deep, up }: Field) {
  const { Configure } = Pesgo1.PeGrid;
  Configure.ManualScaleControlX = Configure.ManualScaleControlY = Configure.ManualScaleControlZ = E.ManualScaleControl.MinMax;
  [Configure.ManualMinX, Configure.ManualMaxX] = [across.from, across.to];
  [Configure.ManualMinY, Configure.ManualMaxY] = [deep.from, deep.to];
  [Configure.ManualMinZ, Configure.ManualMaxZ] = [up.from, up.to];
  Configure.XAxisScaleControl = across.logarithmic ? E.ScaleControl.Log : E.ScaleControl.Normal;
  Pesgo1.PeString.XAxisLabel = across.label;
  Pesgo1.PeString.YAxisLabel = deep.label;
}
