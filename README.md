# React Real-Time 3D Surface Chart, with a 3D Spectrogram and a Ripple Tank

This React and TypeScript project draws a 3D surface in which every point gets a new height in every picture. It reaches 50 pictures a second with 590,000 points, and 45 with a million.
The surface has four sources: waves in a tank that you can touch, the sound of a song or your microphone, a flight over a terrain, and your webcam.
The charts are drawn by the C++ engine of ProEssentials on WebGPU.

**See this repo live now in your browser:**
**[Real-time 3D surface, live](https://gigasoft.com/react-realtime-3d-surface-live-demo/)**. You do not have to install anything.

![React real-time 3D surface: water waves from two sources in 3D, the same waves from above, and their heights along a line](docs/React-Real-Time-3D-Surface-Chart-Ripple-Tank-ProEssentials.jpg)

| Waves behind a double slit | Interference of two sources |
| --- | --- |
| ![Double slit experiment as a React 3D surface: circular waves behind two gaps in a wall overlap to a striped pattern](docs/React-3D-Double-Slit-Wave-Interference-ProEssentials.jpg) | ![Interference pattern of two wave sources as a React 3D surface in rainbow colors](docs/React-3D-Two-Source-Interference-Pattern-ProEssentials.jpg) |
| **A lens of shallow water focuses the waves** | **An island with waves around it** |
| ![Waves that become slower in a circle of shallow water and meet in a focus behind it, with a line along the middle](docs/React-3D-Wave-Refraction-Lens-Ripple-Tank-ProEssentials.jpg) | ![Waves that are thrown back by a round island and bend around it, in silver colors](docs/React-3D-Wave-Diffraction-Island-ProEssentials.jpg) |
| **Raindrops on open water** | **A flight over a terrain** |
| ![React 3D water surface with the rings and splashes of raindrops](docs/React-3D-Water-Surface-Rain-Drops-ProEssentials.jpg) | ![React 3D terrain surface with a mountain range beside a plain, and a line that shows its profile](docs/React-3D-Terrain-Flight-Real-Time-Surface-ProEssentials.jpg) |


- [React chart library](https://gigasoft.com/react-chart-library), what the library does
- [proessentials-react on npm](https://www.npmjs.com/package/proessentials-react)
- [React 3D animation of DNA repair](https://github.com/GigasoftInc/react-3d-animation-molecular-modeling-visualization-dna-repair-proessentials), a molecular model with four enzymes at work
- [28 React chart examples](https://github.com/GigasoftInc/react-chart-examples-typescript-proessentials), one file each: line, bar, pie, contour, real-time, 3D
- [React 3D surface chart](https://github.com/GigasoftInc/react-3d-surface-chart-webgpu-proessentials), 1.8 million points on WebGPU, or your own picture
- [React real-time heatmap](https://github.com/GigasoftInc/react-realtime-heatmap-spectrogram-proessentials), a flat spectrogram with notes, levels and zoom
- [React high performance chart](https://github.com/GigasoftInc/react-fastest-high-performance-chart-webgpu-proessentials), 100 million points, all new in every frame
- [React LiDAR viewer](https://github.com/GigasoftInc/react-lidar-point-cloud-viewer-las-laz-proessentials), opens LAS and LAZ, with map and cross section
- [React 3D weather radar](https://github.com/GigasoftInc/react-nexrad-3d-weather-radar-viewer-proessentials), live NEXRAD scans, storms in 3D
- [React CT and MRI viewer](https://github.com/GigasoftInc/react-ct-mri-dicom-nifti-viewer-proessentials), opens DICOM and NIfTI
- [React candlestick chart with trading signals](https://github.com/GigasoftInc/react-candlestick-chart-trading-signals-proessentials)
- [React 3D surface, heatmap and candlestick examples](https://github.com/GigasoftInc/proessentials-js-react-charts), a smaller start with four charts
- The flight over the terrain in C#:
  [WPF](https://github.com/GigasoftInc/wpf-3d-surface-realtime-computeshader-proessentials),
  [WinForms](https://github.com/GigasoftInc/winforms-chart-3d-surface-realtime-computeshader-circularbuffer-proessentials),
  [WinUI](https://github.com/GigasoftInc/winui-3d-surface-realtime-computeshader-proessentials)

---

## Run it

```
git clone https://github.com/GigasoftInc/react-realtime-3d-surface-spectrogram-webgpu-proessentials.git
cd react-realtime-3d-surface-spectrogram-webgpu-proessentials
npm install
npm start
```

Then open the address it prints, in a browser with WebGPU, such as a current Chrome or Edge.

---

## Your own data

The charts get their data through one small interface, `Field` in `src/field.ts`. A source tells the charts how many points it has and which axes they need, and it writes its heights before each picture:

```ts
import type { Field } from './field';

export function createHills(): Field {
  const columns = 600, rows = 400;
  return {
    columns, rows,
    across: { label: 'X', from: 0, to: 60 },
    deep: { label: 'Z', from: 0, to: 40 },
    up: { label: 'Height', from: -1, to: 1 },
    shape: [3, 0.5, 2],
    write(heights, time) {
      for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) heights[row * columns + column] = Math.sin(column / 40 + time) * Math.cos(row / 30);
      }
      return true;
    },
  };
}
```

To show this source, add it to the function `open` in `src/useField.ts`. If your measurements come from a WebSocket, keep the newest message and copy it with `heights.set(...)`. When no new message has arrived, return `false`, and the charts are not drawn again.

---

## How the surface gets new heights

The heights are stored in the memory of the engine, where the chart reads them directly. A `Float32Array` gives your code access to this memory, so the heights do not go through React state:

```ts
const block = Pe3do1.PeData.Y.allocate(columns * rows);
Pe3do1.PeData.Y.useDataAtLocation(block, columns * rows);
Pe3do1.PeData.ComputeShader = true;
```

After that, three lines draw the next picture. The graphics card builds all polygons again, while the axes and labels stay as they are:

```ts
block.array.set(heights);
Pe3do1.PeFunction.Force3dxVerticeRebuild = true;
control.invalidate();
```

Read `block.array` again before each use, because the memory of the engine can move when it grows.

All rows have the same X values, and all columns have the same Z values, so the chart needs these values only once:

```ts
Pe3do1.PeData.DuplicateDataX = E.DuplicateData.PointIncrement;
Pe3do1.PeData.DuplicateDataZ = E.DuplicateData.SubsetIncrement;
```

The app does not use more memory the longer it runs.

## Speed

The table shows the speed of the whole app, with all three charts and new heights for every point in every picture:

| Points | Pictures per second | Work for each picture |
| --- | --- | --- |
| 589,824 (768 x 768) | 50 | 5.4 ms |
| 720,000 (900 x 800) | 50 | 6.7 ms |
| 1,048,576 (1024 x 1024) | 45 | 7.1 ms |

The numbers were measured in Chrome with a GeForce RTX 3090 and a screen that shows 50 pictures per second. The last column is the time that the page itself needs, without the time of the graphics card. The line below the charts shows both numbers for your own computer.

---

## The water

![React double slit simulation: the waves in 3D seen over the wall, the same waves from above, and their heights along the middle](docs/React-Double-Slit-Simulation-3D-Surface-Heatmap-ProEssentials.jpg)

`src/tank.ts` calculates the wave equation in 237 steps per second. In each step, every cell is pulled towards the mean of its four neighbors:

```ts
const pull = now[cell - 1] + now[cell + 1] + now[cell - size] + now[cell + size] - 4 * height;
before[cell] = height + (height - before[cell]) * (1 - brakes[cell]) + speeds[cell] * pull;
```

The interference, the pattern behind the double slit and the shadow of the island all follow from these two lines. The lens is a circle in which the waves are slower. A brake that grows towards the edges keeps the waves from coming back.
The calculation runs in a web worker. Its results are transferred to the page, not copied.

## The sound

![React 3D spectrogram: twelve seconds of a song as a landscape, with the spectrum of this moment](docs/React-3D-Spectrogram-Audio-Waterfall-ProEssentials.jpg)

`src/spectrum.ts` contains a fast Fourier transform with a Hann window. It turns 4,096 samples into 640 levels between 40 and 8,000 Hz. The app adds a new row at the front 50 times a second, and the older rows move back.
The browser only measures the sound of the microphone and the picture of the webcam, and nothing is recorded or sent. Browsers allow access to both only on pages with https and on localhost.

---

## What is in it

| file | shows |
| --- | --- |
| `src/App.tsx` | The page and its controls |
| `src/LiveView.tsx` | The loop that feeds the three charts, the file to read first |
| `src/SurfaceChart.tsx`, `src/MapChart.tsx`, `src/LineChart.tsx` | One component for each chart |
| `src/field.ts` | What a source has to offer |
| `src/water.ts`, `src/water.worker.ts`, `src/tank.ts`, `src/scenes.ts` | The water |
| `src/sound.ts`, `src/spectrum.ts`, `src/recording.ts`, `src/microphone.ts` | The sound |
| `src/terrain.ts`, `src/webcam.ts` | The flight, and the camera |
| `src/useField.ts` | A hook that opens a source and closes the one before |
| `src/useAnimation.ts` | A hook for the animation loop, with cleanup |
| `src/prepare.ts` | The look that the charts share, and the shared memory |

The app works with Strict Mode, with React 18 and 19, and with Next.js. In Next.js, load the page as a client component and begin the paths in `src/sound.ts` and `src/terrain.ts` with a slash.

---

## Controls

| Input | Action |
| --- | --- |
| Drag in 3D | Turns the surface. With the shift key, it moves the surface |
| Mouse wheel in 3D | Zooms |
| Double click in 3D, or Turn | Starts and stops a rotation |
| Click or drag on the map | Moves the line. In the water, it also makes waves |
| Wavelength, Rain | Change the water while it runs |
| Detail | 512, 768 or 1024 points on each side of the water |
| Song, Microphone, Open a sound file | Choose the sound. You can also drop a file of up to 20 MB on the page |
| Hear it | Plays the song or the file, in step with the picture |
| Pause | Stops the picture. You can still turn the surface and move the line |
| Right click on a chart | Opens the menu for export as PNG or JPG, printing and titles |

---

The song is called "Nobody Renders Like We Do" and was made by Gigasoft.

## License

The chart engine of ProEssentials is free for commercial use under USD 250,000 annual revenue, see [PEJS-LICENSE.md](PEJS-LICENSE.md) and [gigasoft.com/license](https://gigasoft.com/license).
Companies above that need a license, which is perpetual and royalty free. `proessentials-react` is under the MIT license, see also [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
