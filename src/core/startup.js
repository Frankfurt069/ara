// The careful climb: decides with which start level and quality ARA starts, one step at a time. Explained in docs/QUALITY-START.md.
//   Start levels (safety.js): 0 everything, 1 no soldier scene in the menu, 2 no post-processing, 3 no shadows.
// This file has no page and no graphics in it, so it can be tested with node: node --test tools/test/climb.test.mjs
//
// Stored under ara.climb.v1, one entry per graphics card, because a laptop may change between two:
//   { build, level, quality, steps: [{ from, to }], lost: { '1|high': 2 }, slow: ['high'], stable, room, isSlow, bad, early, run: { tab, beat, open, ready } }
//   steps   steps without proof yet, newest last. An entry is written BEFORE the step happens, so any end of the page leaves a trace.
//   lost    how often a combination failed. From 2 on it is not tried again until a new version of ARA is out. A loss right after a step counts 2.
export const KEY = 'ara.climb.v1', TOP = 3, ORDER = ['low', 'medium', 'high', 'ultra'];
const FORGET = 4, ALIVE = 25000;
const at = (q) => ORDER.indexOf(q), id = (c) => `${c.level}|${c.quality}`;

/** What a graphics card may do. start = first quality, top = highest automatic one. A card that is not `strong` has to show free time before it climbs. */
export function classify(name, memory = 8, packed = true) {
  const n = String(name), card = (group, start, top) => ({ group, start, top: (memory < 4 || !packed) && at(top) > 1 ? 'medium' : top });
  if (/swiftshader|llvmpipe|software|basic render/i.test(n)) return card('software', 'low', 'low');
  if (/or similar/i.test(n)) return card('middle', 'medium', 'high'); // Firefox only names the family of a card
  if (/\bRTX (?:[2-9]0[6-9]0|A[2-6]\d00|[2-6]\d00\b)|\bRX (?:6[6-9]|7[6-9]|9\d)\d0|\bArc(?:\(TM\))? [AB][57]\d0|Apple M\d+ (?:Pro|Max|Ultra)/i.test(n)) return card('strong', 'medium', 'high');
  if (/\bU?HD Graphics|\bIris|Radeon(?:\(TM\)|™)? (?:Vega|Graphics|R\d|HD)|\bMX\s?\d{3}|\bGT \d{3,4}|\bGTX [4-9]\d\d|Mali|Adreno|PowerVR|Apple A\d/i.test(n)) return card('weak', 'low', 'medium');
  return card('middle', 'medium', 'high');
}

/**
 * store  { get(key), set(key, text) -> true when it is really stored }
 * o      { gpu, memory, packed: BC7 textures work, build, tab, now(), hand: quality picked by the player or null, old: { level, quality } of versions before the climb, locked: start level or quality forced by the address }
 */
export class Climb {
  constructor(store, o) {
    this.store = store; this.o = o; this.card = classify(o.gpu, o.memory, o.packed); this.moved = false; this.live = false; this.told = null; this.passenger = false;
    this.all = this.#read(); const saved = this.all.cards[o.gpu];
    this.r = saved && Number.isFinite(saved.level) && at(saved.quality) >= 0 ? { steps: [], lost: {}, slow: [], early: 0, ...saved } : { build: o.build, level: o.old?.level ?? 0, quality: o.old?.quality ?? this.card.start, steps: [], lost: {}, slow: [], stable: false, early: 0 };
  }
  get level() { return this.r.level; }
  get quality() { return this.o.hand ?? this.r.quality; }
  get config() { return { level: this.level, quality: this.quality }; }
  get trying() { return this.r.steps.at(-1) ?? null; }

