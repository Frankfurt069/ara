import * as THREE from 'three';
import { Events } from '../../core/events.js';
import { Input } from '../../core/input.js';
import { loadSettings } from '../../core/settings.js';
import { create } from '../index.js';
// The UI alone with stand-in game data: starts in a second, for work on screens and widgets.
// ?state=menu|playing|paused|over  ?ui=<screen>  ?uigrid=1  ?bg=dark|bright  ?img=/path (picture as background)
const canvas = document.getElementById('game'), renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true }), settings = loadSettings(), params = new URLSearchParams(location.search), events = new Events();
const vec = (x, y, z) => new THREE.Vector3(x, y, z);
const ctx = (window.__ARA = { THREE, renderer, canvas, uiRoot: document.getElementById('ui'), settings, events, input: new Input(canvas), scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(50, 1, 0.05, 600), time: 0, dt: 0, frameMs: 8, state: 'loading', errors: [], params, debug: { pinned: false } });
ctx.scene.background = new THREE.Color(params.get('bg') === 'dark' ? 0x1b2022 : 0xa7a39a); if (params.get('img')) document.body.style.background = `url(${params.get('img')}) center/cover`, (ctx.scene.background = null);
const size = () => { renderer.setPixelRatio(devicePixelRatio); renderer.setSize(innerWidth, innerHeight, false); ctx.camera.aspect = innerWidth / innerHeight; ctx.camera.updateProjectionMatrix(); events.emit('resize', { w: innerWidth, h: innerHeight, scale: 1 }); }; addEventListener('resize', size); size();
ctx.ui = await create(ctx);
Object.assign(ctx, {
  world: { spawns: { player: [], enemy: [] }, zoneAt: () => 'Kristallhof', zones: [], raycast: () => null },
  player: { pos: vec(0, 0, 14), vel: vec(0, 0, 0), yaw: 0.6, pitch: 0, eye: vec(0, 1.66, 14), height: 1.8, health: 72, armor: 34, alive: true, grounded: true, stance: 'stand', sprinting: false, adsAmount: 0, respawn() { this.health = 100; events.emit('player:respawn', {}); } },
  weapons: { current: { id: 'falk7', name: 'Falk 7' }, slots: ['falk7', 'dorn45'], ammo: 23, reserve: 150, state: 'ready', setLoadout() {} },
  ai: { enemies: [{ pos: vec(6, 0, 2), alive: true }, { pos: vec(-9, 0, -4), alive: true }] },
  mode: { round: 3, score: 1840, set(state) { ctx.state = state; events.emit('state', { state }); } },
});
events.emit('load:progress', { name: 'ready', value: 1 }); ctx.mode.set(params.get('state') ?? 'menu'); ctx.ready = true;
let last = performance.now(); renderer.setAnimationLoop((now) => { const dt = Math.min((now - last) / 1000, 0.05); last = now; ctx.dt = dt; if (ctx.state === 'playing') ctx.time += dt; renderer.info.reset(); ctx.ui.update(dt, ctx.time); renderer.render(ctx.scene, ctx.camera); ctx.input.endFrame(); });
