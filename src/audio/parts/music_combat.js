// "music.combat" has stems; their level follows the fight (heat in ../music.js).
export default (audio, ctx) => {
  ctx.events.on('state', (e) => { if (e?.state === 'playing') audio.music('calm'); else if (e?.state === 'over') audio.music('off'); });
  ctx.events.on('round:start', () => audio.music('calm'));
};
