// node --test tools/test/climb.test.mjs     The rules of src/core/startup.js and the resolution rules, without a browser.
import test from 'node:test'; import assert from 'node:assert/strict'; import { Climb, KEY, classify } from '../../src/core/startup.js';
const RTX = 'ANGLE (NVIDIA, NVIDIA GeForce RTX 5080 Laptop GPU (0x00002C59) Direct3D11 vs_5_0 ps_5_0, D3D11)', GTX = 'ANGLE (NVIDIA, NVIDIA GeForce GTX 1660 (0x2184) Direct3D11 vs_5_0 ps_5_0, D3D11)', UHD = 'ANGLE (Intel, Intel(R) UHD Graphics 620 (0x5917) Direct3D11 vs_5_0 ps_5_0, D3D11)';
/** A computer with its storage. open() is a page start, the returned climb is its run. */
function pc(gpu = RTX, old) {
  const mem = new Map(), p = { mem, time: 1e6, build: 'v1', hand: null, tab: 'a', gpu, full: false, open(more = {}) { p.time += 60000; p.c = new Climb({ get: (k) => mem.get(k) ?? null, set: (k, v) => { if (p.full) return false; mem.set(k, v); return true; } }, { gpu: p.gpu, build: p.build, tab: p.tab, now: () => p.time, hand: p.hand, old, ...more }).begin(); return p.c; },
    /** a whole calm run: menu, match, tab closed */
    good(info = { played: true }) { const c = p.open(); c.ready(); c.calm(info); c.beat(false); return at(c); }, close() { p.c.beat(false); }, get stored() { return JSON.parse(mem.get(KEY)).cards[p.gpu]; } };
  return p;
}
const at = (c) => `${c.level}|${c.quality}`;

