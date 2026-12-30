import { useEffect, useState } from 'react';
import { PALETTES, type Palette } from './colors';
import { LiveView } from './LiveView';
import { ThemeProvider, THEMES } from './theme';
import { DETAILS, useField, type Detail, type Settings, type Source } from './useField';
import { usePrint } from './usePrint';
import { useWebGpu } from './useWebGpu';
import { SCENES, type Scene } from './scenes';

const SOURCES: Record<Source['kind'], { name: string; palette: Palette; start: number; hint: string }> = {
  water: { name: 'Water', palette: 'Ocean', start: 0.5, hint: 'Touch the water here' },
  sound: { name: 'Sound', palette: 'Fire', start: 0, hint: 'Touch the map to move the line' },
  terrain: { name: 'Terrain', palette: 'Terrain', start: 0.2, hint: 'Touch the map to move the line' },
  webcam: { name: 'Webcam', palette: 'Silver', start: 0.5, hint: 'Touch the map to move the line' },
};
const FIRST: Source = { kind: 'water', scene: 'Two sources', detail: 'Normal' };

export function App() {
  const hasWebGpu = useWebGpu();
  const [source, setSource] = useState(FIRST);
  const [settings, setSettings] = useState<Settings>({ wavelength: 5, rain: 0, flight: 60, smoothing: 3 });
  /** Nothing means the usual colors of the source. */
  const [chosen, setChosen] = useState<Palette>();
  const [height, setHeight] = useState(1);
  const [running, setRunning] = useState(true);
  const [turning, setTurning] = useState(false);
  const [audible, setAudible] = useState(false);
  const [light, setLight] = useState(false);
  const { opened, error } = useField(source, settings);
  const sound = opened?.sound;
  const look = SOURCES[(opened?.source ?? source).kind], palette = chosen ?? look.palette;

  usePrint();
  useEffect(() => { document.documentElement.dataset.theme = light ? 'light' : 'dark'; }, [light]);
  useEffect(() => {
    if (running) sound?.start();
    else sound?.pause();
  }, [sound, running]);
  useEffect(() => { sound?.setAudible?.(audible); }, [sound, audible]);

  function choose(next: Source) {
    if (next.kind !== source.kind) setChosen(undefined);
    setSource(next);
    setRunning(true);
  }
  const change = (part: Partial<Settings>) => setSettings({ ...settings, ...part });
  function chooseScene(scene: Scene) {
    if (source.kind !== 'water') return;
    change({ rain: scene === 'Open water' ? 3 : 0 });
    choose({ ...source, scene });
  }
  const openFile = (file?: File) => { if (file) choose({ kind: 'sound', voice: { kind: 'file', file } }); };

  return (
    <main
      onDragOver={event => event.preventDefault()}
      onDrop={event => {
        event.preventDefault();
        openFile(event.dataTransfer.files[0]);
      }}
    >
      <header>
        <h1>React Real-Time 3D Surface</h1>
        <p>
          <a href="https://gigasoft.com/react-chart-library">React chart library by Gigasoft</a>
          <a href="https://github.com/GigasoftInc/react-realtime-3d-surface-spectrogram-webgpu-proessentials">Source on GitHub</a>
        </p>
        <div role="group" aria-label="Source">
          <button aria-pressed={source.kind === 'water'} onClick={() => choose(FIRST)}>Water</button>
          <button aria-pressed={source.kind === 'sound'} onClick={() => choose({ kind: 'sound', voice: { kind: 'song' } })}>Sound</button>
          <button aria-pressed={source.kind === 'terrain'} onClick={() => choose({ kind: 'terrain' })}>Terrain</button>
          <button aria-pressed={source.kind === 'webcam'} onClick={() => choose({ kind: 'webcam' })}>Webcam</button>
        </div>
        <button aria-pressed={light} onClick={() => setLight(!light)}>Light theme</button>
      </header>
      <div className="controls">
        {source.kind === 'water' && (
          <>
            <div role="group" aria-label="Scene">
              {SCENES.map(scene => <button key={scene} aria-pressed={source.scene === scene} onClick={() => chooseScene(scene)}>{scene}</button>)}
            </div>
            {source.scene !== 'Open water' && <Slider name={`Wavelength ${settings.wavelength} cm`} min={3} max={9} step={0.5} value={settings.wavelength} onChange={wavelength => change({ wavelength })} />}
            <Slider name={`Rain ${settings.rain}`} min={0} max={10} step={1} value={settings.rain} onChange={rain => change({ rain })} />
            <label>
              <span>Detail</span>
              <select value={source.detail} onChange={event => choose({ ...source, detail: event.target.value as Detail })}>
                {Object.keys(DETAILS).map(name => <option key={name}>{name}</option>)}
              </select>
            </label>
          </>
        )}
        {source.kind === 'sound' && (
          <div role="group" aria-label="Sound">
            <button aria-pressed={source.voice.kind === 'song'} onClick={() => choose({ kind: 'sound', voice: { kind: 'song' } })}>Song</button>
            <button aria-pressed={source.voice.kind === 'microphone'} onClick={() => choose({ kind: 'sound', voice: { kind: 'microphone' } })}>Microphone</button>
            <label className="button" aria-current={source.voice.kind === 'file'}>
              Open a sound file
              <input
                type="file" accept="audio/*"
                onChange={event => {
                  openFile(event.target.files?.[0]);
                  event.target.value = '';
                }}
              />
            </label>
            {source.voice.kind !== 'microphone' && <button aria-pressed={audible} onClick={() => setAudible(!audible)}>Hear it</button>}
          </div>
        )}
        {source.kind === 'terrain' && <Slider name={`Flight ${settings.flight} rows a second`} min={0} max={250} step={10} value={settings.flight} onChange={flight => change({ flight })} />}
        {source.kind === 'webcam' && <Slider name="Smoothing" min={1} max={12} step={1} value={settings.smoothing} onChange={smoothing => change({ smoothing })} />}
        <Slider name="Height" min={0.2} max={2.5} step={0.1} value={height} onChange={setHeight} />
        <label>
          <span>Colors</span>
          <select value={palette} onChange={event => setChosen(event.target.value as Palette)}>
            {(Object.keys(PALETTES) as Palette[]).map(name => <option key={name}>{name}</option>)}
          </select>
        </label>
        <button aria-pressed={turning} onClick={() => setTurning(!turning)}>Turn</button>
        <button onClick={() => setRunning(!running)}>{running ? 'Pause' : 'Go on'}</button>
      </div>
      {error && <p role="alert">{error}</p>}
      {hasWebGpu === false
        ? <p className="notice" role="alert">This surface is drawn with WebGPU, and this browser does not offer it. A current Chrome or Edge does.</p>
        : opened && hasWebGpu
          ? (
            <ThemeProvider value={light ? THEMES.Light : THEMES.Dark}>
              <LiveView
                field={opened.field} start={look.start} hint={look.hint} palette={palette} height={height}
                running={running} turning={turning} onTurn={() => setTurning(!turning)}
              />
            </ThemeProvider>
          )
          : <p className="notice" role="status">{error ? 'Choose another source.' : 'Loading'}</p>}
    </main>
  );
}

function Slider({ name, onChange, ...range }: { name: string; min: number; max: number; step: number; value: number; onChange: (value: number) => void }) {
  return (
    <label>
      <span>{name}</span>
      <input type="range" {...range} onChange={event => onChange(event.target.valueAsNumber)} />
    </label>
  );
}