  /** Once per page, before anything is drawn. Judges how the last run ended, then takes at most one step. */
  begin() {
    const { r, o } = this, run = r.run, now = o.now(); if (o.locked) { this.passenger = true; return this; }
    if (run?.open && run.tab !== o.tab && now - run.beat < ALIVE) { this.passenger = true; return this; } // ARA is open in another tab, which looks after the record
    if (o.hand) this.#ownQuality();
    if (r.bad) this.#broken(); else if (run?.open) this.#unclean(run); else if (run && !run.ready) this.#left(); else r.early = 0;
    if (r.build !== o.build) { r.build = o.build; r.lost = {}; r.slow = []; r.stable = false; r.room = false; } // a new version may try everything again, after it has shown a calm run
    r.run = { tab: o.tab, beat: now, open: true, ready: false };
    if (!this.moved) { if (r.isSlow) this.#slower(); else if (r.stable) this.#up(); }
    r.isSlow = r.bad = false; this.#save(); return this;
  }
  /**
   * Called after a calm time with this picture, again and again. room: the card had time to spare. slow: it did not keep up although the resolution is
   * at its lowest. played: part of that time was a match. Only that proves a step, because a match draws things the menu never shows.
   */
  calm({ room = false, slow = false, played = false } = {}) {
    if (this.passenger || this.r.bad) return; const r = this.r; r.stable = !slow; r.room = room; r.isSlow = slow; r.early = 0;
    if (slow && r.steps.length) this.#mark(r.quality); else if (!slow && played && !this.live) r.steps = []; // a change in the menu is only proven by a whole run after the next start
    this.#save();
  }
  /** One step while the menu is open. Returns the new quality, or null. Start levels only change with a start. */
  menuStep() {
    if (this.passenger || this.moved || !this.r.stable || this.o.hand) return null; const next = this.next(); if (!next || next.level !== this.level) return null;
    this.live = true; return this.#up() ? this.r.quality : null;
  }
  /** The graphics context is gone. Takes back exactly the last step without proof; without one the start gets one level simpler. */
  lost() {
    const { r } = this, was = this.config, step = this.o.locked ? null : r.steps.pop(); r.stable = false; r.isSlow = false; if (r.run) r.run.open = false;
    if (step) { r.lost[id(step.to)] = 2; r.level = step.from.level; r.quality = step.from.quality; }
    else { r.lost[id(was)] = (r.lost[id(was)] ?? 0) + 1; if (r.level < TOP) r.level++; else if (!this.o.hand && !this.o.locked) r.quality = ORDER[Math.max(0, at(r.quality) - 1)]; }
    this.moved = true; this.#save(true); return { was, now: this.config, undone: !!step };
  }
  /** The picture had to be simplified by itself (a pass failed, compressed textures do not work): the next start takes the step back or gets one level simpler. */
  fault() { if (this.passenger || this.r.bad) return; this.r.bad = true; this.r.stable = false; this.#save(); }
  ready() { if (this.passenger) return; this.r.run.ready = true; this.#save(); }
  /** Lets other tabs and the next start know that this page lives. A hidden page may be thrown away by the browser, which is no fault. */
  beat(open = true) { if (this.passenger || !this.r.run) return; this.r.run.open = open; this.r.run.beat = this.o.now(); this.#save(); }
  /** The player picked a quality: it counts from now on, and only start levels go on climbing. */
  picked(quality) { if (this.o.hand === quality || this.passenger) return; this.o.hand = quality; this.#ownQuality(); this.r.stable = false; this.r.isSlow = false; this.live = true; this.#save(); }

  /** The step that would come next, or null at the top. */
  next() {
    const { r, card, o } = this, q = at(this.quality), top = o.hand ? q : at(card.top), list = [], add = (level, k) => list.push({ level, quality: ORDER[k] });
    if (r.level > 1) { add(r.level - 1, q); if (q > 0 && !o.hand) add(r.level - 1, q - 1); } // first the picture effects and shadows, they matter most
    else { if (q < top && (card.group === 'strong' || r.room)) { add(r.level, q + 1); if (r.level === 0) add(1, q + 1); } if (r.level === 1) add(0, q); } // then the quality, last the scene in the menu
    return list.find((c) => !((r.lost[id(c)] ?? 0) >= 2) && !(at(c.quality) > q && r.slow.includes(c.quality))) ?? null;
  }

  #up() {
    const { r } = this, to = this.next(); if (!to) return false; const from = { level: r.level, quality: r.quality };
    r.steps.push({ from, to }); if (!this.o.hand) r.quality = to.quality; r.level = to.level; r.stable = false; r.room = false; this.moved = true;
    if (this.#save()) { this.told = { from, to }; return true; } r.steps.pop(); r.level = from.level; r.quality = from.quality; return false; // no marker, no step
  }
  #undo(count) { const { r } = this, s = r.steps.pop(); if (!s) return false; r.lost[id(s.to)] = (r.lost[id(s.to)] ?? 0) + count; r.level = s.from.level; r.quality = s.from.quality; r.stable = false; r.early = 0; this.moved = true; return true; }
  // Without a step to blame, one start level less removes the passes that failed (1: scene in the menu, 2: all of them).
  #broken() { const { r } = this; if (this.#undo(2) || r.level > 1) return; r.lost[id(this.config)] = 2; r.level++; r.stable = false; this.moved = true; }
  // The page ended without a word: the tab crashed, perhaps for want of memory. Could also be a power cut, so a step gets a second chance later.
  #unclean(run) { if (this.#undo(1)) return; const { r } = this; r.stable = false; if (run.ready) return; if (++r.early >= 2 && r.level < TOP) { r.level++; r.early = 0; this.moved = true; } }
  // Closed or reloaded while loading. Once is impatience, twice means that this step does not come up here.
  #left() { if (++this.r.early >= 2) this.#undo(2); }
  #mark(quality) { if (!this.r.slow.includes(quality)) this.r.slow.push(quality); }
  #slower() { const { r } = this; r.stable = false; if (this.o.hand || at(r.quality) < 1) return; this.#mark(r.quality); const s = r.steps.pop(); r.quality = s && s.from.quality !== r.quality ? s.from.quality : ORDER[at(r.quality) - 1]; r.steps = []; this.moved = true; }
  #ownQuality() { const { r, o } = this; r.steps = r.steps.filter((s) => s.from.level !== s.to.level).map((s) => ({ from: { ...s.from, quality: o.hand }, to: { ...s.to, quality: o.hand } })); r.quality = o.hand; }
  #read() { let a; try { a = JSON.parse(this.store.get(KEY)); } catch { /* unreadable counts as empty */ } return a && typeof a.cards === 'object' && a.cards ? a : { cards: {} }; }
  #save(always = false) {
    if (this.passenger && !always) return false; const { cards } = this.all, { gpu } = this.o; delete cards[gpu]; cards[gpu] = this.r; // newest last
    for (const k of Object.keys(cards).slice(0, -FORGET)) delete cards[k]; return this.store.set(KEY, JSON.stringify(this.all));
  }
}
