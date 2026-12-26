// Sound in the memory of a phone: at most about 55 MB instead of almost 200. The audio system calls this once, before it loads anything.
//   smaller    everything in one channel; surroundings, voices and distant bangs with half the sample rate
//   fewer      no more than a few variants of the same sound
//   later      own weapon sounds only for the two weapons carried; the sound beds of the map when the player hears them
//   given back long and rare files that nobody has heard for a while
const LIMIT = 50 * 1048576, HALF = /^(ambience|voices|music_menu)\/|\/(far|tail|debris|smoke|ring)/, WEAPON = /^[a-z]+\d+$/, RARE = /^(ambience|voices|rifle|smg|heavy|mechanics|music)/;
export function createSound({ ac, bank, sounds, voices, ctx }) {
  const used = new WeakMap(), guns = new Map(); let wait = 3, carried = '';
  // A small low-pass before every second value is dropped, otherwise hiss turns into whistling.
  bank.compact = (b, path) => {
    const n = b.length, many = b.numberOfChannels, half = HALF.test(path) && b.sampleRate > 30000; if (many === 1 && !half) return b;
    const a = b.getChannelData(0); if (many > 1) { const c = b.getChannelData(1); for (let i = 0; i < n; i++) a[i] = (a[i] + c[i]) * 0.5; }
    if (!half) { const out = ac.createBuffer(1, n, b.sampleRate); out.copyToChannel(a, 0); return out; }
    const m = n >> 1, out = ac.createBuffer(1, Math.max(1, m), b.sampleRate / 2), d = out.getChannelData(0), at = (i) => a[i < 0 ? 0 : i >= n ? n - 1 : i];
    for (let i = 0, k = 0; i < m; i++, k += 2) d[i] = k < 3 || k > n - 4 ? at(k) : 0.5 * a[k] + 0.28125 * (a[k - 1] + a[k + 1]) - 0.03125 * (a[k - 3] + a[k + 3]);
    return out;
  };
  for (const d of sounds.values()) {
    const [name, what] = d.id.split('.'), gun = WEAPON.test(name);
    for (const l of d.layers) l.files.length = Math.min(l.files.length, l.view === 'own' || name === 'step' ? 4 : name === 'voice' ? 3 : 2);
    if (gun) { if (!guns.has(name)) guns.set(name, []); guns.get(name).push(d); } // loaded by carry()
    if ((gun && what !== 'fire') || name === 'amb') d.later = true;
    else if (gun) for (const l of d.layers) if (l.view === 'own') l.later = true;
  }
  const carry = () => {
    const now = ctx.weapons?.slots?.map((s) => s.id).join() ?? ''; if (now === carried) return; carried = now; const ids = now.split(',');
    for (const id of ids) for (const d of guns.get(id) ?? []) { const quiet = /suppressed/.test(d.id); for (const l of d.layers) if (l.view !== 'world') for (const f of l.files) bank.load(f, quiet ? 2 : 1); }
  };
  function tidy() {
    const now = ac.currentTime, playing = new Set(); for (const v of voices.voices) if (v.busy) for (const l of v.layers) if (l.src) playing.add(l.src.buffer);
    const old = []; for (const f of bank.files.values()) { if (!f.buffer) continue; if (playing.has(f.buffer) || !used.has(f)) used.set(f, now); else if (RARE.test(f.path) && !keep(f.path) && now - used.get(f) > (f.path.startsWith('ambience') ? 15 : 45)) old.push(f); }
    old.sort((a, b) => used.get(a) - used.get(b)); for (const f of old) { if (bank.bytes < LIMIT) break; if (f.path.startsWith('music')) continue; bank.unload({ layers: [{ files: [f] }] }); }
  }
  const keep = (path) => carried.split(',').some((id) => id && path.includes(id));
  return { name: 'phone', update(dt) { if ((wait -= dt) > 0) return; wait = 3; carry(); if (bank.bytes > LIMIT) tidy(); } };
}
