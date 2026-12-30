import { useEffect, useRef, useState } from 'react';
import type { Field } from './field';
import { createSoundField, openVoice, type Voice } from './sound';
import type { Sound } from './recording';
import { createTerrain, loadTerrain } from './terrain';
import type { Scene } from './scenes';
import { createWater, type Tide } from './water';
import { openWebcam } from './webcam';

/** Columns and rows of the water. */
export const DETAILS = { Low: 512, Normal: 768, High: 1024 } as const;
export type Detail = keyof typeof DETAILS;

export type Source =
  | { kind: 'water'; scene: Scene; detail: Detail }
  | { kind: 'sound'; voice: Voice }
  | { kind: 'terrain' }
  | { kind: 'webcam' };

/** What can change while a source runs. */
export interface Settings extends Tide {
  /** Rows of the terrain in a second. */
  flight: number;
  /** Pixels of the webcam that are mixed. */
  smoothing: number;
}

export interface Opened {
  source: Source;
  field: Field;
  sound?: Sound;
}

/** Opens a source. The one before runs until the new one is there. */
export function useField(source: Source, settings: Settings) {
  const [opened, setOpened] = useState<Opened>();
  const [error, setError] = useState<string>();
  const latest = useRef(settings), current = useRef<Field>(undefined);
  useEffect(() => { latest.current = settings; });

  useEffect(() => {
    let wanted = true;
    setError(undefined);
    open(source, () => latest.current).then(
      found => {
        // Another source was chosen while this one was loading.
        if (!wanted) return found.field.close?.();
        current.current?.close?.();
        current.current = found.field;
        setOpened(found);
      },
      (reason: Error) => { if (wanted) setError(explain(reason, source)); },
    );
    return () => { wanted = false; };
  }, [source]);

  useEffect(() => () => {
    current.current?.close?.();
    current.current = undefined;
  }, []);

  return { opened, error };
}

async function open(source: Source, settings: () => Settings): Promise<Opened> {
  // A phone has fewer pixels and a smaller graphics card.
  const part = Math.min(window.innerWidth, window.innerHeight) < 600 ? 0.5 : 1;
  switch (source.kind) {
    case 'water': return { source, field: createWater(source.scene, DETAILS[source.detail] * part, settings) };
    case 'terrain': return { source, field: createTerrain(await loadTerrain(), 900 * part, 800 * part, () => settings().flight) };
    case 'webcam': return { source, field: await openWebcam(640 * part, 480 * part, () => settings().smoothing) };
    case 'sound': {
      const sound = await openVoice(source.voice);
      return { source, sound, field: createSoundField(sound, 640 * part, 600 * part) };
    }
  }
}

function explain(reason: Error, { kind }: Source) {
  const device = kind === 'webcam' ? 'camera' : 'microphone';
  switch (reason.name) {
    case 'NotAllowedError': return `The ${device} was not allowed. The browser asks again after a click on the symbol beside the address.`;
    case 'NotFoundError': return `No ${device} was found.`;
    case 'NotReadableError': return `The ${device} is used by another program.`;
    case 'EncodingError': return 'The browser cannot read this file as sound.';
    default: return reason.message;
  }
}
