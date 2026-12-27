import type { TickEvents } from '../../core/events/TickEvents';
import type { Coordinate } from '../../types/simulation';

export const OCELLUS_AUDIO_EVENT = 'ocellus_audio';
/** The sounds the server sends itself, by the moment it sends them; `prayerOff` and `prayerOn` are practice tones (policy 5). */
export type OcellusAudioCue =
  | 'sweep'
  | 'voidShot'
  | 'spinStart'
  | 'spinFlash'
  | 'rubble'
  | 'untetherCast'
  | 'untetherGlow'
  | 'prayerOff'
  | 'prayerOn';

export function emitOcellusAudio(tickEvents: TickEvents, cue: OcellusAudioCue, position?: Coordinate): void {
  tickEvents.emit({ type: OCELLUS_AUDIO_EVENT, cue, ...(position ? { position: [...position] } : {}) });
}
