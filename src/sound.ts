import type { Field } from './field';
import { openMicrophone } from './microphone';
import { createRecording, type Sound } from './recording';
import { BLOCK, createSpectrum, SILENCE } from './spectrum';

export type Voice = { kind: 'song' } | { kind: 'microphone' } | { kind: 'file'; file: File };

const SONG = './data/song.mp3';
/** The song starts here, so the surface is full from the first moment. */
const SONG_START = 20;
const SAMPLE_RATE = 44100;
const LARGEST_FILE = 20e6;
/** Rows in a second. */
const RATE = 50;
const LOWEST = 40, HIGHEST = 8000;
const MARKS: [number, string][] = [[50, '50'], [100, '100'], [200, '200'], [500, '500'], [1000, '1k'], [2000, '2k'], [5000, '5k Hz']];
/** In dB. */
const QUIET = -90, LOUD = -10;

export async function openVoice(voice: Voice): Promise<Sound> {
  if (voice.kind === 'microphone') return openMicrophone();
  if (voice.kind === 'file') {
    if (voice.file.size > LARGEST_FILE) throw new Error('Please choose a file with less than 20 MB.');
    return createRecording(await decode(await voice.file.arrayBuffer()));
  }
  const response = await fetch(SONG);
  if (!response.ok) throw new Error('The song could not be loaded.');
  return createRecording(await decode(await response.arrayBuffer()), SONG_START);
}

function decode(data: ArrayBuffer) {
  return new OfflineAudioContext(1, 1, SAMPLE_RATE).decodeAudioData(data);
}

/** A sound as a landscape: low tones on the left, the present moment in front, and the past moves away. */
export function createSoundField(sound: Sound, columns: number, rows: number): Field {
  const spectrum = createSpectrum(sound.sampleRate, { rows: columns, lowest: LOWEST, highest: HIGHEST, logarithmic: true });
  const block = new Float32Array(BLOCK), levels = new Float32Array(columns);
  const present = () => Math.floor(sound.time() * RATE);
  let newest = present() - rows;

  return {
    columns, rows,
    across: { label: 'Frequency (Hz)', from: LOWEST, to: HIGHEST, logarithmic: true, marks: MARKS },
    deep: { label: 'Seconds ago', from: 0, to: rows / RATE },
    up: { label: 'dB', from: QUIET, to: LOUD },
    shape: [2.9, 0.65, 3.1],
    write(heights) {
      const now = present(), added = Math.min(Math.max(now - newest, 0), rows);
      if (added === 0) return false;
      heights.copyWithin(added * columns, 0, (rows - added) * columns);
      for (let k = 0; k < added; k++) {
        const time = (now - k) / RATE;
        if (time < 0 || sound.time() - time > sound.reach) levels.fill(SILENCE);
        else {
          sound.read(time, block);
          spectrum.measure(block, levels);
        }
        for (let column = 0; column < columns; column++) heights[k * columns + column] = Math.min(Math.max(levels[column], QUIET), LOUD);
      }
      newest = now;
      return true;
    },
    close() { sound.close(); },
  };
}
