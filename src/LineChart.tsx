import { useImperativeHandle, useRef, type Ref } from 'react';
import { Pesgo, type PesgoChart, type PesgoEnums } from 'proessentials-react';
import { chartColor } from './colors';
import { formOf, placesOn, type Field } from './field';
import { NOTHING, prepare, setTheme } from './prepare';
import { useTheme } from './theme';

export interface LineHandle {
  draw: (heights: Float32Array, row: number) => void;
}

const GRID = chartColor('#7a8692');

/** The heights along one row. */
export function LineChart({ field, handle }: { field: Field; handle: Ref<LineHandle> }) {
  const theme = useTheme(), form = formOf(field);
  const chart = useRef<PesgoChart>(null);
  const control = useRef<PeControl>(undefined);
  /** The form that the chart was made for. */
  const made = useRef<string>(undefined);
  const { columns } = field;

  useImperativeHandle(handle, () => ({
    draw(heights, row) {
      if (!chart.current || made.current !== form) return;
      chart.current.PeData.Y.CopyFrom(heights.subarray(row * columns, (row + 1) * columns), 1, columns);
      // Only the line is new. The rest of the image stays.
      chart.current.PeFunction.Force3dxVerticeRebuild = true;
      control.current!.invalidate();
    },
  }));

  function show(Pesgo1: PesgoChart, E: PesgoEnums) {
    if (made.current !== form) setForm(Pesgo1, E, field);
    made.current = form;
    setTheme(Pesgo1, theme);
    Pesgo1.PeColor.SubsetColors[0] = chartColor(theme.line);
    Pesgo1.PeFunction.ReinitializeResetImage();
  }

  return (
    <Pesgo
      ref={chart}
      className="chart"
      deps={[form, theme]}
      onInit={(Pesgo1, E, created) => {
        control.current = created;
        made.current = undefined;
        initialize(Pesgo1, E);
        show(Pesgo1, E);
      }}
      onUpdate={show}
    />
  );
}

function initialize(Pesgo1: PesgoChart, E: PesgoEnums) {
  Pesgo1.PeConfigure.RenderEngine = E.RenderEngine.Direct3D;
  prepare(Pesgo1, E, 'section');
  Pesgo1.PeData.Subsets = 1;
  Pesgo1.PeData.NullDataValue = NOTHING;
  Pesgo1.PePlot.Method = E.SGraphPlottingMethod.Line;
  Pesgo1.PePlot.SubsetLineTypes[0] = E.LineType.MediumSolid;
  Pesgo1.PePlot.DataShadows = E.DataShadows.None;
  Pesgo1.PeGrid.GridBands = false;
  Pesgo1.PeUserInterface.Allow.Zooming = E.AllowZooming.None;
  // Room for the caption and for the name of the axis.
  Pesgo1.PeConfigure.ImageAdjustTop = 200;
  Pesgo1.PeConfigure.ImageAdjustLeft = 60;
}

/** Another number of points, or other scales. */
function setForm(Pesgo1: PesgoChart, E: PesgoEnums, { columns, across, up }: Field) {
  // For frequencies the axis has their logarithms, and gets the numbers that are usual for sound.
  const place = across.logarithmic ? Math.log10 : (value: number) => value;
  Pesgo1.PeData.Points = columns;
  Pesgo1.PeData.X.CopyFrom(placesOn(across, columns).map(place), 1, columns);
  Pesgo1.PeData.Y.CopyFrom(new Float32Array(columns).fill(up.from), 1, columns);
  const { Configure } = Pesgo1.PeGrid;
  Configure.ManualScaleControlX = Configure.ManualScaleControlY = E.ManualScaleControl.MinMax;
  [Configure.ManualMinX, Configure.ManualMaxX] = [place(across.from), place(across.to)];
  [Configure.ManualMinY, Configure.ManualMaxY] = [up.from, up.to];
  const { Line } = Pesgo1.PeAnnotation, marks = across.marks ?? [];
  for (const list of [Line.XAxis, Line.XAxisType, Line.XAxisColor, Line.XAxisText]) list.clear();
  marks.forEach(([mark, text], i) => {
    Line.XAxis[i] = place(mark);
    Line.XAxisType[i] = E.LineAnnotationType.GridLine;
    Line.XAxisColor[i] = GRID;
    Line.XAxisText[i] = `|h${text}`; // below the axis
  });
  Line.TextSize = 100;
  Pesgo1.PeAnnotation.Show = Line.XAxisShow = marks.length > 0;
  Pesgo1.PeGrid.Option.ShowXAxis = marks.length ? E.ShowAxis.Empty : E.ShowAxis.All;
  Pesgo1.PeConfigure.ImageAdjustBottom = marks.length ? 200 : 0;
  Pesgo1.PeString.XAxisLabel = across.label;
  Pesgo1.PeString.YAxisLabel = up.label;
}
