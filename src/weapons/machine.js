// Weapon state machine: ammo, timing, actions. No rendering, no three.js, frame-rate independent; runs in node for tests.
// It owns the truth. Hook files only draw what it says, so a missing hook never changes gameplay.
//  action: 'raise' 'idle' 'lower' 'reload' 'cycle' 'melee' 'inspect' 'cook' 'throw';  t / duration = seconds in it;  progress = 0..1
//  kind:   reload 'tactical' | 'empty' | 'shell';  stage (shell only): 'start' | 'shell' | 'end';  grenade 'frag' | 'smoke'
import { resolveStats, useSight, PHASES, GRENADES, MELEE, INSPECT_TIME, DEFAULT_LOADOUT } from './data.js';
const NONE = [];
export class Machine {
  /** out: { shot(index), empty(), phase(name, kind, duration), switched(), melee(), thrown(kind, cooked), phases(id, kind)->marks|undefined, sight?(sight) } */
  constructor(out) { this.out = out; this.slots = []; this.index = 0; this.grenades = {}; this.setLoadout(DEFAULT_LOADOUT); }
  setLoadout(list) {
    const made = list.map((e) => (typeof e === 'string' ? { id: e } : e)).filter((e) => { try { return !!resolveStats(e.id); } catch { return false; } }).map((e) => ({ id: e.id, stats: resolveStats(e.id, e.attachments), ammo: 0, reserve: 0 }));
    if (made.length) { this.slots = made; for (const s of made) { s.name = s.stats.name; } } this.index = 0; this.refill();
  }
  /** Other attachments on a carried weapon, without touching the match: spare rounds go back to the reserve, a running reload stops. */
  refit(id, attachments) {
    const s = this.slots.find((x) => x.id === id); if (!s) return false; const next = resolveStats(id, attachments); if (next.equipped.join() === s.stats.equipped.join()) return false;
    if (s === this.current && this.action === 'reload') { this.cancelReload(); this.idle(); }
    s.reserve = Math.round(s.reserve * (next.reserve / s.stats.reserve)); const cap = next.mag + (s.ammo > 0 ? next.chamber : 0); if (s.ammo > cap) { s.reserve += s.ammo - cap; s.ammo = cap; } s.stats = next; return true;
  }
  /** Next way to aim: magnification step or canted sight. */
  cycleSight(dir = 1) { const s = this.current.stats; if (s.sights.length < 2) { this.out.sight?.(null); return false; } this.out.sight?.(useSight(s, s.sight + dir)); return true; }
  refill() { for (const s of this.slots) { s.ammo = s.stats.mag; s.reserve = s.stats.reserve; s.fresh = true; } for (const k in GRENADES) this.grenades[k] = GRENADES[k].count; this.reset(); }
  reset() { this.ads = 0; this.sprint = 0; this.cooldown = 0; this.fireBuffer = 0; this.shots = 0; this.sinceShot = 9; this.bloom = 0; this.pending = -1; this.last = this.last ?? 1; this.stage = null; this.draw(); }
  /** Takes the current weapon up. The first time in a life it is made ready as well (kind 'first'); every order of the player ends that part at once. */
  draw() { const c = this.current, f = c.fresh ? this.out.first?.(c.id, c.stats) : null; c.fresh = false; this.begin('raise', f?.duration ?? c.stats.raise, f?.marks); this.kind = f ? 'first' : null; }
  get current() { return this.slots[this.index]; }
  get progress() { return this.duration > 0 ? Math.min(1, this.t / this.duration) : 0; }
  get firing() { return this.sinceShot < Math.min(0.14, this.current.stats.interval * 1.2); }
  get state() { return this.action === 'idle' ? (this.firing ? 'fire' : this.ads > 0.5 ? 'ads' : this.sprint > 0.5 ? 'sprint' : 'idle') : this.action === 'cycle' ? 'fire' : this.action; }
  /** true while the player must not sprint */
  get blocksSprint() { return this.wantsAds || this.action === 'melee' || this.action === 'cook' || this.action === 'throw'; }
  begin(action, duration, marks = NONE) { this.action = action; this.t = 0; this.duration = duration; this.marks = marks; this.mark = 0; }
  marksFor(kind) { return this.out.phases?.(this.current.id, kind) ?? this.current.stats.phases?.[kind] ?? PHASES[kind] ?? NONE; }
  idle() { this.begin('idle', 0); this.kind = this.stage = null; }

