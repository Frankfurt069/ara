// Plays "music.menu" in the menu. The music director (../music.js) does the fading.
export default (audio, ctx) => { ctx.events.on('state', (e) => { if (e?.state === 'menu') audio.music('menu'); }); if (ctx.state === 'menu') audio.music('menu'); };
