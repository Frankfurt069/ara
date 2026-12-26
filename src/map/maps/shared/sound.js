// Tells the audio system about the rooms of a map. Called before the first sound, while the map is loading.
//   rooms  { <zone key>: { indoor, rt, wet, pre, damp } }   the table of src/audio/zones.js; the reverb makes its own echo from these numbers
//   beds   { <zone key>: 'amb.kontor' }                      endless background sound of another zone that fits here
// A zone key is the zone name in small letters: 'Förderbrücke' -> 'foerderbruecke', 'Alter Hof' -> 'alter_hof'.
import { ZONES } from '../../../audio/zones.js';
export function applySound(audio, { rooms = {}, beds = {} } = {}) {
  Object.assign(ZONES, rooms); const { sounds } = audio ?? {}; if (typeof sounds?.get !== 'function') return; // no audio device
  for (const [zone, from] of Object.entries(beds)) if (!sounds.has(`amb.${zone}`) && sounds.has(from)) sounds.set(`amb.${zone}`, sounds.get(from));
}
