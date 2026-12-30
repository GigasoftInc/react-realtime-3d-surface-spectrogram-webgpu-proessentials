import { useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import { Pe3do, type Pe3doChart, type Pe3doEnums } from 'proessentials-react';
import { chartColor, type Palette } from './colors';
import { formOf, placesOn, type Field } from './field';
import { prepare, setPalette, setTheme, share, type Shared } from './prepare';
import { useTheme } from './theme';

/** Places of the line on the surface. */
const LINE_POINTS = 400;

export interface SurfaceHandle {
  /** The memory with the heights, undefined until the chart is there. Ask again after each call to a chart, because it can move. */
  heights: () => Float32Array | undefined;
  /** Draws what is in the memory now, with a line along a row. */
  draw: (row: number) => void;
}

interface Props {
  field: Field;
  palette: Palette;
  /** 1 is the usual height. */
  height: number;
  turning: boolean;
  handle: Ref<SurfaceHandle>;
}

/** The surface in 3D. A drag turns it, the mouse wheel zooms, a drag with the shift key moves it. */
export function SurfaceChart({ field, palette, height, turning, handle }: Props) {
  const theme = useTheme(), form = formOf(field);
  const chart = useRef<Pe3doChart>(null);
  const control = useRef<PeControl>(undefined);
  /** What the chart reads, and the form that it was made for. */
  const memory = useRef<{ form: string; heights: Shared; across: Shared; deep: Shared }>(undefined);

  function free() {
    if (!memory.current) return;
    const { heights, across, deep } = memory.current;
    for (const shared of [heights, across, deep]) shared.free();
    memory.current = undefined;
  }
  useEffect(() => free, []);

  useImperativeHandle(handle, () => ({
    heights: () => chart.current && memory.current?.form === form ? memory.current.heights.view() : undefined,
    draw(row) {
      drawLine(chart.current!, row);
      // The graphics card builds all polygons again from the new heights.
      chart.current!.PeFunction.Force3dxVerticeRebuild = true;
      control.current!.invalidate();
    },
  }));

  function drawLine(Pe3do1: Pe3doChart, row: number) {
    const { columns, up } = field, { heights, across, deep } = memory.current!, { Graph } = Pe3do1.PeAnnotation;
    const count = Math.min(LINE_POINTS, columns), above = (up.to - up.from) * 0.012;
    const places = Array.from({ length: count }, (_, i) => Math.round(i / (count - 1) * (columns - 1)));
    const x = across.view(), y = heights.view(), z = deep.view()[row];
    const line = { x: places.map(column => x[column]), y: places.map(column => y[row * columns + column] + above) };
    Graph.X.CopyFrom(line.x, count);
    Graph.Y.CopyFrom(line.y, count);
    Graph.Z.CopyFrom(new Float32Array(count).fill(z), count);
    Pe3do1.PeFunction.Force3dxAnnotVerticeRebuild = true;
  }

  useEffect(() => {
    if (!chart.current) return;
    chart.current.PeUserInterface.AutoRotation = turning;
    control.current!.render();
  }, [turning]);

  /** Another number of points, or other scales. */
  function setForm(Pe3do1: Pe3doChart, E: Pe3doEnums) {
    const { columns, rows, across, deep, up } = field, { Graph } = Pe3do1.PeAnnotation;
    free();
    setScales(Pe3do1, E, field);
    memory.current = {
      form,
      heights: share(Pe3do1.PeData.Y, new Float32Array(columns * rows).fill(up.from)),
      across: share(Pe3do1.PeData.X, placesOn(across, columns)),
      deep: share(Pe3do1.PeData.Z, placesOn(deep, rows)),
    };
    const { LineContinue, MediumSolidLine } = E.GraphAnnotationType, count = Math.min(LINE_POINTS, columns);
    for (const list of [Graph.X, Graph.Y, Graph.Z, Graph.Type, Graph.Color]) list.clear();
    Graph.Type.CopyFrom(Int32Array.from({ length: count }, (_, i) => i ? LineContinue : MediumSolidLine), count);
    drawLine(Pe3do1, 0);
  }

  function show(Pe3do1: Pe3doChart, E: Pe3doEnums) {
    if (memory.current?.form !== form) setForm(Pe3do1, E);
    const count = Math.min(LINE_POINTS, field.columns);
    Pe3do1.PeAnnotation.Graph.Color.CopyFrom(new Uint32Array(count).fill(chartColor(theme.mark)), count);
    setTheme(Pe3do1, theme);
    setPalette(Pe3do1, E, palette);
    Pe3do1.PeGrid.Option.GridAspectY = field.shape[1] * height;
    Pe3do1.PeFunction.Force3dxVerticeRebuild = Pe3do1.PeFunction.Force3dxAnnotVerticeRebuild = true;
    // The first image prepares the graphics card, the second one shows the surface.
    Pe3do1.PeFunction.ReinitializeResetImage();
    Pe3do1.PeFunction.ReinitializeResetImage();
  }

  return (
    <Pe3do
      ref={chart}
      className="chart"
      deps={[form, palette, height, theme]}
      onInit={(Pe3do1, E, created) => {
        control.current = created;
        initialize(Pe3do1, E, created.width);
        show(Pe3do1, E);
      }}
      onUpdate={show}
    />
  );
}

function initialize(Pe3do1: Pe3doChart, E: Pe3doEnums, width: number) {
  Pe3do1.PeConfigure.RenderEngine = E.RenderEngine.Direct3D;
  Pe3do1.PePlot.PolyMode = E.PolyMode.SurfacePolygons;
  Pe3do1.PePlot.Method = E.ThreeDGraphPlottingMethod.Four; // colors by height
  Pe3do1.PePlot.Option.ShowWireFrame = false;
  prepare(Pe3do1, E, 'surface');

  // Every row has the same X values and every column the same Z values. The graphics card builds the surface from the heights.
  Pe3do1.PeData.DuplicateDataX = E.DuplicateData.PointIncrement;
  Pe3do1.PeData.DuplicateDataZ = E.DuplicateData.SubsetIncrement;
  Pe3do1.PeData.ComputeShader = true;
  Pe3do1.PeData.StagingBufferX = Pe3do1.PeData.StagingBufferY = Pe3do1.PeData.StagingBufferZ = true;
  Pe3do1.PeData.SkipRanging = true;

  Pe3do1.PeAnnotation.Show = Pe3do1.PeAnnotation.Graph.Show = true;
  Pe3do1.PeAnnotation.InFront = true;
  Pe3do1.PeFunction.SetLight(0, 5, -7, 5);
  const { Option } = Pe3do1.PePlot, { Scrollbar } = Pe3do1.PeUserInterface;
  Option.DxFitControlShape = false;
  // On a narrow screen the scales need more room.
  Option.DxZoom = width < 500 ? -7.8 : -6.4;
  Option.DxViewportX = 0.07;
  Option.DxViewportY = 0.6;
  Option.DxViewportPanFactor = 3;
  Scrollbar.ViewingHeight = 28;
  Scrollbar.DegreeOfRotation = 200;
  Scrollbar.HorzScrollBar = Scrollbar.VertScrollBar = false;
  Scrollbar.MouseDraggingX = Scrollbar.MouseDraggingY = true;
  Scrollbar.MouseWheelZoomFactor = 4;
  Scrollbar.ScrollSmoothness = Scrollbar.MouseWheelZoomSmoothness = 3;
  Pe3do1.PeUserInterface.RotationIncrement = E.RotationIncrement.IncBy1;
  Pe3do1.PeUserInterface.RotationSpeed = 100;
  Pe3do1.PeUserInterface.HotSpot.Data = false;
  Pe3do1.PeUserInterface.Cursor.PromptTracking = false;
}

function setScales(Pe3do1: Pe3doChart, E: Pe3doEnums, { columns, rows, across, deep, up, shape }: Field) {
  Pe3do1.PeData.Subsets = rows;
  Pe3do1.PeData.Points = columns;
  const { Configure } = Pe3do1.PeGrid, { Option } = Pe3do1.PePlot;
  Configure.ManualScaleControlX = Configure.ManualScaleControlY = Configure.ManualScaleControlZ = E.ManualScaleControl.MinMax;
  [Configure.ManualMinX, Configure.ManualMaxX] = [across.from, across.to];
  [Configure.ManualMinY, Configure.ManualMaxY] = [up.from, up.to];
  [Configure.ManualMinZ, Configure.ManualMaxZ] = [deep.from, deep.to];
  Configure.XAxisScaleControl = across.logarithmic ? E.ScaleControl.Log : E.ScaleControl.Normal;
  Option.ManualContourScaleControl = E.ManualScaleControl.MinMax;
  [Option.ManualContourMin, Option.ManualContourMax] = [up.from, up.to];
  Pe3do1.PeString.XAxisLabel = across.label;
  Pe3do1.PeString.YAxisLabel = up.label;
  Pe3do1.PeString.ZAxisLabel = deep.label;
  Pe3do1.PeGrid.Option.GridAspectX = shape[0];
  Pe3do1.PeGrid.Option.GridAspectZ = shape[2];
}
