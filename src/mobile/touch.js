// Touch controls. They write into ctx.input: input.press / input.tap for buttons, input.axis for the stick, input.mouse for looking around.
// Every finger is followed by its own pointer id, so running, looking and shooting work at the same time. Fire and aim also turn the view while the finger slides.
import * as THREE from 'three';
import { createLayout } from './layout.js';
const LOOK = 2.5, FAST = 0.9, DEAD = 0.13, LOCK = 1.75; // LOCK: pushed up this many stick radii, the soldier keeps running after the thumb has gone
const I = {
  fire: '<path d="M12 2.5c2 2 2.8 4.500 2.800 7V15H9.200V9.500c0-2.500.8-5 2.800-7z" fill="currentColor"/><path d="M9.200 17.500h5.600V21H9.200z" fill="currentColor"/>',
  ads: '<circle cx="12" cy="12" r="6.500"/><path d="M12 2v6M12 16v6M2 12h6M16 12h6"/>', reload: '<path d="M19 8a8 8 0 1 0 1 6M20 3v5.500h-5.500"/>', jump: '<path d="M5 13l7-7 7 7M5 19l7-7 7 7"/>', crouch: '<path d="M5 6l7 7 7-7M5 18.500h14"/>',
  frag: '<path d="M8 9h8l1.500 4-1.500 6.500H8L6.500 13zM10 9V5.500h5l2.500 3M8 14h8"/>', smoke: '<path d="M8 10h8v11H8zM10 10V7h5M8 14h8M7 4.500c1-2 3-1.500 3.500 0M13 4c1.500-2 4-1 3.500 1"/>', swap: '<path d="M4 8h14l-3.500-3.500M20 16H6l3.500 3.500"/>', pause: '<path d="M8 5v14M16 5v14"/>',
  melee: '<path d="M4 20l5-5M7 13l4 4M10 14L20 4v4l-8 8z"/>', plate: '<path d="M12 3l7 2.500V12c0 4.500-3 7.500-7 9-4-1.500-7-4.500-7-9V5.500z"/>',
};
const node = (cls, name, icon = name) => { const b = document.createElement('div'); b.className = cls; b.dataset.touch = name; b.setAttribute('role', 'button'); b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${I[icon] ?? ''}</svg>`; return b; };
const NAMES = { fire: 'Schießen', fire2: 'Schießen', ads: 'Zielen', reload: 'Nachladen', jump: 'Springen', crouch: 'Ducken', frag: 'Splittergranate, halten und loslassen', smoke: 'Rauchgranate, halten und loslassen', swap: 'Waffe wechseln', pause: 'Pause', melee: 'Nahkampf', plate: 'Weste flicken, halten' };
const ACTION = { fire: 'fire', fire2: 'fire', ads: 'ads', reload: 'reload', jump: 'jump', crouch: 'crouch', frag: 'grenade', smoke: 'tactical', melee: 'melee', plate: 'plate' };
const TURNS = new Set(['fire', 'ads', 'frag', 'smoke']); // the finger on these also turns the view

export function createTouch(ctx) {
  const { input, events, settings } = ctx, pad = document.createElement('div'); pad.className = 'touch'; pad.hidden = true; input.setTouch();
  const buttons = {}, fingers = new Map(), hurt = document.createElement('div'); hurt.className = 'touch__hurt'; pad.append(hurt);
  const stick = document.createElement('div'); stick.className = 'stick'; stick.innerHTML = '<div class="stick__run"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 13l6-6 6 6M6 18l6-6 6 6"/></svg></div><div class="stick__lock"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 11h14v10H5z" fill="currentColor"/><path d="M8 11V7.500a4 4 0 0 1 8 0V11"/></svg></div><div class="stick__ring"></div><div class="stick__knob"></div>'; const knob = stick.lastChild; pad.append(stick);
  for (const n of Object.keys(NAMES)) { const b = (buttons[n] = node(`tb tb--${n}`, n, n === 'fire2' ? 'fire' : n)); b.setAttribute('aria-label', NAMES[n]); pad.append(b); }
  const count = {}; for (const n of ['frag', 'smoke']) { const c = (count[n] = document.createElement('i')); buttons[n].append(c); }
  const layers = ctx.ui?.layers; if (layers?.screens) layers.screens.before(pad); else ctx.uiRoot.append(pad);

  const layout = createLayout(ctx, pad, buttons); let RADIUS = 52, locked = false; const measure = () => { RADIUS = 52 * (parseFloat(pad.style.getPropertyValue('--k')) || 1); }; measure(); addEventListener('resize', measure); events.on('settings:changed', measure);
  const lay = (x, y) => { knob.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; };
  function walk(f, x, y) {
    let dx = x - f.x0, dy = y - f.y0; const d = Math.hypot(dx, dy); // the base follows a thumb that slides too far
    if (d > RADIUS * 2.1) { const k = (d - RADIUS * 2.1) / d; f.x0 += dx * k; f.y0 += dy * k; dx = x - f.x0; dy = y - f.y0; place(f); }
    const r = Math.min(1, Math.hypot(dx, dy) / RADIUS), a = Math.atan2(dx, -dy), s = r < DEAD ? 0 : Math.min(1, (r - DEAD) / (0.8 - DEAD)); let sx = Math.sin(a) * s, sy = Math.cos(a) * s; const run = d > RADIUS * 1.12 && Math.abs(a) < 0.9; if (run) { sy = 1; sx *= 0.75; }
    axis(sx, sy, run); const k = Math.min(1, RADIUS / (Math.hypot(dx, dy) || 1)); lay(dx * k, dy * k); if (f.run !== run) { f.run = run; stick.classList.toggle('is-run', run); }
    const hold = run && d > RADIUS * LOCK && Math.abs(a) < 0.6 && settings.phone.sprintLock !== false; if (f.hold !== hold) { f.hold = hold; stick.classList.toggle('is-lock', hold); if (hold) buzz(12); }
  }
  const axis = (x, y, run) => { const a = input.axis; a.forward = Math.max(0, y); a.back = Math.max(0, -y); a.right = Math.max(0, x); a.left = Math.max(0, -x); if (run && !a.sprint) input.tap('sprint'); a.sprint = run ? 1 : 0; };
  const place = (f) => { stick.style.left = `${f.x0}px`; stick.style.top = `${f.y0}px`; };
  const buzz = (ms) => { if (settings.phone?.haptics !== false) try { navigator.vibrate?.(ms); } catch { /* not allowed */ } };

  function down(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return; e.preventDefault(); const name = e.target.closest?.('[data-touch]')?.dataset.touch, f = { name, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, kind: 'look', at: e.timeStamp };
    try { pad.setPointerCapture(e.pointerId); } catch { /* the finger is already gone */ }
    if (name) {
      f.kind = 'button'; buttons[name].classList.add('is-on');
      if (name === 'pause') { fingers.delete(e.pointerId); buttons.pause.classList.remove('is-on'); ctx.ui?.flow?.pause(); return; }
      if (name === 'swap') { const w = ctx.weapons; input.tap(w && w.slots?.[0] === w.current ? 'weapon2' : 'weapon1'); }
      else if (name === 'ads' || name === 'reload' || name === 'crouch' || name === 'melee') input.tap(ACTION[name]); else input.press(ACTION[name], true, e.pointerId);
      buzz(8);
    } else if (e.clientX < innerWidth * 0.42 && ![...fingers.values()].some((x) => x.kind === 'walk')) { f.kind = 'walk'; locked = false; stick.classList.remove('is-lock'); const m = RADIUS + 14; f.x0 = Math.max(m, e.clientX); f.y0 = Math.min(innerHeight - m * 0.8, Math.max(m, e.clientY)); place(f); stick.classList.add('is-on'); walk(f, e.clientX, e.clientY); }
    fingers.set(e.pointerId, f);
  }
  function move(e) {
    const f = fingers.get(e.pointerId); if (!f) return; e.preventDefault(); if (f.kind === 'walk') { walk(f, e.clientX, e.clientY); return; }
    if (f.kind === 'button' && !TURNS.has(f.name)) return; const dx = e.clientX - f.x, dy = e.clientY - f.y, dt = Math.max(4, e.timeStamp - f.at); f.x = e.clientX; f.y = e.clientY; f.at = e.timeStamp;
    const speed = Math.hypot(dx, dy) / dt, k = LOOK * (settings.phone?.look ?? 1) * (settings.phone.swift === false ? 1 : 1 + FAST * Math.min(1, Math.max(0, speed - 0.35) / 1.6)) * drag; input.mouse.dx += dx * k; input.mouse.dy += dy * k * 0.85 * (settings.phone.lookY ?? 1); // slow = exact, a quick swipe turns further
  }
  function up(e) {
    const f = fingers.get(e.pointerId); if (!f) return; fingers.delete(e.pointerId);
    if (f.kind === 'walk') { if (f.hold && e.type === 'pointerup') { locked = true; axis(0, 1, true); lay(0, -RADIUS); stick.classList.remove('is-on'); stick.style.left = stick.style.top = ''; } else rest(); } else if (f.kind === 'button') { buttons[f.name].classList.remove('is-on'); if (ACTION[f.name]) input.press(ACTION[f.name], false, e.pointerId); }
  }
  const rest = () => { locked = false; axis(0, 0, false); lay(0, 0); stick.classList.remove('is-on', 'is-run', 'is-lock'); stick.style.left = stick.style.top = ''; };
  function clear() { for (const f of fingers.values()) if (f.kind === 'button') buttons[f.name].classList.remove('is-on'); fingers.clear(); input.release(); rest(); }
  pad.addEventListener('pointerdown', down); pad.addEventListener('pointermove', move); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(n, up);
  for (const n of ['touchstart', 'touchmove']) pad.addEventListener(n, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false }); pad.addEventListener('contextmenu', (e) => e.preventDefault()); addEventListener('blur', clear);

  // Help for thumbs: near a soldier the view turns slower and follows him a little. It never shoots and never works through walls.
  let drag = 1, wait = 0, target = null; const D = new THREE.Vector3(), F = new THREE.Vector3(), now = { yaw: 0, had: false };
  function assist(dt, p) {
    if (settings.phone?.assist === false || !(ctx.ai?.enemies?.length)) { drag = 1; target = null; return; } ctx.camera.getWorldDirection(F);
    if ((wait -= dt) <= 0) { wait = 0.12; target = null; let best = 0.09; for (const e of ctx.ai.enemies) { if (e.alive === false || e.dead) continue; const c = body(e); if (!c) continue; D.set(c.x, c.y + 1.15, c.z).sub(ctx.camera.position); const d = D.length(); if (d > 60 || d < 1) continue; D.divideScalar(d); const off = Math.acos(Math.min(1, D.dot(F))) - 0.35 / d; if (off < best) { const hit = ctx.world?.raycast?.(ctx.camera.position, D, d - 0.6); if (!hit) { best = off; target = e; } } } now.had = false; }
    const c = target && body(target); if (!c) { drag = 1; now.had = false; return; } D.set(c.x, c.y + 1.15, c.z).sub(ctx.camera.position); const flat = Math.hypot(D.x, D.z), off = Math.acos(Math.min(1, D.normalize().dot(F))); drag = off < 0.03 + 0.3 / flat ? 0.5 : 0.75;
    const yaw = Math.atan2(-c.x + ctx.camera.position.x, -c.z + ctx.camera.position.z); if (now.had && (fingers.size || p.adsAmount > 0.5)) { const turn = Math.atan2(Math.sin(yaw - now.yaw), Math.cos(yaw - now.yaw)); if (Math.abs(turn) < 0.05) p.yaw += turn * 0.38; } now.yaw = yaw; now.had = true;
  }
  const body = (e) => e.pos ?? e.position ?? e.character?.root?.position ?? e.root?.position ?? null;

  let shown = false, last = {}; const put = (key, v, fn) => { if (last[key] !== v) { last[key] = v; fn(v); } };
  const touch = { layout, get locked() { return locked; }, pad, buttons, stick, fingers, get target() { return target; }, clear, update(dt) {
    if (layout.editing) return; const on = ctx.state === 'playing' && !ctx.ui?.router?.current && innerWidth > innerHeight; if (on !== shown) { shown = on; pad.hidden = !on; if (!on) clear(); if (on) input.lock(); } if (!on) return;
    const p = ctx.player, w = ctx.weapons; if (!p) return; assist(dt, p); const g = w?.grenades;
    for (const n of ['frag', 'smoke']) put(n, g?.[n] ?? 0, (v) => { count[n].textContent = v; buttons[n].classList.toggle('is-empty', !v); });
    put('ads', p.adsAmount > 0.5, (v) => buttons.ads.classList.toggle('is-lit', v)); put('crouch', p.stance === 'crouch' || p.stance === 'slide', (v) => buttons.crouch.classList.toggle('is-lit', v));
    const mag = w?.current?.stats?.mag ?? 0; put('low', !!mag && w.ammo <= mag * 0.25 && w.reserve > 0, (v) => buttons.reload.classList.toggle('is-call', v));
    put('plate', (p.vitals?.carried ?? 0) > 0 && p.armor < (p.vitals?.maxArmor ?? p.maxArmor ?? 100), (v) => { buttons.plate.hidden = !v; });
    put('hurt', Math.round((1 - Math.max(0, p.health ?? 100) / 100) * 10), (v) => { hurt.style.opacity = v / 10; });
  } };
  events.on('player:hurt', () => buzz(25)); events.on('player:death', clear); let shot = 0; events.on('weapon:fire', () => { const t = performance.now(); if (t - shot > 70) { shot = t; buzz(6); } }); events.on('player:respawn', clear); return touch;
}