test('card groups', () => {
  const g = (n, m, b) => { const c = classify(n, m, b); return `${c.group} ${c.start} ${c.top}`; };
  for (const n of [RTX, 'NVIDIA GeForce RTX 3060', 'NVIDIA GeForce RTX 4070 SUPER', 'NVIDIA GeForce RTX 2080 Ti', 'AMD Radeon RX 6800 XT', 'AMD Radeon RX 7900 XTX', 'AMD Radeon RX 9070 XT', 'Intel(R) Arc(TM) A770 Graphics', 'Intel(R) Arc(TM) B580 Graphics', 'ANGLE Metal Renderer: Apple M3 Max', 'NVIDIA RTX A4000', 'NVIDIA RTX 4000 Ada Generation']) assert.equal(g(n), 'strong medium high', n);
  for (const n of [GTX, 'NVIDIA GeForce RTX 3050 Laptop GPU', 'NVIDIA GeForce RTX 2050', 'NVIDIA GeForce GTX 1080 Ti', 'AMD Radeon RX 580', 'AMD Radeon RX 6500 XT', 'Apple M2', 'Apple GPU', 'Intel(R) Arc(TM) A380 Graphics', 'Intel(R) Arc(TM) Graphics', 'ANGLE (NVIDIA, NVIDIA GeForce GTX 980 Direct3D11 vs_5_0 ps_5_0), or similar', 'unbekannt']) assert.equal(g(n), 'middle medium high', n);
  for (const n of [UHD, 'Intel(R) Iris(R) Xe Graphics', 'AMD Radeon(TM) Graphics', 'NVIDIA GeForce MX450', 'NVIDIA GeForce GTX 960M', 'Mali-G78', 'Adreno (TM) 740']) assert.equal(g(n), 'weak low medium', n);
  assert.equal(g('Google SwiftShader'), 'software low low'); assert.equal(g(RTX, 2), 'strong medium medium'); assert.equal(g(RTX, 8, false), 'strong medium medium');
});
test('the PC of the person: level 1 and low after old losses, up to high in single steps', () => {
  const p = pc(RTX, { level: 1, quality: 'low' }); assert.deepEqual([1, 2, 3, 4, 5].map(() => p.good()), ['1|low', '1|medium', '1|high', '0|high', '0|high']); assert.equal(p.stored.steps.length, 0);
});
test('with the step in the menu the second start is already high', () => {
  const p = pc(RTX, { level: 1, quality: 'low' }), c = p.open(); c.ready(); assert.equal(c.menuStep(), null, 'not before it was calm'); c.calm(); assert.equal(c.menuStep(), 'medium'); assert.equal(p.stored.steps.length, 1, 'marker stored'); c.calm(); assert.equal(c.menuStep(), null, 'one step per start'); p.close();
  assert.equal(at(p.open()), '1|high'); assert.equal(p.stored.steps.length, 2);
  const l = p.c.lost(); assert.ok(l.undone); assert.equal(at(p.c), '1|medium', 'exactly the last step'); assert.equal(at(p.open()), '1|medium'); p.c.lost(); assert.equal(at(p.c), '1|low', 'the step before was not proven either');
});
test('a step at the start leaves none for the menu', () => { const p = pc(RTX, { level: 1, quality: 'low' }); p.good(); const c = p.open(); c.ready(); c.calm({ played: true }); assert.equal(at(c), '1|medium'); assert.equal(c.menuStep(), null); });
test('a loss undoes one step and that step is not repeated until a new version', () => {
  const p = pc(RTX, { level: 1, quality: 'medium' }); p.good(); assert.equal(at(p.open()), '1|high'); p.c.lost(); assert.equal(p.good(), '1|medium');
  const seen = [1, 2, 3, 4].map(() => p.good()); assert.ok(!seen.includes('1|high'), seen.join()); assert.equal(seen[0], '0|medium', 'other steps go on');
  p.build = 'v2'; const again = [1, 2, 3].map(() => p.good()); assert.ok(again.some((x) => x.endsWith('high')), again.join()); assert.equal(again[0], seen.at(-1), 'a new version first shows a calm run');
});
test('a loss at the scene in the menu keeps high', () => { const p = pc(RTX, { level: 1, quality: 'high' }); p.good(); assert.equal(at(p.open()), '0|high'); p.c.lost(); assert.deepEqual([1, 2, 3].map(() => p.good()), ['1|high', '1|high', '1|high']); });
test('without a step a loss makes the start simpler, and it comes back', () => {
  const p = pc(RTX, { level: 1, quality: 'high' }); p.good(); p.good(); assert.equal(at(p.open()), '0|high'); assert.equal(p.c.lost().undone, false); assert.equal(p.good(), '1|high'); assert.equal(p.good(), '0|high'); p.open(); p.c.lost(); assert.equal(p.good(), '1|high'); assert.equal(p.good(), '1|high', 'twice lost is enough');
});
test('losses in a row reach the simplest start and then lower the quality', () => { const p = pc(RTX, { level: 0, quality: 'high' }); assert.deepEqual([1, 2, 3, 4, 5, 6].map(() => { p.open().lost(); return at(p.c); }), ['1|high', '2|high', '3|high', '3|medium', '3|low', '3|low']); });
test('from a simple start the picture effects come first', () => { const p = pc(RTX, { level: 3, quality: 'low' }); assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map(() => p.good()), ['3|low', '2|low', '1|low', '1|medium', '1|high', '0|high', '0|high']); });
test('a match is needed as proof', () => { const p = pc(RTX, { level: 1, quality: 'medium' }); p.good({}); p.good({}); assert.equal(p.stored.quality, 'high'); assert.equal(p.stored.steps.length, 1); p.open(); assert.equal(at(p.c), '0|high'); p.c.lost(); p.open().lost(); assert.equal(at(p.c), '1|medium'); });
test('a crash without a word: back at once, second chance once, then never', () => {
  const p = pc(RTX, { level: 1, quality: 'medium' }); p.good(); assert.equal(at(p.open()), '1|high'); /* tab dies */ assert.equal(p.good(), '1|medium'); assert.equal(at(p.open()), '1|high'); assert.equal(p.good(), '1|medium'); assert.notEqual(p.good(), '1|high'); assert.notEqual(p.good(), '1|high');
});
test('leaving is no fault, not coming up twice is', () => { const p = pc(RTX, { level: 1, quality: 'medium' }); p.good(); p.open(); p.close(); assert.equal(at(p.open()), '1|high', 'closed while loading'); p.close(); assert.equal(at(p.open()), '1|medium'); });
test('a second tab does not judge or change anything', () => { const p = pc(RTX, { level: 1, quality: 'medium' }); p.good(); const first = p.open(); const text = p.mem.get(KEY); p.time -= 59000; p.tab = 'b'; const second = p.open(); assert.equal(at(second), '1|high'); second.ready(); second.calm({ played: true }); second.beat(false); assert.equal(second.menuStep(), null); assert.equal(p.mem.get(KEY), text); assert.equal(at(first), '1|high'); });
test('the quality picked by hand wins', () => {
  const p = pc(RTX, { level: 1, quality: 'low' }); p.good(); p.hand = 'low'; assert.deepEqual([1, 2, 3].map(() => p.good()), ['0|low', '0|low', '0|low']);
  p.hand = 'ultra'; assert.equal(p.good(), '0|ultra'); p.open().lost(); assert.equal(at(p.c), '1|ultra');
  const q = pc(RTX, { level: 1, quality: 'medium' }); q.good(); const c = q.open(); c.picked('low'); assert.equal(at(c), '1|low'); assert.equal(c.r.steps.length, 0); assert.equal(c.menuStep(), null);
});
test('other cards climb only with time to spare', () => {
  const p = pc(GTX); assert.deepEqual([1, 2, 3].map(() => p.good()), ['0|medium', '0|medium', '0|medium']); p.good({ room: true, played: true }); assert.equal(p.good(), '0|high');
  const u = pc(UHD); u.good({ room: true, played: true }); assert.equal(u.good({ room: true, played: true }), '0|medium'); assert.equal(u.good({ room: true }), '0|medium', 'and never above their limit');
});
test('too slow goes back down and stays there', () => { const p = pc(GTX); p.good({ room: true, played: true }); assert.equal(p.good({ slow: true }), '0|high'); assert.deepEqual([1, 2, 3].map(() => p.good({ room: true, played: true })), ['0|medium', '0|medium', '0|medium']); const m = pc(GTX); m.good({ slow: true }); assert.equal(m.good(), '0|low'); assert.equal(m.good({ room: true }), '0|low'); });
test('a broken picture pass takes the step back', () => { const p = pc(RTX, { level: 1, quality: 'medium' }); p.good(); p.open().fault(); p.c.calm({ played: true }); p.close(); assert.equal(at(p.open()), '1|medium'); const q = pc(RTX, { level: 0, quality: 'high' }); q.open().fault(); q.close(); assert.deepEqual([1, 2, 3].map(() => q.good()), ['1|high', '1|high', '1|high']); });
test('no step without a stored marker', () => { const p = pc(RTX, { level: 1, quality: 'low' }); p.good(); p.full = true; const c = p.open(); assert.equal(at(c), '1|low'); c.calm(); assert.equal(c.menuStep(), null); });
test('every card has its own record, broken storage starts afresh', () => { const p = pc(RTX, { level: 1, quality: 'low' }); p.good(); p.good(); p.gpu = UHD; assert.equal(at(p.open()), '1|low'); p.gpu = RTX; assert.equal(at(p.open()), '1|high'); p.mem.set(KEY, '{oops'); assert.equal(at(p.open()), '1|low'); });
test('a forced start changes nothing but answers a loss', () => { const p = pc(RTX, { level: 1, quality: 'medium' }); p.good(); const c = p.open({ locked: true }); assert.equal(at(c), '1|medium'); c.calm({ played: true }); assert.equal(c.menuStep(), null); c.lost(); assert.equal(at(p.open()), '2|medium'); });