  canReload() { const c = this.current; return c.reserve > 0 && c.ammo < c.stats.mag + (c.ammo > 0 ? c.stats.chamber : 0); }
  startReload() {
    if (!this.canReload() || !(this.action === 'idle' || this.action === 'inspect')) return false;
    const c = this.current, r = c.stats.reload; this.committed = false; this.fireAfter = false; this.wasEmpty = c.ammo === 0;
    if (r.shells) { this.kind = 'shell'; this.stage = 'start'; this.begin('reload', r.shells.start, this.marksFor('shellstart')); }
    else { this.kind = this.wasEmpty ? 'empty' : 'tactical'; this.begin('reload', r[this.kind], this.marksFor(this.kind)); }
    this.out.phase('start', this.kind, this.duration); return true;
  }
  shellStage(stage) {
    const r = this.current.stats.reload.shells; this.stage = stage; this.committed = false;
    if (stage === 'shell') this.begin('reload', r.each, this.marksFor('shell')); else this.begin('reload', this.wasEmpty ? r.endEmpty : r.end, this.marksFor(this.wasEmpty ? 'shellendempty' : 'shellend'));
  }
  commitReload() {
    const c = this.current; this.committed = true; const cap = this.kind === 'shell' ? c.ammo + 1 : c.stats.mag + (this.kind === 'tactical' ? c.stats.chamber : 0), n = Math.min(cap - c.ammo, c.reserve);
    c.ammo += n; c.reserve -= n;
  }
  cancelReload() { if (this.action === 'reload') this.out.phase('cancel', this.kind, 0); }
  switchTo(i) {
    if (i < 0 || i >= this.slots.length || this.action === 'cook' || this.action === 'throw') return;
    if (this.action === 'lower') { this.pending = i; return; } if (i === this.index) return;
    this.cancelReload(); this.pending = i; this.kind = this.stage = null; this.begin('lower', this.current.stats.lower);
  }

