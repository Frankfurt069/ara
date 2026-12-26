// Fetches and decodes sound files in the background. A file is one shared record; `buffer` is null until it is ready.
const PARALLEL = 5;
export function createBank(ac, base) {
  const files = new Map(), queue = []; let running = 0;
  const bank = { files, loaded: 0, missing: [], bytes: 0,
    file(path) { let f = files.get(path); if (!f) { f = { path, buffer: null, state: 'new', order: 9, wait: null }; files.set(path, f); } return f; },
    /** Ask for a file. Lower order loads first. Resolves to the buffer, or null when it cannot be had. */
    load(f, order = 0) {
      if (f.state === 'ready') return Promise.resolve(f.buffer);
      if (f.state === 'missing') return Promise.resolve(null);
      if (f.state === 'queued') { if (order < f.order) { f.order = order; queue.sort((a, b) => a.order - b.order); } return f.wait; }
      if (f.state === 'loading') return f.wait;
      f.state = 'queued'; f.order = order; f.wait = new Promise((res) => { f.done = res; });
      let i = queue.length; while (i > 0 && queue[i - 1].order > order) i--; queue.splice(i, 0, f); pump(); return f.wait;
    },
    loadDef(def, order = def.load) { const all = []; for (const l of def.layers) if (!l.later || order < 1) for (const f of l.files) all.push(bank.load(f, order)); return Promise.all(all); },
    /** Give the memory of long files back; they load again when they are asked for. */
    unload(def) { for (const l of def.layers) for (const f of l.files) if (f.state === 'ready') { bank.bytes -= f.buffer.length * f.buffer.numberOfChannels * 4; bank.loaded--; f.buffer = null; f.state = 'new'; } },
  };
  function pump() { while (running < PARALLEL && queue.length) { running++; fetchOne(queue.shift()).finally(() => { running--; pump(); }); } }
  async function fetchOne(f) {
    f.state = 'loading';
    try {
      const r = await fetch(base + f.path);
      if (!r.ok || /html/.test(r.headers.get('content-type') ?? '')) throw new Error('not found');
      const b = await ac.decodeAudioData(await r.arrayBuffer()); f.buffer = bank.compact?.(b, f.path) ?? b; f.state = 'ready'; bank.loaded++; bank.bytes += f.buffer.length * f.buffer.numberOfChannels * 4;
    } catch (e) { f.state = 'missing'; bank.missing.push(f.path); if (bank.missing.length <= 5) console.warn(`[audio] ${f.path}: ${e.message}`); }
    f.done(f.buffer); f.done = null;
  }
  return bank;
}
