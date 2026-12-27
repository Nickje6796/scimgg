import { OCELLUS_AUDIO_EVENT, type OcellusAudioCue } from '../encounters/ocellus/audioCues';
import { coordinateFrom, play, type SoundRule, silent, type TimedSound } from './EventAudioPlayer';

/**
 * Ocellus's sounds that no clip carries, with the delays the server sends them with
 * (docs/encounters/ocellus-facts-spec.md#sounds); his clips' own are frame sounds `FrameSoundTracker`
 * plays. The practice tones are two short cache effects the fight does not use, far apart in pitch, so
 * neither is taken for one of his (docs/encounters/ocellus-policy.md#5-void-spin-cues).
 */
const CUE_SOUNDS: Record<OcellusAudioCue, TimedSound[]> = {
  sweep: [{ id: 12536, delayCycles: 15 }],
  voidShot: [{ id: 12633, delayCycles: 25 }],
  spinStart: [
    { id: 12561, delayCycles: 32 },
    { id: 12562, delayCycles: 88 },
    { id: 12563, delayCycles: 100 },
  ],
  spinFlash: [
    { id: 12565, delayCycles: 3 },
    { id: 12564, delayCycles: 6 },
    { id: 12560, delayCycles: 58 },
  ],
  rubble: [{ id: 12619, range: 1 }],
  untetherCast: [{ id: 12530 }, { id: 12633, delayCycles: 25 }, { id: 12529, delayCycles: 90 }],
  untetherGlow: [{ id: 12628 }, { id: 12626 }, { id: 12627, delayCycles: 90 }, { id: 12629, delayCycles: 110 }],
  prayerOff: [{ id: 900 }],
  prayerOn: [{ id: 510 }],
};

function isCue(value: unknown): value is OcellusAudioCue {
  return typeof value === 'string' && Object.hasOwn(CUE_SOUNDS, value);
}

export const ocellusAudioRules: Record<string, SoundRule> = {
  [OCELLUS_AUDIO_EVENT]: {
    resolve: (event) => {
      if (event.type !== OCELLUS_AUDIO_EVENT || !isCue(event.cue)) return silent;
      const position = coordinateFrom(event.position);
      return play(CUE_SOUNDS[event.cue], position ? { position } : undefined);
    },
    preloadIds: Object.values(CUE_SOUNDS)
      .flat()
      .map(({ id }) => id),
  },
};
