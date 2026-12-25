import './style.css';
import { h, flagSlot } from '../shell/dom.js';
import { Reticle } from './reticle.js';
import { HitMarker } from './marker.js';
import { DamageDirection } from './damage.js';
import { DEFAULTS, OPTIONS, COLORS, SHAPES, optionsOf } from './options.js';
// Crosshair, hit marks, damage direction, and the fuse of a held grenade.
// The marks stand on the edge of the real cone of fire: ctx.weapons.spread() seen through the current field of view.
const LOOK = 1 / 12, FAR = 60, LIMIT = 0.17; // enemy check in seconds, its range in metres, widest gap as a share of the screen height
const FUSE = { frag: 3.6, smoke: 1.8 };

export function create(ui) {
  const { ctx } = ui, { settings, events } = ctx, m = { w: 0, h: 0, dpr: 1, rem: 16 }, view = { x: 0, z: 0, yaw: 0 }; let o = optionsOf(settings), dirty = true, calm = false, strong = false, weapon = '', shown = 0, kick = 0, alpha = 0, look = 0, foe = false, dir = null;
  let reticle, marker, hurt, fuse, setFuse, setLate, fuseOn = false;

  const measure = () => { m.w = innerWidth; m.h = innerHeight; m.dpr = devicePixelRatio || 1; m.rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16; };
  function refresh() {
    dirty = false; o = optionsOf(settings); calm = !!settings.ui.reducedMotion; strong = !!settings.ui.contrast; measure();
    reticle.layout(m, weapon, o, strong); marker.layout(m, strong); hurt.layout(m); marker.calm = hurt.calm = calm; if (!o.hitMarker) marker.clear(); if (!o.damageDirection) hurt.clear();
  }
  function where() { const p = ctx.player, c = ctx.camera; view.x = p?.pos?.x ?? c.position.x; view.z = p?.pos?.z ?? c.position.z; view.yaw = p?.yaw ?? c.rotation.y; return view; }
  const clear = () => { marker.clear(); hurt.clear(); kick = 0; foe = false; };

  /** How visible the marks should be: they step back whenever a shot would not leave along them. */
  function wanted(p, w) {
    if (settings.crosshair === false || w?.hidden || p?.alive === false) return 0;
    const ads = p?.adsAmount ?? 0, base = o.opacity * (reticle.shape.alpha ?? 1); if (ads > 0.02) return base * Math.max(0, 1 - ads * 2.2);
    if (p?.mantling || p?.sprinting) return 0;
    switch (w?.state) { case 'sprint': case 'inspect': return 0; case 'lower': case 'raise': case 'melee': return base * 0.25; case 'reload': return base * 0.4; default: return base; }
  }
  function aimsAtEnemy() {
    const c = ctx.camera, ai = ctx.ai; if (!ai?.hitTest || !ai.enemies?.length) return false;
    dir ??= c.position.clone(); c.getWorldDirection(dir); const hit = ai.hitTest(c.position, dir, FAR); if (!hit) return false;
    const wall = ctx.world?.raycast?.(c.position, dir, hit.distance); return !wall || wall.distance >= hit.distance - 0.05;
  }

  ui.widget('crosshair', { slot: 'full', order: 1, mount(el) { reticle = new Reticle(el); },
    update(dt) {
      const p = ctx.player, w = ctx.weapons, id = w?.current?.id ?? ''; if (id !== weapon) { weapon = id; dirty = true; } if (dirty) refresh();
      if (ctx.state !== 'playing') { reticle.pose(shown, 0); return; }
      const goal = wanted(p, w), rate = goal < alpha ? 26 : 16; alpha = calm ? goal : alpha + (goal - alpha) * (1 - Math.exp(-rate * dt)); if (Math.abs(goal - alpha) < 0.02) alpha = goal;
      let gap = 0.75 * m.rem * o.size;
      if (o.dynamic) { const cone = w?.spread?.(); if (cone >= 0) gap = (Math.tan(cone) / Math.tan((ctx.camera.fov * Math.PI) / 360)) * m.h * 0.5; if (p?.sprinting) gap += 0.8 * m.rem; gap = Math.min(gap, m.h * LIMIT); }
      shown += (gap - shown) * (1 - Math.exp(-(gap > shown ? 48 : 17) * dt)); if (Math.abs(gap - shown) < 0.2) shown = gap; kick *= Math.exp(-18 * dt);
      if ((look -= dt) <= 0) { look = LOOK; foe = o.enemyTint && alpha > 0.1 && aimsAtEnemy(); }
      reticle.pose(shown + (o.dynamic && !calm ? kick * m.rem : 0), alpha, foe);
      const a = w?.machine, held = a?.action === 'cook', limit = held ? w.data?.GRENADES?.[a.kind]?.fuse ?? FUSE[a.kind] ?? 3 : 1; if (held !== fuseOn) { fuseOn = held; fuse.style.visibility = held ? 'visible' : 'hidden'; }
      if (held) { const left = Math.max(0, 1 - a.t / limit); setFuse(left); setLate(left < 0.35); }
    } });
  ui.widget('fuse', { slot: 'full', order: 2, mount(el) { const fill = h('i'); fuse = h('div', { class: 'fuse' }, fill); el.append(fuse); let last = -1; setFuse = (v) => { v = Math.round(v * 200) / 200; if (v !== last) { last = v; fill.style.transform = `scaleX(${v})`; } }; setLate = flagSlot(fuse, 'is-late'); } });
  ui.widget('damage', { slot: 'full', order: 0, mount(el) { hurt = new DamageDirection(el); }, update(dt) { if (ctx.state === 'playing') hurt.update(dt, where()); } });
  ui.widget('hitmarker', { slot: 'full', order: 3, mount(el) { marker = new HitMarker(el); }, update(dt) { if (ctx.state === 'playing') marker.update(dt); } });
  refresh();

  ui.on('resize', () => { dirty = true; }); ui.on('settings:changed', () => { dirty = true; }); ui.on('weapon:fire', () => { kick = Math.min(1.4, kick + (reticle.shape?.kick ?? 0.2)); });
  ui.on('hit', (e) => { if (o.hitMarker) marker.hit(e?.part, !!e?.killed); });
  ui.on('player:hurt', (e) => { if (o.damageDirection && ctx.player?.alive !== false) hurt.hurt(e?.amount ?? 0, e?.fromPos, e?.info?.enemy, where()); });
  ui.on('player:death', clear); ui.on('player:respawn', clear); ui.on('state', ({ state }) => { if (state !== 'paused' && state !== 'playing') { clear(); alpha = 0; } });

  return { DEFAULTS, OPTIONS, COLORS, SHAPES, get options() { return o; },
    /** change({ color: 'gelb' }) stores the option and applies it at once. */
    change(part) { ui.prefs.commit((x) => Object.assign(optionsOf(x), part)); },
    /** Live picture for the settings screen in a positioned element. Returns { draw(weaponId, gapRem), remove() }; call draw after a change. */
    preview(host) { const el = h('div', { class: 'hud__widget', style: { position: 'absolute', inset: '0' } }), r = new Reticle(el); host.append(el); return { draw(id = weapon || 'falk7', gapRem = 2.25) { const b = host.getBoundingClientRect(); measure(); r.layout({ w: b.width, h: b.height, dpr: m.dpr, rem: m.rem }, id, optionsOf(settings), strong); r.pose(gapRem * m.rem, o.opacity); }, remove() { el.remove(); } }; } };
}
