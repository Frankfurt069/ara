import * as THREE from 'three';
import { Events } from '../../core/events.js';
import { Input } from '../../core/input.js';
import { loadSettings } from '../../core/settings.js';
import { create } from '../index.js';
// The loading screen without a game, driven by check.mjs: window.__ARA.step(name, value) announces a part, tick() is one frame of the game loop.
const canvas = document.getElementById('game'), renderer = new THREE.WebGLRenderer({ canvas, alpha: true }), settings = loadSettings(), events = new Events();
const ctx = (window.__ARA = { THREE, renderer, canvas, uiRoot: document.getElementById('ui'), settings, events, input: new Input(canvas), scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(50, 1, 0.05, 600), time: 0, dt: 0, state: 'loading', errors: [], params: new URLSearchParams(location.search) });
events.emit('load:progress', { name: 'ui', value: 2 / 11 }); ctx.ui = await create(ctx);
Object.assign(ctx, { step: (name, value = 0) => events.emit('load:progress', { name, value }), tick: () => ctx.ui.update(0.016, 0), mode: { set(s) { ctx.state = s; events.emit('state', { state: s }); } } }); ctx.ready = true;
