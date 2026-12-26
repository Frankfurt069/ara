import { drawChart, areaOf } from './chart.js';
// The surroundings, always turned so that up is where you look. Enemies show where they fired, not where they are.
// One small canvas: two pictures of the plan plus a few marks per frame, nothing is allocated while playing.
const SIZE = 13.5, AHEAD = 0.64; // rem; height of the player inside the frame
const SHOTS = 14, RINGS = 6, LOST = 6, HOLD = 1.1, FADE = 1.2, MAP = { range: 46, storey: 2.2 }; // look.minimap of a map may change metres across and the height that counts as another storey
const pool = (n) => Array.from({ length: n }, () => ({ t: Infinity, x: 0, y: 0, z: 0, r: 0, enemy: null, fuse: 0 }));
const oldest = (list) => { let best = list[0]; for (const m of list) if (m.t > best.t) best = m; return best; };

export const minimapWidget = () => ({
  slot: 'top-left', order: 5,
  mount(el, ui) {
    this.ui = ui; el.classList.add('map'); this.canvas = ui.dom.h('canvas', { class: 'map__view', role: 'img', 'aria-label': 'Karte der Umgebung' }); el.append(this.canvas); this.g = this.canvas.getContext('2d');
    this.shots = pool(SHOTS); this.rings = pool(RINGS); this.lost = pool(LOST); this.bombs = pool(4); this.up = 0; this.stale = true; this.chart = null; this.last = { x: NaN, z: 0, yaw: 0, fov: 0 }; this.busy = false;
    const put = (list, pos, enemy = null) => { const m = oldest(list); m.t = 0; m.enemy = enemy; m.x = pos.x; m.y = pos.y; m.z = pos.z; return m; }, redo = () => { this.stale = true; };
    ui.on('enemy:fire', (e) => { const at = e?.enemy?.pos ?? e?.pos; if (!at || e.enemy?.team === 'own') return; for (const m of this.shots) if (e.enemy && m.enemy === e.enemy && m.t < Infinity) { if (m.t > 0.35) m.r = 0; m.t = 0; m.x = at.x; m.y = at.y; m.z = at.z; return; } put(this.shots, at, e.enemy).r = 0; });
    for (const name of ['kill', 'bot:kill']) ui.on(name, (e) => { const at = e?.enemy?.pos ?? e?.point; for (const m of this.shots) if (m.enemy && m.enemy === e?.enemy) { m.t = Infinity; m.enemy = null; } if (at) put(this.lost, at); });
    ui.on('explosion', (e) => { if (e?.pos) put(this.rings, e.pos).r = e.radius || 6; }); ui.on('enemy:grenade', (e) => { if (e?.pos) { const m = put(this.bombs, e.pos); m.live = e.pos; m.fuse = e.fuse ?? 3; } });
    for (const name of ['mode:start', 'player:respawn']) ui.on(name, () => { for (const list of [this.shots, this.rings, this.lost, this.bombs]) for (const m of list) { m.t = Infinity; m.enemy = null; } redo(); });
    for (const name of ['resize', 'settings:changed']) ui.on(name, redo);
  },
  /** Sizes and colours. Runs only after a change of window or settings. */
  layout() {
    const css = getComputedStyle(this.ui.root), rem = parseFloat(getComputedStyle(document.documentElement).fontSize), px = Math.round(SIZE * rem * devicePixelRatio), color = (n) => css.getPropertyValue(n).trim(), { layout: L, look } = this.ui.ctx.world ?? {}; this.stale = false;
    if (this.canvas.width !== px) this.canvas.width = this.canvas.height = px; this.px = px; this.u = px / SIZE; this.range = look?.minimap?.range ?? MAP.range; this.storey = look?.minimap?.storey ?? MAP.storey; this.k = px / this.range; this.cx = px / 2; this.cy = px * AHEAD; this.foe = color('--foe'); this.good = color('--good'); this.salt = color('--salt'); this.ink = color('--ink');
    this.back = this.ui.prefs.ui.contrast ? '#000' : 'rgb(9 22 24 / .9)'; this.calm = this.ui.prefs.ui.reducedMotion; this.font = `800 ${Math.round(0.8 * this.u)}px Archivo, sans-serif`;
    const beam = (this.beam = this.g.createRadialGradient(0, 0, 0, 0, 0, 24 * this.k)); beam.addColorStop(0, 'rgb(234 240 238 / .34)'); beam.addColorStop(1, 'rgb(234 240 238 / 0)');
    const scale = Math.min(24, Math.ceil(this.k * 1.4)); if (L?.bounds && this.chart?.scale !== scale) { try { this.chart = drawChart(L, scale, areaOf(L, look)); } catch (e) { this.chart = null; console.warn('[minimap] no plan', e); } }
  },
  /** World position to this.sx, this.sy. Points outside stay on the edge; returns true for these. */
  at(x, z, rim) {
    const dx = (x - this.x) * this.k, dz = (z - this.z) * this.k; let sx = this.cos * dx - this.sin * dz, sy = this.sin * dx + this.cos * dz, f = 1; const m = rim * this.u;
    if (sx > this.px - m - this.cx) f = (this.px - m - this.cx) / sx; else if (sx < m - this.cx) f = (m - this.cx) / sx; if (sy * f > this.px - m - this.cy) f = (this.px - m - this.cy) / sy; else if (sy * f < m - this.cy) f = (m - this.cy) / sy;
    this.sx = this.cx + sx * f; this.sy = this.cy + sy * f; return f < 1;
  },
  grain(r) { const g = this.g, x = this.sx, y = this.sy; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath(); },
  /** Enemy: grain with a dark edge; a small arrow above or below it when it stands on another storey. */
  enemy(x, y, z, alpha, ping) {
    const g = this.g, u = this.u, far = this.at(x, z, 0.6), dy = y - this.y, r = (far ? 0.3 : 0.5) * u; g.globalAlpha = alpha;
    if (ping < 1 && !far && !this.calm) { g.globalAlpha = alpha * (1 - ping) * 0.8; g.strokeStyle = this.foe; g.lineWidth = 0.11 * u; this.grain((0.5 + ping * 1.3) * u); g.stroke(); g.globalAlpha = alpha; }
    this.grain(r); g.lineWidth = 0.22 * u; g.strokeStyle = this.ink; g.stroke(); g.fillStyle = this.foe; g.fill(); if (far || Math.abs(dy) < this.storey) return;
    const s = dy > 0 ? -1 : 1, y0 = this.sy + s * 0.78 * u; g.beginPath(); g.moveTo(this.sx - 0.36 * u, y0); g.lineTo(this.sx, y0 + s * 0.34 * u); g.lineTo(this.sx + 0.36 * u, y0); g.strokeStyle = this.ink; g.lineWidth = 0.34 * u; g.stroke(); g.strokeStyle = this.foe; g.lineWidth = 0.17 * u; g.stroke();
  },
  /** Comrade: an arrow that shows where he looks. */
  mate(m) {
    const g = this.g, u = this.u, far = this.at(m.pos.x, m.pos.z, 0.6), s = (far ? 0.5 : 0.72) * u, a = this.yaw - m.yaw, c = Math.cos(a), n = Math.sin(a), x = this.sx, y = this.sy; g.globalAlpha = Math.abs(m.pos.y - this.y) < this.storey ? 1 : 0.55;
    g.beginPath(); g.moveTo(x + n * s, y - c * s); g.lineTo(x + c * s * 0.72 - n * s * 0.75, y + n * s * 0.72 + c * s * 0.75); g.lineTo(x - c * s * 0.72 - n * s * 0.75, y - n * s * 0.72 + c * s * 0.75); g.closePath(); g.lineWidth = 0.24 * u; g.strokeStyle = this.ink; g.stroke(); g.fillStyle = this.good; g.fill();
  },
  update(dt) {
    const { ctx } = this.ui, p = ctx.player, g = this.g; if (!p?.pos) return; if (this.stale) this.layout(); else if (!this.chart && ctx.world?.layout) this.layout();
    const fov = ctx.camera?.fov ?? 60, yaw = p.yaw ?? 0, l = this.last, foes = ctx.ai?.enemies, hud = ctx.mode?.hud, few = !!foes && hud?.phase === 'wave' && hud.enemiesLeft > 0 && hud.enemiesLeft <= 2;
    const mates = ctx.ai?.sides ? ctx.ai.friends?.enemies : null; let live = few || mates?.length > 0; for (const list of [this.shots, this.rings, this.lost, this.bombs]) for (let i = 0; i < list.length; i++) if (list[i].t < 9) { list[i].t += dt; live = true; }
    const target = p.pos.y > this.storey ? 1 : 0, wasUp = this.up; this.up = this.calm ? target : Math.min(1, Math.max(0, this.up + Math.sign(target - this.up) * Math.min(Math.abs(target - this.up), dt * 5)));
    if (!live && !this.busy && l.x === p.pos.x && l.z === p.pos.z && l.yaw === yaw && l.fov === fov && l.px === this.px && wasUp === this.up && l.chart === this.chart) return; // nothing moved
    this.busy = live; l.x = p.pos.x; l.z = p.pos.z; l.yaw = yaw; l.fov = fov; l.px = this.px; l.chart = this.chart;
    this.x = p.pos.x; this.y = p.pos.y; this.z = p.pos.z; this.cos = Math.cos(yaw); this.sin = Math.sin(yaw); this.yaw = yaw; const { px, u, k, cx, cy } = this;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, px, px); g.fillStyle = this.back; g.fillRect(0, 0, px, px);
    const c = this.chart; if (c) {
      const s = k / c.scale, AREA = c.area; g.setTransform(this.cos * s, this.sin * s, -this.sin * s, this.cos * s, cx + (this.cos * (AREA.x - this.x) - this.sin * (AREA.z - this.z)) * k, cy + (this.sin * (AREA.x - this.x) + this.cos * (AREA.z - this.z)) * k);
      g.globalAlpha = 1 - 0.58 * this.up; g.drawImage(c.ground, 0, 0); if (this.up > 0) { g.globalAlpha = this.up; g.drawImage(c.upper, 0, 0); }
    }
    // What you see, as wide as the camera really looks.
    const half = Math.atan(Math.tan((fov * Math.PI) / 360) * (ctx.camera?.aspect ?? 1.78)); g.setTransform(1, 0, 0, 1, cx, cy); g.globalAlpha = 1; g.fillStyle = this.beam; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 24 * k, -Math.PI / 2 - half, -Math.PI / 2 + half); g.fill(); g.setTransform(1, 0, 0, 1, 0, 0);

    for (let i = 0; i < RINGS; i++) { const m = this.rings[i], a = m.t / 0.7; if (a >= 1) continue; this.at(m.x, m.z, -99); g.globalAlpha = (1 - a) * 0.8; g.strokeStyle = this.salt; g.lineWidth = 0.18 * u; g.beginPath(); g.arc(this.sx, this.sy, m.r * k * (this.calm ? 1 : 0.35 + 0.65 * Math.sqrt(a)), 0, 7); g.stroke(); }
    for (let i = 0; i < LOST; i++) { const m = this.lost[i], a = m.t - 2.5; if (a >= 1 || this.at(m.x, m.z, 0.5)) continue; const r = 0.34 * u, x = this.sx, y = this.sy; g.globalAlpha = a > 0 ? 1 - a : 1; g.beginPath(); g.moveTo(x - r, y - r); g.lineTo(x + r, y + r); g.moveTo(x + r, y - r); g.lineTo(x - r, y + r); g.strokeStyle = this.ink; g.lineWidth = 0.36 * u; g.stroke(); g.strokeStyle = this.salt; g.lineWidth = 0.17 * u; g.stroke(); }
    for (let i = 0; i < this.bombs.length; i++) { const m = this.bombs[i]; if (m.t >= m.fuse) continue; this.at(m.live.x, m.live.z, -99); g.globalAlpha = 0.26; g.fillStyle = this.foe; g.beginPath(); g.arc(this.sx, this.sy, 6.5 * k, 0, 7); g.fill(); g.globalAlpha = this.calm || Math.sin(m.t * m.t * 9) > -0.3 ? 1 : 0.35; g.strokeStyle = this.foe; g.lineWidth = 0.14 * u; g.stroke(); }
    if (few) for (let i = 0; i < foes.length; i++) { const f = foes[i]; if (f.alive !== false && f.pos) this.enemy(f.pos.x, f.pos.y, f.pos.z, 1, 1); }
    else for (let i = 0; i < SHOTS; i++) { const m = this.shots[i]; if (m.t >= HOLD + FADE) continue; m.r += dt; this.enemy(m.x, m.y, m.z, Math.min(1, (HOLD + FADE - m.t) / FADE), m.r / 0.45); }

    if (mates) for (let i = 0; i < mates.length; i++) if (mates[i].alive) this.mate(mates[i]);

    // North on the edge, then the player: a grain cut open towards the back.
    this.at(this.x, this.z - 500, 0.85); g.globalAlpha = 1; g.fillStyle = this.salt; g.fillRect(this.sx - 0.6 * u, this.sy - 0.6 * u, 1.2 * u, 1.2 * u); g.font = this.font; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = this.ink; g.fillText('N', this.sx, this.sy + 0.29 * u);
    g.beginPath(); g.moveTo(cx, cy - 0.95 * u); g.lineTo(cx + 0.66 * u, cy + 0.66 * u); g.lineTo(cx, cy + 0.3 * u); g.lineTo(cx - 0.66 * u, cy + 0.66 * u); g.closePath(); g.strokeStyle = this.ink; g.lineWidth = 0.28 * u; g.stroke(); g.fillStyle = this.good; g.fill();
  },
});
