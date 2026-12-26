// "music.combat" has stems; their level follows the fight (heat in ../music.js). A phone gets one small loop instead of three stems.
import { isPhone } from '../../mobile/detect.js';
export default (audio, ctx) => {
  const small = audio.sounds.get('music.combat.mobil'); if (isPhone && small) audio.sounds.set('music.combat', small);
  ctx.events.on('state', (e) => { if (e?.state === 'playing') audio.music('calm'); else if (e?.state === 'over') audio.music('off'); });
  ctx.events.on('round:start', () => audio.music('calm'));
};