  /** i: { fire, firePressed, ads, reload, melee, inspect, slot (-1 none), cycle (-1|0|1), sight, frag, smoke (held) }   env: { sprinting } */
  tick(dt, i, env) {
    const s = this.current.stats, n = this.slots.length; this.sinceShot += dt; this.cooldown -= dt; this.fireBuffer = i.firePressed ? 0.16 : this.fireBuffer - dt;
    this.sprint = env.sprinting && this.action !== 'melee' ? Math.min(1, this.sprint + dt / 0.24) : Math.max(0, this.sprint - dt / s.sprintOut);
    if (this.sinceShot > Math.max(0.09, s.interval * 1.05)) this.bloom = Math.max(0, this.bloom - s.spread.recover * dt); if (this.sinceShot > Math.max(0.3, s.interval * 1.6)) this.shots = 0;
    if (i.slot >= 0) this.switchTo(i.slot); else if (i.sight || (i.cycle && this.ads > 0.6 && s.sights.length > 1)) this.cycleSight(i.sight ? 1 : i.cycle); else if (i.cycle && n > 1) this.switchTo(((this.pending >= 0 ? this.pending : this.index) + i.cycle + n) % n);
    if (this.action === 'raise' && this.kind === 'first' && this.t >= s.raise && (i.fire || i.ads || i.reload || i.melee || i.frag || i.smoke)) this.idle();
    const free = () => this.action === 'idle' || this.action === 'inspect';
    if (i.melee && (free() || this.action === 'reload' || this.action === 'cycle')) { this.cancelReload(); this.kind = this.stage = null; this.meleeDone = false; this.begin('melee', MELEE.time); }
    for (const k of ['frag', 'smoke']) if (i[k] && free() && this.grenades[k] > 0) { this.kind = k; this.begin('cook', 0); }
    if (i.reload) this.startReload();
    if (i.inspect && this.action === 'idle' && !i.ads) this.begin('inspect', INSPECT_TIME);
    if (this.action === 'inspect' && (i.fire || i.ads || env.sprinting)) this.idle();
    this.wantsAds = i.ads && (this.action === 'idle' || this.action === 'cycle');
    this.ads = Math.min(1, Math.max(0, this.ads + (this.wantsAds && this.sprint < 0.35 ? dt / s.adsTime : -dt / (s.adsTime * 0.8))));
    this.advance(dt, i); this.trigger(i); if (this.cooldown < 0) this.cooldown = 0;
  }
  advance(dt, i) {
    if (this.action === 'idle') return; let left = dt;
    // A long frame can finish several stages; the rest of the time is carried over.
    for (let guard = 0; guard < 8 && this.action !== 'idle'; guard++) {
      this.t += left; left = 0; const p = this.progress;
      while (this.mark < this.marks.length && p >= this.marks[this.mark][1]) { const m = this.marks[this.mark++]; this.out.phase(m[0], this.action === 'cycle' ? 'cycle' : this.kind, this.duration); }
      if (this.action === 'reload') {
        const c = this.current; if (this.stage !== 'start' && this.stage !== 'end' && !this.committed && p >= c.stats.reload.commit) this.commitReload();
        if (this.stage && i.firePressed && c.ammo > 0) this.fireAfter = true;
      }
      if (this.action === 'melee' && !this.meleeDone && this.t >= MELEE.hitAt * MELEE.time) { this.meleeDone = true; this.out.melee(); }
      if (this.action === 'cook') { const fuse = GRENADES[this.kind].fuse; if (this.t >= fuse) { this.release(fuse); this.idle(); return; } if (this.t >= 0.32 && !i[this.kind]) { this.cooked = this.t; this.thrown = false; this.begin('throw', 0.55); } return; }
      if (this.action === 'throw' && !this.thrown && p >= 0.32) { this.thrown = true; this.release(this.cooked + this.t); }
      if (this.t < this.duration) return; left = this.t - this.duration; this.finish();
    }
  }
  release(cooked) { this.grenades[this.kind]--; this.out.thrown(this.kind, cooked); }
  finish() {
    if (this.action === 'lower') { this.last = this.index; this.index = this.pending; this.pending = -1; this.cooldown = this.shots = this.bloom = this.ads = 0; this.draw(); this.out.switched(); return; }
    if (this.action === 'reload') { const c = this.current; if (this.stage === 'start') return this.shellStage('shell'); if (this.stage === 'shell') return this.shellStage(!this.fireAfter && c.ammo < c.stats.mag && c.reserve > 0 ? 'shell' : 'end'); this.out.phase('end', this.kind, 0); if (this.fireAfter) this.fireBuffer = 0.16; this.fireAfter = false; }
    this.idle();
  }
  trigger(i) {
    const c = this.current, s = c.stats; if (this.action !== 'idle' || this.sprint > 0.05) return;
    if (c.ammo === 0) { if (i.firePressed) { this.out.empty(); this.fireBuffer = 0; } if ((i.firePressed || this.sinceShot > 0.25) && c.reserve > 0) this.startReload(); return; }
    while (this.cooldown <= 0 && c.ammo > 0 && this.action === 'idle' && (s.mode === 'auto' ? i.fire || this.fireBuffer > 0 : this.fireBuffer > 0)) {
      this.fireBuffer = 0; c.ammo--; this.cooldown += s.interval; this.sinceShot = 0; this.out.shot(this.shots++); this.bloom = Math.min(s.spread.bloomMax, this.bloom + s.spread.bloom);
      if (s.cycle && c.ammo > 0) this.begin('cycle', s.cycle, this.marksFor(s.action ?? 'bolt'));
    }
  }
}
