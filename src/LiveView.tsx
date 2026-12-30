import { useEffect, useRef, useState } from 'react';
import type { Palette } from './colors';
import { formOf, type Field } from './field';
import { LineChart, type LineHandle } from './LineChart';
import { MapChart, type MapHandle } from './MapChart';
import { SurfaceChart, type SurfaceHandle } from './SurfaceChart';
import { useAnimation } from './useAnimation';

const number = new Intl.NumberFormat('en-US');

interface Props {
  field: Field;
  /** The row that the line shows first, from 0 to 1. */
  start: number;
  palette: Palette;
  height: number;
  running: boolean;
  turning: boolean;
  /** A double click turns the surface too. */
  onTurn: () => void;
  /** What the map says about a touch. */
  hint: string;
}

/** Three charts of one field. The heights go to the charts directly, React only gets a few numbers in a second. */
export function LiveView({ field, start, palette, height, running, turning, onTurn, hint }: Props) {
  const surface = useRef<SurfaceHandle>(null), map = useRef<MapHandle>(null), line = useRef<LineHandle>(null);
  const form = formOf(field), [moved, setMoved] = useState({ form, row: Math.round(start * (field.rows - 1)) });
  // In a field of another form the line begins at its usual place.
  const row = moved.form === form ? moved.row : Math.round(start * (field.rows - 1));
  const [speed, setSpeed] = useState({ pictures: 0, work: 0 });
  const clock = useRef({ time: 0, last: 0 });
  const counted = useRef({ since: 0, pictures: 0, work: 0 });

  function draw() {
    const { heights, draw: drawSurface } = surface.current!;
    drawSurface(row);
    map.current!.draw(heights()!);
    line.current!.draw(heights()!, row);
  }

  useAnimation(running, () => {
    const began = performance.now(), heights = surface.current?.heights();
    // After a pause, or while the page was in the background, the time does not jump.
    clock.current.time += Math.min(began - clock.current.last, 100) / 1000;
    clock.current.last = began;
    if (!heights || !field.write(heights, clock.current.time)) return;
    draw();

    const count = counted.current;
    count.pictures++;
    count.work += performance.now() - began;
    if (began - count.since < 500) return;
    setSpeed({ pictures: Math.round(count.pictures * 1000 / (began - count.since)), work: count.work / count.pictures });
    counted.current = { since: began, pictures: 0, work: 0 };
  });

  // The line moves during a pause too.
  useEffect(() => {
    if (!running && surface.current?.heights()) draw();
  }, [row, running]);

  const points = field.columns * field.rows;
  return (
    <>
      <div className="viewer">
        <figure className="surface" onDoubleClick={onTurn}>
          <SurfaceChart field={field} palette={palette} height={height} turning={turning} handle={surface} />
        </figure>
        <figure className="above">
          <figcaption>{hint}</figcaption>
          <MapChart
            field={field} palette={palette} row={row} handle={map}
            onTouch={(column, touched) => {
              field.touch?.(column, touched);
              setMoved({ form, row: touched });
            }}
          />
        </figure>
        <figure className="section">
          <figcaption>Along the line</figcaption>
          <LineChart field={field} handle={line} />
        </figure>
      </div>
      <p className="speed">
        <b>{number.format(points)} points</b> are all new {speed.pictures} times a second, which makes {(points * speed.pictures / 1e6).toFixed(1)} million points a second. The page works {speed.work.toFixed(1)} ms for each picture.
      </p>
    </>
  );
}
