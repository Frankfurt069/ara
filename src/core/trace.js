// Watches every shader program. On Windows a shader that Microsoft's compiler rejects still counts as linked, and since Chrome 155 the first
// draw with it ends the whole 3D context. The failure is already in the program log, so such a program is found before its first draw and never used.
const FAILED = /D3D shader compilation failed with [^\n]*? flags\. \([a-z]s_\d_\d[^)]*\)(?! Retrying)/;
export function trace(gl) {
  const src = new WeakMap(), names = new WeakMap(), state = new WeakMap(), t = { frame: 0, programs: 0, bad: [], last: '' }, raw = {}; let current = null;
  for (const f of ['shaderSource', 'attachShader', 'linkProgram', 'useProgram']) raw[f] = gl[f].bind(gl);
  gl.shaderSource = (s, text) => { src.set(s, text); raw.shaderSource(s, text); };
  gl.attachShader = (p, s) => { const m = [...(src.get(s) ?? '').matchAll(/#define SHADER_(?:TYPE|NAME) +(\S+)/g)].map((x) => x[1]); names.set(p, new Set([...(names.get(p) ?? []), ...m])); raw.attachShader(p, s); };
  gl.linkProgram = (p) => { t.programs++; state.delete(p); raw.linkProgram(p); };
  gl.useProgram = (p) => { current = p; raw.useProgram(p); };
  const usable = () => {
    if (!current) return true; const known = state.get(current); if (known !== undefined) return known;
    const name = [...(names.get(current) ?? [])].join('/') || 'ohne Namen', log = gl.getProgramInfoLog(current) || '', ok = !FAILED.test(log); state.set(current, ok); t.last = name;
    if (!ok) { t.bad.push(name); console.error(`[shader] ${name} is switched off, the Windows shader compiler rejects it:\n${log.slice(0, 1200)}`); } return ok;
  };
  for (const f of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) { const call = gl[f].bind(gl); gl[f] = (...a) => { if (usable()) call(...a); }; }
  t.tick = () => { t.frame++; };
  t.report = () => `Bild ${t.frame}, ${t.programs} Shader, zuletzt neu: ${t.last}${t.bad.length ? `, abgeschaltet: ${t.bad.join('; ')}` : ''}`;
  return t;
}
