// Flight recorder for the graphics context. It waits for the GPU after a draw, so when a context dies the exact draw is known.
// Normal start: the first uses of every shader are checked. After a loss: every draw of the first frames is checked, and
// the shader that killed the context is skipped from the next start on.
const SKIP = 'ara.skipShaders', LOST = 'ara.gpuLost';
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') ?? d; } catch { return d; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage can be blocked */ } };
const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
export function clearSkips() { write(SKIP, []); write(LOST, 0); }
export function trace(gl) {
  const strict = +read(LOST, 0) > 0, skip = new Set(read(SKIP, []).map((s) => s.key)), src = new WeakMap(), parts = new WeakMap(), info = new WeakMap();
  const t = { strict, last: 'noch nichts gezeichnet', culprit: null, slow: [], skipped: [...read(SKIP, []).map((s) => s.name)], draws: 0, frame: 0, done: false }, raw = {};
  for (const f of ['shaderSource', 'attachShader', 'linkProgram', 'useProgram', 'readPixels', 'bindFramebuffer', 'bindBuffer']) raw[f] = gl[f].bind(gl);
  const px = new Uint8Array(4), own = gl.createFramebuffer(), tex = gl.createTexture(); let current = null, size = [0, 0];
  gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1, 1); gl.bindTexture(gl.TEXTURE_2D, null); raw.bindFramebuffer(gl.FRAMEBUFFER, own); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); raw.bindFramebuffer(gl.FRAMEBUFFER, null);
  // Reading one pixel is the only WebGL call that really waits until all earlier work on the GPU is finished.
  const wait = () => { const fb = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING), pb = gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING); if (pb) raw.bindBuffer(gl.PIXEL_PACK_BUFFER, null); raw.bindFramebuffer(gl.READ_FRAMEBUFFER, own); raw.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); raw.bindFramebuffer(gl.READ_FRAMEBUFFER, fb); if (pb) raw.bindBuffer(gl.PIXEL_PACK_BUFFER, pb); return !gl.isContextLost(); };
  const blame = (p, what) => { if (t.culprit) return; const i = info.get(p) ?? { key: '?', name: '?' }; t.culprit = `${what} | ${i.name} #${i.key}`; if (i.key === '?') return; const list = read(SKIP, []); if (!list.some((s) => s.key === i.key)) write(SKIP, [...list, { key: i.key, name: i.name }]); };
  gl.shaderSource = (s, text) => { src.set(s, text); raw.shaderSource(s, text); };
  gl.attachShader = (p, s) => { parts.set(p, (parts.get(p) ?? '') + (src.get(s) ?? '')); raw.attachShader(p, s); };
  gl.linkProgram = (p) => {
    const text = parts.get(p) ?? '', name = [...new Set([...text.matchAll(/#define SHADER_(?:TYPE|NAME) +(\S+)/g)].map((m) => m[1]))].join('/') || 'ohne Namen', i = { key: hash(text), name, uses: 0 }; info.set(p, i);
    if (skip.has(i.key)) i.skip = true; t.last = `Shader bauen: ${name}`; raw.linkProgram(p);
    if (strict && !t.done) { const a = performance.now(); gl.getProgramParameter(p, gl.LINK_STATUS); wait(); const ms = performance.now() - a; if (ms > 250) t.slow.push(`Bauen ${name} ${Math.round(ms)} ms`); if (gl.isContextLost()) blame(p, 'Beim Bauen'); }
  };
  gl.useProgram = (p) => { current = p; raw.useProgram(p); };
  const draw = (f, count, inst) => {
    const call = gl[f].bind(gl); gl[f] = (...a) => {
      const i = info.get(current); if (i?.skip) return; t.draws++; if (t.done || gl.isContextLost()) return call(...a);
      const n = a[count], k = inst === undefined ? 1 : a[inst], check = strict || (i && i.uses < 2); if (i) i.uses++; if (!check) return call(...a);
      if (!wait()) return; const v = gl.getParameter(gl.VIEWPORT); size = [v[2], v[3]]; const what = `Bild ${t.frame}, Zeichnen ${n} × ${k} auf ${size.join('×')}`; t.last = `${what} | ${i?.name}`; const s = performance.now(); call(...a);
      if (!wait()) blame(current, what); else { const ms = performance.now() - s; if (ms > 250) t.slow.push(`${i?.name} ${Math.round(ms)} ms`); }
    };
  };
  draw('drawArrays', 2); draw('drawElements', 1); draw('drawArraysInstanced', 2, 3); draw('drawElementsInstanced', 1, 4);
  /** Called once per frame. `playing` keeps the recorder on until the match itself has run for a while. */
  let played = 0; t.tick = (playing) => { t.frame++; if (playing && ++played > (strict ? 90 : 240)) t.done = true; };
  t.report = () => [t.culprit ? `Auslöser: ${t.culprit}` : `Letzter Schritt: ${t.last}`, `Schritte: ${t.draws}, Prüfung: ${strict ? 'genau' : 'schnell'}`, t.slow.length && `Langsam: ${t.slow.slice(0, 5).join('; ')}`, t.skipped.length && `Übersprungen: ${t.skipped.join('; ')}`].filter(Boolean).join(' | ');
  return t;
}
