// One minute of a match in 34 s: menu, quiet walk, own fire, reload, fire from others, blast near and far, wounded, crowd, end.
const fire = (weapon) => ctx.events.emit('weapon:fire', { weapon }), foe = (x, z, weapon = 'falk7') => ctx.events.emit('enemy:fire', { pos: V(x, 1.4, z), dir: V(-x, 0, -z).normalize(), weapon }), hit = (x, z, s = 'concrete') => ctx.fx.impact(V(x, 1, z), V(0, 0, 1), s);
const step = (from, to, gap, speed) => every(from, to, gap, () => ctx.events.emit('player:step', { surface: 'concrete', speed })), reload = (t) => [['start', 0], ['mag_out', 0.4], ['mag_in', 1.3], ['bolt', 1.9], ['end', 2.3]].forEach(([phase, d]) => at(t + d, () => ctx.events.emit('weapon:reload', { weapon: 'falk7', phase, duration: 2.4 })));
mark(0, 'menu'); at(1, () => audio.play('ui.hover')); at(1.5, () => audio.play('ui.click'));
mark(3, 'walk'); at(3, () => set('playing')); step(3.3, 6, 0.5, 2.2);
mark(6, 'own burst'); every(6, 7.4, 0.086, (i) => { fire('falk7'); if (i % 2) hit(0, -14); }); at(6.6, () => ctx.events.emit('hit', { part: 'torso', damage: 20, killed: false, point: V(0, 1, -14) })); at(7.3, () => { ctx.events.emit('hit', { part: 'head', damage: 90, killed: true, point: V(0, 1, -14) }); ctx.events.emit('kill', { headshot: true, weapon: 'falk7', enemy: { pos: V(0, 0, -14) } }); });
mark(8.6, 'reload'); reload(8.6);
mark(11, 'others fire'); every(11, 12.2, 0.09, () => foe(14, -10)); every(11.8, 13, 0.11, () => foe(-30, -22, 'wespe9')); every(12.4, 13.6, 0.4, () => foe(5, 55, 'dorn45')); step(11, 14, 0.36, 5.5);
mark(14.5, 'blast 6 m'); at(14.5, () => ctx.events.emit('explosion', { pos: V(5, 0.2, -3.5), radius: 6 }));
mark(18.5, 'blast 45 m'); at(18.5, () => ctx.events.emit('explosion', { pos: V(-40, 0.2, 20), radius: 6 }));
mark(21, 'wounded'); at(21, () => { ctx.player.health = 12; ctx.events.emit('player:hurt', { amount: 60, fromPos: V(10, 1, 0) }); }); step(21.4, 24, 0.5, 2.2);
mark(24, 'crowd'); at(24, () => { ctx.player.health = 100; }); for (let k = 0; k < 8; k++) every(24 + k * 0.13, 27.5, 0.1 + k * 0.007, () => { foe(Math.cos(k) * (9 + 5 * k), Math.sin(k) * (9 + 5 * k), ['falk7', 'wespe9', 'amboss6'][k % 3]); hit(Math.sin(k * 3) * 6, Math.cos(k * 5) * 6, ['concrete', 'metal', 'wood', 'salt'][k % 4]); });
every(24.5, 27.5, 0.075, () => { fire('amboss6'); ctx.fx.shell(V(0.3, 1.4, 0), V(2, 2, 0), 'lmg'); }); step(24, 27.5, 0.34, 6); at(26, () => ctx.events.emit('explosion', { pos: V(12, 0.2, 8), radius: 6 }));
mark(29, 'round end'); at(29, () => ctx.events.emit('round:end', { round: 1 })); mark(32, 'over'); at(32, () => set('over'));