test('resolution: high keeps true 4K above 60 frames, a target set by hand comes first', async () => {
  Object.assign(globalThis, { innerWidth: 3840, innerHeight: 2160, devicePixelRatio: 1 }); const { DynamicResolution } = await import('../../src/core/dynamicResolution.js');
  /** load = milliseconds of the graphics card for a full 4K picture */
  const run = (settings, load, seconds = 40) => { let scale = 1; const d = new DynamicResolution({ dynamicResolution: true, targetFps: 120, maxPixelRatio: 2, ...settings }, (s) => { scale = s; }); d.refresh(); for (let t = 0; t < seconds; ) { const ms = Math.max(1, load * scale * scale); d.addGpuSample(ms); d.update(ms, ms / 1000); t += ms / 1000; } return { d, height: Math.round(2160 * scale) }; };
  assert.equal(run({ quality: 'high' }, 13).height, 2160); assert.ok(run({ quality: 'high', targetFps: 144 }, 13).height < 1800); const heavy = run({ quality: 'high' }, 30).height; assert.ok(heavy > 1300 && heavy < 1700, String(heavy));
  assert.equal(run({ quality: 'medium' }, 13).height, 1080); assert.equal(run({ quality: 'ultra' }, 40).height, 2160);
  assert.ok(run({ quality: 'high' }, 200).d.struggling); assert.ok(!run({ quality: 'high' }, 13).d.struggling); assert.ok(run({ quality: 'medium' }, 6).d.spare()); assert.ok(!run({ quality: 'medium' }, 30).d.spare());
});
