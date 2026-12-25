// Checks every shader of the production build: the rules of docs/CONTRACT.md and docs/GPU-SAFETY.md by text, then Microsoft's compiler.
//   bash tools/test/heavy.sh node tools/test/shader-check.mjs <tier>-<level>   one case, for example high-0: build (when src changed), menu, match, loadout, second match, checks
//   node tools/test/shader-check.mjs all                                       all 16 cases one after the other, each in its own heavy.sh slot, then the report
//   node tools/test/shader-check.mjs report                                    the report over all stored cases, without a browser
//   node tools/test/shader-check.mjs selftest                                  proves that every rule finds its own bad example and accepts the good one
// Options: --site <folder> check a finished build (for example docs), --no-fxc text rules only, --json <file> findings as data, --verbose also hints and library code.
// Exit code: 0 clean, 1 violation or failed case, 2 wrong call. Hints and early exits inside library code (three, postprocessing, n8ao) do not fail the check
// as long as the Microsoft compiler accepts the shader. Nothing is drawn: draw calls and texture uploads are counted and dropped, so a case takes well under a minute.
// Compiler: ARA_FXC=<folder> with `tr` (ANGLE's own GLSL to HLSL translator), `t.exe` (runs D3DCompile with ANGLE's three attempts), Microsoft's
// d3dcompiler_47_ms.dll and a wine prefix `wp`. Never commit that DLL. Without the folder the text rules still run and the report says so.
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { execFile, execFileSync, spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), SCRATCH = '/tmp/claude-0/s/922367658858/scratchpad/work', WORK = process.env.ARA_CHECK_DIR ?? `${SCRATCH}/arsenal/shader-check`;
const FXC = [process.env.ARA_FXC, `${WORK}/fxc`, `${SCRATCH}/gpu-safe/design-source`].find((d) => d && fs.existsSync(`${d}/t.exe`) && fs.existsSync(`${d}/d3dcompiler_47_ms.dll`)), TRANSLATOR = FXC && [`${FXC}/tr`, `${FXC}/b/tr`].find((f) => fs.existsSync(f));
const TIERS = ['low', 'medium', 'high', 'ultra'], LEVELS = [0, 1, 2, 3], CASES = TIERS.flatMap((t) => LEVELS.map((l) => `${t}-${l}`)), CHAIN = 4, SLOW = 4000;
const sha = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 16), json = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };

// ---------------------------------------------------------------- GLSL: preprocessor, tokens, a small parser
const uncomment = (s) => s.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/\/\/[^\n]*/g, '');
const lex = (line, l) => [...line.matchAll(/([A-Za-z_]\w*)|((?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?[uUfF]*|0[xX][\da-fA-F]+)|(\+\+|--|<<=|>>=|<<|>>|[<>=!+\-*/%&|^]=|&&|\|\||\^\^|[^\s\w])/g)].map((m) => ({ t: m[0], l, k: m[1] ? 'id' : m[2] ? 'num' : 'op' }));
/** Active code only, macros expanded. Every token knows its line in the original text. */
export function preprocess(source) {
  const lines = uncomment(source).replace(/\\\n/g, ' ').split('\n'), defs = new Map([['GL_ES', { body: lex('1', 0) }], ['__VERSION__', { body: lex('300', 0) }], ['GL_FRAGMENT_PRECISION_HIGH', { body: lex('1', 0) }]]), out = [], stack = [];
  const on = () => stack.every((s) => s.on);
  const expand = (toks, hide = new Set()) => {
    const r = [];
    for (let i = 0; i < toks.length; i++) {
      const t = toks[i], d = t.k === 'id' && !hide.has(t.t) && defs.get(t.t); if (!d) { r.push(t); continue; }
      let body = d.body; if (d.args) {
        if (toks[i + 1]?.t !== '(') { r.push(t); continue; } const args = [[]]; let n = 0, j = i + 1;
        for (; j < toks.length; j++) { const x = toks[j].t; if (x === '(' && n++ === 0) continue; if (x === ')' && --n === 0) break; if (x === ',' && n === 1) args.push([]); else args.at(-1).push(toks[j]); }
        i = j; const full = args.map((a) => expand(a, hide)); body = body.flatMap((b) => (d.args.includes(b.t) ? full[d.args.indexOf(b.t)] ?? [] : [b]));
      }
      r.push(...expand(body.map((b) => ({ ...b, l: t.l })), new Set([...hide, t.t])));
    } return r;
  };
  const test = (text, l) => {
    const e = expand(lex(text.replace(/\bdefined\s*(?:\(\s*(\w+)\s*\)|(\w+))/g, (_, a, b) => (defs.has(a ?? b) ? '1' : '0')), l)).map((t) => (t.k === 'id' ? '0' : t.t.replace(/^(\d+)[uU]$/, '$1'))).join(' ');
    if (!/^[\d\s.()<>=!+\-*/%&|^~]*$/.test(e)) return false; try { return !!Function(`return (${e || 0})`)(); } catch { return false; }
  };
  // A function-like macro may span lines, so active code is collected first and expanded at every directive.
  let pending = []; const flush = () => { out.push(...expand(pending)); pending = []; };
  lines.forEach((line, i) => {
    const l = i + 1, m = /^\s*#\s*(\w+)\s*(.*)$/.exec(line); if (!m) { if (on()) pending.push(...lex(line, l)); return; } const [, d, rest] = m; if (d === 'define' || d === 'undef') { if (!on()) return; flush(); }
    if (d === 'define') { const x = /^(\w+)(\(([^)]*)\))?\s*(.*)$/.exec(rest); if (x) defs.set(x[1], { args: x[2] ? x[3].split(',').map((s) => s.trim()).filter(Boolean) : null, body: lex(x[4], l) }); } else if (d === 'undef') defs.delete(rest.trim());
    else if (d === 'if' || d === 'ifdef' || d === 'ifndef') { const v = on() && (d === 'if' ? test(rest, l) : defs.has(rest.trim().split(/\s/)[0]) === (d === 'ifdef')); stack.push({ on: v, done: v, live: on() }); } else if (d === 'elif') { const s = stack.at(-1); s.on = !s.done && s.live && test(rest, l); s.done ||= s.on; } else if (d === 'else') { const s = stack.at(-1); s.on = !s.done && s.live; s.done = true; } else if (d === 'endif') stack.pop();
  }); flush();
  return out;
}
const VEC = /^[iub]?vec[234]$/, MAT = /^mat[234](x[234])?$/, SHADOW = /^sampler\w*Shadow$/, BASIC = /^(void|float|int|uint|bool|[iub]?vec[234]|mat[234](x[234])?|[iu]?sampler\w+)$/, SWIZZLE = /^([xyzw]{2,4}|[rgba]{2,4}|[stpq]{2,4})$/;
const BUILTIN = { gl_FragCoord: 'vec4', gl_PointCoord: 'vec2', gl_Position: 'vec4' };
const under = (t, n) => (MAT.test(t) ? `vec${n(t)}` : VEC.test(t) ? 'float' : null), rows = (t) => t[5] === 'x' ? t[6] : t[3];

/** Rules by text. stage: 'vert' | 'frag'. Returns [{ rule, line, end, text, level }]. */
export function rules(source, stage) {
  const T = preprocess(source), out = [], N = T.length, pair = new Int32Array(N).fill(-1), st = []; const add = (rule, a, text, o = {}) => out.push({ rule, line: T[a].l, end: T[Math.min(o.to ?? a, N - 1)].l, text, level: o.level ?? 'error', fn: o.fn });
  T.forEach((t, i) => { if ('([{'.includes(t.t)) st.push(i); else if (')]}'.includes(t.t)) { const o = st.pop(); if (o !== undefined) { pair[o] = i; pair[i] = o; } } });
  const structs = new Set(), fields = new Map(), consts = new Set(), globals = new Map(Object.entries(BUILTIN).map(([k, type]) => [k, { type, dims: 0 }])), fns = [];
  for (let i = 0; i < N; i++) if (T[i].t === 'struct' && T[i + 1]?.k === 'id') structs.add(T[i + 1].t);
  const isType = (t) => BASIC.test(t) || structs.has(t), dimsAt = (i) => { let n = 0; while (T[i]?.t === '[') { n++; i = pair[i] + 1; } return [n, i]; };
  for (let i = 0, depth = 0; i < N; i++) { // functions
    const t = T[i].t; if (t === '{') depth++; else if (t === '}') depth--; if (depth || !isType(t) || T[i + 1]?.k !== 'id' || T[i + 2]?.t !== '(') continue; const close = pair[i + 2]; if (T[close + 1]?.t !== '{') continue;
    fns.push({ name: T[i + 1].t, type: t, from: i, to: pair[close + 1], body: close + 1, vars: new Map(), discard: -1 }); i = close; 
  }
  const fnAt = (i) => fns.find((f) => i >= f.from && i <= f.to);
  for (let i = 0, inside = -1; i < N; i++) { // declarations
    if (T[i].t === 'struct') inside = pair[T[i + 1]?.t === '{' ? i + 1 : i + 2]; if (!isType(T[i].t) || T[i - 1]?.t === 'struct' || T[i - 1]?.t === '.') continue; let [d0, j] = dimsAt(i + 1); if (T[j]?.k !== 'id' || T[j + 1]?.t === '(') continue;
    const f = fnAt(i), where = i < inside ? fields : f ? f.vars : globals, fixed = T[i - 1]?.t === 'const' || (/^(high|medium|low)p$/.test(T[i - 1]?.t) && T[i - 2]?.t === 'const'); const type = T[i].t, param = f && i < f.body;
    if (!f || param || i < inside) { let q = i - 1; while (/^(in|out|flat|smooth|centroid|uniform|highp|mediump|lowp|const|invariant)$/.test(T[q]?.t ?? '')) q--; const words = T.slice(q + 1, i).map((x) => x.t); if (!f && words.includes('flat')) add('flat-varying', j, `flat ${type} ${T[j].t}: ${/^(int|uint|[iu]vec)/.test(type) ? 'needs the generated geometry shader of Direct3D' : 'use a plain varying, the value is the same on all corners'}`, { level: 'hint' }); }
    for (;;) { const [d, next] = dimsAt(j + 1); where.set(T[j].t, { type, dims: d0 + d }); if (fixed && !param) consts.add(T[j].t); j = next; let n = 0; for (; j < N; j++) { const x = T[j].t; if ('([{'.includes(x)) n++; else if (')]}'.includes(x)) { if (n-- === 0) break; } else if (x === ';' || (x === ',' && !n)) break; } if (param || T[j]?.t !== ',' || T[j + 1]?.k !== 'id' || isType(T[j + 1].t)) break; j++; }
  }
  const look = (i, name) => fnAt(i)?.vars.get(name) ?? globals.get(name), constant = (a, b, also) => T.slice(a, b).every((x) => x.k === 'num' || (x.k === 'op' && x.t !== '.' && x.t !== '[') || BASIC.test(x.t) || x.t === also || (consts.has(x.t) && !(fnAt(a)?.vars.has(x.t) && globals.has(x.t))));
  // end of the statement that starts at token i
  const statement = (i) => {
    const t = T[i]?.t; if (t === '{') return pair[i]; if (t === 'if') { const e = statement(pair[i + 1] + 1); return T[e + 1]?.t === 'else' ? statement(e + 2) : e; } if (t === 'for' || t === 'while' || t === 'switch') return statement(pair[i + 1] + 1);
    if (t === 'do') { const e = statement(i + 1); return pair[e + 2] + 1; } while (i < N && T[i].t !== ';') { if ('([{'.includes(T[i].t) && pair[i] > i) i = pair[i]; i++; } return i;
  };
  for (const f of fns) for (let i = f.body; i < f.to; i++) if (T[i].t === 'discard') { f.discard = i; break; }
  const loops = []; for (let i = 0; i < N; i++) {
    const t = T[i].t; if (t === 'for') loops.push({ i, body: pair[i + 1] + 1, to: statement(pair[i + 1] + 1) }); else if (t === 'do') { const to = statement(i + 1); loops.push({ i, body: i + 1, to, soft: true }); } else if (t === 'while' && !loops.some((l) => l.soft && l.to + 1 === i)) loops.push({ i, body: pair[i + 1] + 1, to: statement(pair[i + 1] + 1), soft: true });
  }
  for (const l of loops) {
    const fn = fnAt(l.i)?.name; if (l.soft) add('loop-limit', l.i, `${T[l.i].t} loop, the number of rounds is not fixed`, { fn, to: l.to });
    else { const semi = []; for (let j = l.i + 2, n = 0; j < l.body - 1; j++) { if ('(['.includes(T[j].t)) n++; else if (')]'.includes(T[j].t)) n--; else if (T[j].t === ';' && !n) semi.push(j); } const v = isType(T[l.i + 2].t) ? T[l.i + 3].t : T[l.i + 2].t; if (semi.length === 2 && !constant(semi[0] + 1, semi[1], v)) add('loop-limit', l.i, `limit "${T.slice(semi[0] + 1, semi[1]).map((x) => x.t).join(' ')}" is not a constant`, { fn, to: l.to }); }
    if (stage !== 'frag') continue;
    const inner = loops.filter((x) => x.i > l.i && x.to <= l.to), found = new Set(); for (let j = l.body; j <= l.to; j++) {
      const t = T[j].t; if (inner.some((x) => j >= x.i && j <= x.to)) continue; let hit = null;
      if (t === 'break') { let sw = false; for (let k = l.body; k < j; k++) if (T[k].t === 'switch' && statement(k) >= j) sw = true; if (!sw) hit = t; } else if (/^(continue|return|discard)$/.test(t)) hit = t; else if (T[j + 1]?.t === '(' && fns.some((f) => f.name === t && f.discard >= 0)) hit = `discard inside ${t}()`;
      if (hit && !found.has(hit)) { found.add(hit); add('loop-exit', l.i, `${hit} in line ${T[j].l}`, { fn, to: l.to }); }
    }
  }
  for (let i = 0; i < N; i++) {
    const t = T[i].t, fn = fnAt(i)?.name;
    if (t === 'if' && T[i - 1]?.t !== 'else') { let n = 0, e = statement(pair[i + 1] + 1); while (T[e + 1]?.t === 'else' && T[e + 2]?.t === 'if') { n++; e = statement(pair[e + 3] + 1); } if (n > CHAIN) add('else-if-chain', i, `${n} times "else if" in a row`, { fn, to: e }); }
    if (t === 'switch') { const n = T.slice(i, statement(i)).filter((x) => x.t === 'case').length; if (n > CHAIN + 1) add('else-if-chain', i, `switch with ${n} cases`, { fn, to: statement(i) }); }
    if (/^(texture|textureProj)(Lod|Grad|Offset|LodOffset|GradOffset)(EXT)?$/.test(t) && T[i + 1]?.t === '(') { const a = T[i + 2]; if (SHADOW.test(look(i, a.t)?.type ?? '')) add('shadow-lod', i, `${t}() on the shadow sampler ${a.t}`, { fn, always: true }); }
    if (t === 'smoothstep' && T[i + 1]?.t === '(') { const m = /^smoothstep \( (- )?([\d.eE]+) , (- )?([\d.eE]+) ,/.exec(T.slice(i, i + 8).map((x) => x.t).join(' ')); if (m) { const a = +m[2] * (m[1] ? -1 : 1), b = +m[4] * (m[3] ? -1 : 1); if (a >= b) add('smoothstep-order', i, `edges ${a}, ${b}: falling or equal edges are undefined`, { fn }); } }
    if (/^vec[234]$/.test(t) && T[i + 1]?.t === '(' && T.slice(i + 2, pair[i + 1]).some((x, k, a) => x.k === 'num' && /^\d+$/.test(x.t) && /^[,(-]?$/.test(a[k - 1]?.t ?? '') && /^,?$/.test(a[k + 1]?.t ?? '') )) add('int-literal', i, T.slice(i, pair[i + 1] + 1).map((x) => x.t).join('').slice(0, 60), { fn, level: 'hint' });
    if (t === 'gl_PointSize' && /^[+\-*/]?=$/.test(T[i + 1]?.t ?? '')) add('points', i, 'gl_PointSize is written: this material is made for gl.POINTS', { fn });
    if (t !== '[' || !fnAt(i) || i < fnAt(i).body || constant(i + 1, pair[i])) continue;
    // What is indexed here? Walk back to the start of the access, then forward through fields and indices.
    let b = i - 1; for (;;) { if (T[b].t === ']') b = pair[b] - 1; else if (T[b].t === ')') { b = pair[b] - 1; if (T[b]?.k !== 'id') { b++; break; } } else if (T[b].k === 'id' && T[b - 1]?.t === '.') b -= 2; else break; }
    let type = null, dims = 0, j = b; if (T[j].k === 'id' && T[j + 1].t === '(') { const f = fns.find((x) => x.name === T[j].t); type = f?.type ?? (BASIC.test(T[j].t) ? T[j].t : /^texture|^texelFetch/.test(T[j].t) ? 'vec4' : null); j = pair[j + 1] + 1; } else if (T[j].t === '(') { j = pair[j] + 1; type = 'vec4'; } else { const v = look(i, T[j].t); if (!v || isType(T[j].t)) continue; ({ type, dims } = v); j++; }
    while (j < i && type) { if (T[j].t === '[') { if (dims) dims--; else type = under(type, rows); j = pair[j] + 1; } else if (T[j].t === '.') { const f = T[j + 1].t, v = fields.get(f); if (SWIZZLE.test(f) && !structs.has(type)) type = `vec${f.length}`; else if (v) ({ type, dims } = v); else type = null; j += 2; } else break; }
    if (type && !dims && (VEC.test(type) || MAT.test(type))) add('variable-index', i, `${T.slice(b, pair[i] + 1).map((x) => x.t).join('')} picks ${MAT.test(type) ? 'a column' : 'a component'} of ${type}`, { fn });
  }
  return out;
}

// ---------------------------------------------------------------- whose code is it?
const flat = (s) => uncomment(s).replace(/\be\d+([A-Z])/g, (_, c) => c.toLowerCase()).replace(/\s+/g, '').replace(/\[(?:i|\d+)\]/g, '[#]'); // three writes unrolled loops out with numbers
let corpus; const code = () => (corpus ??= (() => {
    const all = (dir, ok) => fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile() && ok(e.name)).map((e) => path.join(e.parentPath, e.name)), nm = path.join(ROOT, 'node_modules'), dist = (p, d) => all(path.join(nm, p, d), (n) => /\.js$/.test(n) && !/\.min\.|\.cjs/.test(n));
    const read = (f) => { const raw = fs.readFileSync(f, 'utf8'); return { file: path.relative(ROOT, f), raw, text: flat(raw.replace(/\\n|\\t/g, '\n')) }; };
    return { own: all(path.join(ROOT, 'src'), (n) => /\.(js|glsl)$/.test(n)).map(read), lib: [...dist('n8ao', 'dist'), ...dist('postprocessing', 'build'), ...dist('three', 'src')].map(read) };
})());
function owner(source, v) {
  code(); const lines = source.split('\n'), has = (list, s) => list.find((f) => f.text.includes(s)); let best = null;
  const place = (f, text) => { const want = flat(text), at = f.raw.split('\n').findIndex((x) => flat(x).includes(want)); return { file: f.file, at: at + 1 }; };
  // The whole span first, then its first line, so that a loop header that exists twice does not decide alone.
  for (const span of [lines.slice(v.line - 1, v.end).join('\n'), lines[v.line - 1]]) { const s = flat(span); if (s.length < 6) continue; for (const [kind, list] of [['own', corpus.own], ['lib', corpus.lib]]) { const f = has(list, s); if (f) { best = { kind, ...place(f, lines[v.line - 1]) }; break; } } if (best) break; }
  return best ?? { kind: 'own', file: '?', at: 0 };
}

/** The file a nameless ShaderMaterial comes from. */
const homes = new Map(); function home(frag) { // the file that shares most of its text; code that three has as well hardly counts
  if (homes.has(frag)) return homes.get(frag); const { own, lib } = code(), three = lib.filter((f) => f.file.includes('/three/')), files = [...own, ...lib.filter((f) => !three.includes(f))], score = new Map();
  for (const l of new Set(uncomment(frag).split('\n').map(flat).filter((x) => x.length > 12))) { const common = three.some((f) => f.text.includes(l)); for (const f of files) if (f.text.includes(l)) score.set(f.file, (score.get(f.file) ?? 0) + l.length * (common ? 0.01 : 1)); }
  const best = [...score].sort((x, y) => y[1] - x[1])[0]?.[0].replace('node_modules/', '') ?? '?'; homes.set(frag, best); return best;
}
/** Files of src/ with shader code that no stored case has linked: not wired into the game yet, or only reached in a way the check does not know. */
function unreached(cases) {
  const seen = [...new Set(cases.flatMap((c) => c.programs.flatMap((p) => [p.vert, p.frag])))].map(flat);
  return code().own.filter((f) => !/\/(dev|tools|tests?)\//.test(f.file)).map((f) => [f.file, [...f.raw.matchAll(/`((?:[^`\\]|\\.)*)`/g)].map((m) => m[1]).filter((t) => /void main|gl_Position|gl_FragColor|diffuseColor|vec3 transformed/.test(t)).map((t) => t.split('\n').flatMap((l) => l.split('${')).filter((l) => !l.includes('}') || /;/.test(l)).map(flat).filter((l) => l.length > 24 && /[;=]/.test(l)))]).filter(([, chunks]) => chunks.some((ls) => ls.length) && !chunks.some((ls) => ls.some((l) => seen.some((s) => s.includes(l))))).map(([file]) => file);
}

// ---------------------------------------------------------------- Microsoft's compiler
/** Fills the placeholders of ANGLE's translator the way DynamicHLSL.cpp does. */
function wrap(s, stage) {
  const vs = stage === 'vert', head = s.split(`@@ ${vs ? 'VERTEX ATTRIBUTES' : 'PIXEL OUTPUT'}`)[0], sect = (t) => new RegExp(`// ${t}\\n([\\s\\S]*?)\\n\\n`).exec(s)?.[1] ?? '';
  const dec = (t) => [...t.matchAll(/^\s*(?:static\s+)?((?:nointerpolation|centroid|noperspective|linear)\s+)?(?:static\s+)?(\w+)\s+(\w+)((?:\[\d+\])*)\s*=/gm)].map((m) => ({ q: m[1] ?? '', t: m[2], n: m[3], a: m[4] })), put = (t, k, v) => t.split(k).join(v), va = dec(sect('Varyings')), vary = va.map((v, i) => `  ${v.q}${v.t} ${v.n}${v.a} : TEXCOORD${20 + i * 4};\n`).join('');
  if (vs) {
    const at = dec(sect('Attributes')); let si = at.map((v, i) => `  ${v.t} ${v.n}${v.a} : TEXCOORD${i * 4};\n`).join(''); if (head.includes('gl_InstanceID')) si += '  uint gl_InstanceID : SV_InstanceID;\n'; if (head.includes('gl_VertexID')) si += '  uint dx_VertexID : SV_VertexID;\n';
    const out = `struct VS_OUTPUT\n{\n  float4 dx_Position : SV_Position;\n  float4 gl_Position : TEXCOORD0;\n${vary}};\nVS_OUTPUT generateOutput(VS_INPUT input)\n{\n VS_OUTPUT output;\n output.gl_Position = gl_Position; output.dx_Position = float4(gl_Position.x, -gl_Position.y, (gl_Position.z+gl_Position.w)*0.5, gl_Position.w);\n${va.map((v) => `  output.${v.n} = ${v.n};\n`).join('')} return output;\n}\n`;
    return put(put(put(s, '@@ VERTEX ATTRIBUTES @@', `struct VS_INPUT\n{\n${si || '  uint dx_VertexID : SV_VertexID;\n'}};\n`), '@@ VERTEX OUTPUT @@', out), '@@ MAIN PROLOGUE @@', at.map((v) => `  ${v.n} = input.${v.n};\n`).join(''));
  }
  const outs = dec(/(static \w+ (?:out_)[^;]+;\s*)+/.exec(head)?.[0] ?? ''), front = head.includes('gl_FrontFacing'), coord = head.includes('gl_FragCoord'), depth = /static float gl_Depth/.test(head);
  const pro = (coord ? '  float rhw = 1.0 / input.gl_Position.w;\n  gl_FragCoord = float4(input.dx_Position.xy, input.dx_Position.z, rhw);\n' : '') + (front ? '  gl_FrontFacing = isFrontFace;\n' : '') + (head.includes('gl_PointCoord') ? '  gl_PointCoord = input.gl_Position.xy;\n' : '') + va.map((v) => `  ${v.n} = input.${v.n};\n`).join('');
  const body = outs.map((v, i) => `  ${v.t} ${v.n} : SV_TARGET${i};\n`).join('') + (depth ? '  float gl_Depth : SV_Depth;\n' : ''), copy = outs.map((v) => ` output.${v.n} = ${v.n};\n`).join('') + (depth ? ' output.gl_Depth = gl_Depth;\n' : '');
  const out = `struct PS_INPUT\n{\n  float4 dx_Position : SV_Position;\n  float4 gl_Position : TEXCOORD0;\n${vary}};\nstruct PS_OUTPUT\n{\n${body || ' float4 c : SV_TARGET0;\n'}};\nPS_OUTPUT generateOutput()\n{\n PS_OUTPUT output;\n${copy || ' output.c = float4(0,0,0,1);\n'} return output;\n}\n`;
  return put(put(put(s, '@@ PIXEL OUTPUT @@', out), '@@ PIXEL MAIN PARAMETERS @@', `PS_INPUT input${front ? ', bool isFrontFace : SV_IsFrontFace' : ''}`), '@@ MAIN PROLOGUE @@', pro);
}
// The shader that ended the 3D view on the person's PC has to fail, its corrected form has to pass. Otherwise the compiler result means nothing.
const PROBE = (call) => `#version 300 es\nprecision highp float; precision highp sampler2DShadow; uniform sampler2DShadow m; in vec3 position; out float v;\nvoid main(){ v = ${call}; gl_Position = vec4(position, 1.); }\n`;
async function compile(shaders) { // [{ id, stage, source }] -> { id: { ok, tries, instr, ms, log } }, cached by source
  const dir = `${WORK}/hlsl`, store = `${WORK}/compiled.json`, known = json(store, {}); fs.mkdirSync(dir, { recursive: true });
  const probes = [{ id: 'probe-bad', stage: 'vert', source: PROBE('textureLod(m, position, 0.)') }, { id: 'probe-good', stage: 'vert', source: PROBE('texture(m, position)') }], todo = shaders.filter((s) => !known[s.id]); if (!todo.length) return known;
  const run = (cmd, args, o) => new Promise((ok) => execFile(cmd, args, { maxBuffer: 1 << 26, ...o }, (e, out) => ok(out ?? '')));
  const batch = async (list, n) => {
    for (const s of list) fs.writeFileSync(`${dir}/${s.id}.${s.stage}`, s.source); const files = [], log = {}; const said = await run(TRANSLATOR, list.map((s) => `${dir}/${s.id}.${s.stage}`), {});
    for (const s of list) { const f = `${dir}/${s.id}.${s.stage}.hlsl`; if (!fs.existsSync(f)) { log[s.id] = { ok: false, tries: 0, log: `ANGLE's translator: ${said.split(dir).find((x) => x.includes(s.id))?.slice(0, 600) ?? 'no output'}` }; continue; } const g = `${s.id}.${s.stage === 'vert' ? 'vs' : 'ps'}.x.hlsl`; fs.writeFileSync(`${dir}/${g}`, wrap(fs.readFileSync(f, 'utf8'), s.stage)); fs.rmSync(f); files.push(g); }
    const out = await run('/usr/lib/wine/wine64', [`${FXC}/t.exe`, ...files], { cwd: dir, timeout: 80000, env: { HOME: process.env.HOME, PATH: process.env.PATH, WINEPREFIX: `${FXC}/wp`, WINEDEBUG: '-all' } });
    for (const block of out.split(/^(?=[\w-]+\.[vp]s\.x\.hlsl hr=)/m)) { const m = /^([\w-]+)\.[vp]s\.x\.hlsl hr=(\w+) wall=(\d+)ms cpu=\d+ms (.*?) ?instr=(\S+) loops=(\d+) ([\s\S]*)/.exec(block); if (m) log[m[1]] = { ok: m[2] === '00000000', tries: (m[4].match(/\[fail/g) ?? []).length + 1, ms: +m[3], instr: +m[5] || 0, log: m[7].replace(/[A-Z]:\\\S*\\x(?=\()/g, '').trim() }; }
    for (const f of fs.readdirSync(dir)) if (list.some((s) => f.startsWith(s.id)) && !(f.endsWith('.x.hlsl') && log[f.split('.')[0]]?.ok === false)) fs.rmSync(`${dir}/${f}`, { force: true }); return log;
  };
  // Three compilers side by side; the big ones are dealt out evenly. The probes travel with the first.
  todo.sort((a, b) => b.source.length - a.source.length); const lanes = [[...probes], [], []]; todo.forEach((s, i) => lanes[i % 3].push(s)); const logs = Object.assign({}, ...(await Promise.all(lanes.map(batch))));
  if (logs['probe-bad']?.ok !== false || logs['probe-good']?.ok !== true) throw new Error('The Microsoft compiler setup does not work: its two test shaders gave a wrong answer'); delete logs['probe-bad']; delete logs['probe-good'];
  const now = json(store, {}); Object.assign(now, logs); fs.writeFileSync(store, JSON.stringify(now)); return now;
}

// ---------------------------------------------------------------- one case in the browser
function newest(dir) { let n = 0; for (const e of fs.readdirSync(dir, { recursive: true, withFileTypes: true })) if (e.isFile()) n = Math.max(n, fs.statSync(path.join(e.parentPath, e.name)).mtimeMs); return n; }
async function build() {
  const out = `${WORK}/site`, stamp = `${out}/built`, need = Math.max(newest(path.join(ROOT, 'src')), fs.statSync(path.join(ROOT, 'index.html')).mtimeMs); if (+(json(stamp, 0)) >= need && fs.existsSync(`${out}/index.html`)) return out;
  const { build: make } = await import('vite'); await make({ root: ROOT, logLevel: 'error', build: { outDir: out, emptyOutDir: true, copyPublicDir: false, reportCompressedSize: false } }); fs.writeFileSync(stamp, String(need)); return out; // public/ is served from the project
}
/** Runs before the game: remembers every program, drops all drawing and uploading. The numbers are those of Direct3D 11 in Chrome. */
function spy({ settings }) {
  localStorage.clear(); localStorage.setItem('ara.settings.v1', JSON.stringify(settings)); localStorage.setItem('ara.safety.v1', '1');
  const G = WebGL2RenderingContext.prototype, src = new WeakMap(), info = new WeakMap(), all = (window.__programs = []); let cur = null; window.__phase = 'load';
  const hook = (name, f) => { const o = G[name]; G[name] = function (...a) { return f.call(this, (...x) => o.apply(this, x), a); }; };
  const LIMIT = { [G.MAX_TEXTURE_IMAGE_UNITS]: 16, [G.MAX_VERTEX_TEXTURE_IMAGE_UNITS]: 16, [G.MAX_COMBINED_TEXTURE_IMAGE_UNITS]: 32, [G.MAX_VERTEX_UNIFORM_VECTORS]: 4095, [G.MAX_FRAGMENT_UNIFORM_VECTORS]: 1024, [G.MAX_VARYING_VECTORS]: 30, [G.MAX_SAMPLES]: 8, 0x9246: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 5080 Laptop GPU (0x00002C59) Direct3D11 vs_5_0 ps_5_0, D3D11)', 0x9245: 'Google Inc. (NVIDIA)' };
  hook('getParameter', (o, a) => LIMIT[a[0]] ?? o(...a)); hook('shaderSource', (o, a) => { src.set(a[0], a[1]); return o(...a); });
  hook('attachShader', function (o, a) { const p = info.get(a[0]) ?? { modes: {}, joints: null }; info.set(a[0], p); p[this.getShaderParameter(a[1], this.SHADER_TYPE) === this.VERTEX_SHADER ? 'vert' : 'frag'] = src.get(a[1]) ?? ''; return o(...a); });
  hook('linkProgram', function (o, a) { const p = info.get(a[0]); if (p && !p.phase) { p.phase = window.__phase; p.state = window.__ARA?.state ?? 'load'; p.at = +(window.__ARA?.time ?? 0).toFixed(1); all.push(p); p.read = () => { if (p.done) return; p.done = true; p.linked = this.getProgramParameter(a[0], this.LINK_STATUS); if (!p.linked) p.log = this.getProgramInfoLog(a[0]); const n = this.getProgramParameter(a[0], this.ACTIVE_UNIFORMS) || 0; p.uniforms = []; for (let i = 0; i < n; i++) { const u = this.getActiveUniform(a[0], i); p.uniforms.push([u.name, u.size, u.type]); } }; } return o(...a); });
  hook('deleteProgram', function (o, a) { info.get(a[0])?.read?.(); return o(...a); }); hook('useProgram', (o, a) => { cur = a[0]; return o(...a); });
  const checked = new WeakSet(); for (const f of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) G[f] = function (mode) {
    const p = info.get(cur); if (!p) return; p.modes[mode] = (p.modes[mode] ?? 0) + 1; p.drawn ??= window.__phase; const vao = this.getParameter(this.VERTEX_ARRAY_BINDING); if (!vao || checked.has(vao) || !/\bskinIndex\b/.test(p.vert)) return; checked.add(vao);
    const at = this.getAttribLocation(cur, 'skinIndex'); if (at >= 0) { const t = this.getVertexAttrib(at, this.VERTEX_ATTRIB_ARRAY_TYPE); if (t !== this.FLOAT) p.joints = t; }
  };
  for (const f of ['texImage2D', 'texSubImage2D', 'texSubImage3D', 'compressedTexSubImage2D', 'compressedTexSubImage3D', 'compressedTexImage2D', 'generateMipmap']) { const o = G[f]; G[f] = function (...a) { const last = a.at(-1); if (f !== 'texImage2D' || (last && typeof last === 'object')) return; return o.apply(this, a); }; }
}
async function capture(name, site) {
  const { chromium } = createRequire(import.meta.url)(['/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright'].find((f) => fs.existsSync(f))), [quality, level] = name.split('-'), notes = [], started = Date.now(), lap = (n) => notes.push(`${n} ${((Date.now() - started) / 1000).toFixed(0)} s`);
  const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.wasm': 'application/wasm', '.svg': 'image/svg+xml' }, roots = [site, path.join(ROOT, 'public')];
  const server = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u.endsWith('/')) u += 'index.html'; const f = roots.map((d) => path.join(d, u)).find((x) => roots.some((d) => x.startsWith(d)) && fs.existsSync(x) && fs.statSync(x).isFile()); if (!f) return r.writeHead(404).end(); r.writeHead(200, { 'content-type': TYPE[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, '127.0.0.1'); await new Promise((r) => server.once('listening', r));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'] }), watchdog = setTimeout(() => browser.close(), 88000), errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 640, height: 360 } }); page.on('pageerror', (e) => errors.push(e.message.slice(0, 300)));
    await page.addInitScript(spy, { settings: { quality, dynamicResolution: false, volume: { master: 0, sfx: 0, music: 0, voice: 0 } } }); await page.goto(`http://127.0.0.1:${server.address().port}/?safe=${level}&quality=${quality}&god=1`);
    await page.waitForFunction(() => window.__ARA?.ready && __ARA.state === 'menu', null, { timeout: 60000 }); await page.evaluate(() => { window.__phase = 'menu'; window.__wait = (s) => new Promise((r) => setTimeout(r, s * 1000)); }); lap('ready'); await page.waitForTimeout(1800);
    const step = async (phase, f) => { try { await Promise.race([page.evaluate(([p]) => { window.__phase = p; }, [phase]).then(() => page.evaluate(f)), new Promise((_, no) => setTimeout(() => no(new Error('took longer than 25 s')), 25000))]); } catch (e) { errors.push(`step ${phase}: ${e.message.slice(0, 300)}`); } lap(phase); };
    await step('start', async () => { __ARA.ui.open('menu'); await __wait(0.2); const b = [...document.querySelectorAll('button')].find((x) => x.offsetParent && x.innerText.trim().startsWith('Einsatz')); if (b) b.click(); else __ARA.events.emit('ui:start', {}); for (let i = 0; i < 100 && __ARA.state !== 'playing'; i++) await __wait(0.1); if (__ARA.state !== 'playing') throw new Error('the match did not start'); });
    await step('match', async () => { // what a player can cause in a match
      const { THREE, fx, player, weapons, ai, camera, events, debug } = __ARA, V = (x, y, z) => new THREE.Vector3(x, y, z), up = V(0, 1, 0), dir = V(0, 0, -1).applyQuaternion(camera.quaternion), at = camera.position.clone().addScaledVector(dir, 4), ok = (f) => { try { f(); } catch (e) { console.warn(e); } };
      const key = (code, type) => document.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true })); await __wait(1);
      for (const s of ['concrete', 'metal', 'wood', 'brick', 'plaster', 'glass', 'sand', 'gravel', 'water', 'flesh', 'dirt', 'fabric', 'salt', 'plastic']) ok(() => fx.impact(at, up, s)); ok(() => fx.blood(at, up)); ok(() => fx.tracer(camera.position, at, 300)); await __wait(0.4);
      for (const w of Object.keys(weapons.data.WEAPONS)) ok(() => fx.muzzle(at, dir, w, {})); ok(() => fx.explosion(at, { radius: 5 })); await __wait(0.4);
      for (const c of ['Digit2', 'Digit1', 'KeyR', 'KeyV', 'KeyG', 'KeyQ', 'KeyC']) { key(c, 'keydown'); await __wait(0.15); key(c, 'keyup'); await __wait(0.4); }
      for (const b of [0, 2]) { __ARA.canvas.dispatchEvent(new MouseEvent('mousedown', { button: b, bubbles: true })); await __wait(0.7); __ARA.canvas.dispatchEvent(new MouseEvent('mouseup', { button: b, bubbles: true })); }
      for (const kind of ['frag', 'smoke']) { ok(() => events.emit('grenade:throw', { kind, pos: at, vel: V(0, 1, 0), owner: 'player' })); ok(() => events.emit('smoke', { pos: at, kind })); } for (const e of ai?.enemies ?? []) ok(() => e.damage?.(1, { weapon: 'falk7', part: 'torso', pos: at })); await __wait(1.5); ok(() => debug.killAll()); await __wait(1);
      __ARA.ui.flow?.pause?.(); await __wait(0.6); __ARA.ui.flow?.resume?.(); await __wait(0.4);
    });
    await step('later', async () => { const { debug, events, player } = __ARA; debug.round(6); await __wait(2.4); debug.killAll(); debug.round(12); await __wait(1.8); debug.god = false; try { player.damage?.(1e6, {}); } catch { /* only one more way to reach the death screen */ } await __wait(1); __ARA.mode?.quit?.(); await __wait(0.6); });
    await step('loadout', async () => { // every gun, every attachment
      __ARA.ui.open('loadout'); await __wait(0.6); for (const gun of document.querySelectorAll('button.gun')) { gun.click(); await __wait(0.25); for (const part of [...document.querySelectorAll('button.part')]) part.click(); await __wait(0.2); }
    });
    await step('again', async () => { // a second match with the changed equipment, through the sight
      __ARA.debug.god = true; __ARA.events.emit('ui:start', {}); for (let i = 0; i < 60 && __ARA.state !== 'playing'; i++) await __wait(0.1); await __wait(0.8); const press = (type) => __ARA.canvas.dispatchEvent(new MouseEvent(type, { button: 2, bubbles: true }));
      press('mousedown'); await __wait(1.2); press('mouseup'); const key = (type) => document.dispatchEvent(new KeyboardEvent(type, { code: 'Digit2', key: '2', bubbles: true })); key('keydown'); await __wait(0.2); key('keyup'); await __wait(1); press('mousedown'); await __wait(0.8); press('mouseup');
    });
    const got = await page.evaluate(() => { __programs.forEach((p) => p.read()); return { programs: __programs.map(({ read, done, ...p }) => p), errors: __ARA.errors, level: __ARA.safeLevel, quality: __ARA.settings.quality, state: __ARA.state }; }); lap('read');
    if (got.quality !== quality || got.level !== +level) errors.push(`the game ran as ${got.quality}-${got.level}`); return { name, at: new Date().toISOString(), notes, errors: [...errors, ...got.errors.map((e) => `${e.name}: ${e.message.split('\n')[0]}`)], programs: got.programs };
  } finally { clearTimeout(watchdog); await browser.close().catch(() => {}); server.close(); }
}

// ---------------------------------------------------------------- findings
const label = (p) => { const g = (k) => new RegExp(`#define ${k} +(\\S.*)`).exec(p.frag)?.[1]?.trim() ?? new RegExp(`#define ${k} +(\\S.*)`).exec(p.vert)?.[1]?.trim(); const type = g('SHADER_TYPE') ?? 'raw'; return `${type} / ${g('SHADER_NAME') ?? (/^(Raw)?Shader|raw/.test(type) ? `(no name, ${home(p.frag)})` : '(no name)')}`; };
// Why a program was not ready although one of the same name was: the lines in which it differs from the closest earlier one.
function difference(p, all) {
  const name = label(p), same = all.filter((q) => label(q) === name), before = same.length ? same : all.filter((q) => label(q).split(' /')[0] === name.split(' /')[0]); let best = null; const lines = (x) => new Set((x.vert + '\n' + x.frag).split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#define SHADER_NAME'))), mine = lines(p); for (const q of before) { const his = lines(q), d = [...mine].filter((l) => !his.has(l)), gone = [...his].filter((l) => !mine.has(l)); if (!best || d.length + gone.length < best.n) best = { n: d.length + gone.length, d, gone, q }; } if (!best) return 'nothing like it was prepared';
  if (!best.n) return 'same text as the prepared one: a renderer setting changed in between (such as shadowMap.type), or the material was replaced'; const text = [...best.d, ...best.gone].join('\n'), why = []; if (/TransferOETF/.test(text)) why.push('prepared for the canvas (sRGB), used in a render target (linear)'); if (/Light|Shadow|SHADOWMAP/.test(text)) why.push(`${why.length ? '' : `closest is ${label(best.q)}, `}prepared with other lights or shadows`); return why.join(', ') || `the closest prepared one, ${label(best.q)}, differs: ${[...best.d.slice(0, 2).map((l) => '+ ' + l), ...best.gone.slice(0, 2).map((l) => '- ' + l)].join('  ').slice(0, 200)}`;
}
const RULE = { 'loop-exit': 'early exit inside a fragment loop', 'variable-index': 'component picked by a variable index', 'else-if-chain': 'long else-if chain', points: 'gl.POINTS', 'draw-mode': 'forbidden draw mode', 'shadow-lod': 'level or gradient lookup on a shadow sampler', 'loop-limit': 'loop without a fixed limit', 'smoothstep-order': 'smoothstep edges not rising', 'joint-type': 'joint numbers are not floats', units: 'more than Direct3D 11 offers', link: 'program does not link', compiler: 'rejected by the Microsoft compiler', late: 'compiled after play started', gradient: 'texture lookup inside a loop, use textureLod', 'flat-varying': 'flat varying', 'int-literal': 'whole number in a float vector', retry: 'accepted only at a later attempt', slow: 'slow to compile', unnamed: 'material without a name' };
const parsed = new Map(); function textRules(source, stage) { const id = sha(stage + source); if (!parsed.has(id)) parsed.set(id, rules(source, stage).map((v) => ({ ...v, who: owner(source, v), code: source.split('\n')[v.line - 1].trim().slice(0, 160) }))); return parsed.get(id); }
function evaluate(cases, compiled) {
  const found = new Map(), add = (f) => { const k = [f.rule, f.where, f.where === '-' ? f.program : '', f.rule === 'late' || (f.level === 'hint' && f.where !== '-') ? '' : f.text.replace(/line \d+|[\d.]+ s\b|\[\w+\]/g, '')].join('|'), o = found.get(k); if (o) { o.cases.add(f.case); o.programs.add(f.program); } else found.set(k, { ...f, cases: new Set([f.case]), programs: new Set([f.program]) }); };
  for (const c of cases) for (const p of c.programs) {
    const program = label(p), base = { case: c.name, program }; const say = (rule, text, level = 'error', where = '-') => add({ ...base, rule, text, level, where });
    for (const stage of ['vert', 'frag']) {
      const id = sha(stage + p[stage]), r = compiled?.[id]; for (const v of textRules(p[stage], stage)) { if (v.level === 'hint' && v.who.kind === 'lib') continue; const lib = v.who.kind === 'lib', level = v.level === 'hint' ? 'hint' : lib && v.rule !== 'shadow-lod' ? 'library' : 'error'; add({ ...base, rule: v.rule, text: v.text, level, where: v.who.file === '?' ? '?' : `${v.who.file}:${v.who.at}`, code: v.code, stage, fn: v.fn }); }
      if (r && !r.ok) say('compiler', `${stage}: ${r.log.split('\n').filter((l) => /error|translator/i.test(l)).join(' ').slice(0, 400) || r.log.slice(0, 400)} [${id}]`); else if (r?.tries > 1) say('retry', `${stage}: attempt ${r.tries} [${id}]`, 'hint'); if (/X3595|X3570/.test(r?.log ?? '')) say('gradient', `${stage}: the compiler warns about texture() in a loop`, 'hint'); if (r?.ms > SLOW) say('slow', `${stage}: ${(r.ms / 1000).toFixed(1)} s, ${r.instr} instructions [${id}]`, 'hint');
    }
    if (p.linked === false) say('link', (p.log ?? '').slice(0, 300)); if (p.joints) say('joint-type', `skinIndex arrives as 0x${p.joints.toString(16)}`);
    for (const [m, n] of Object.entries({ 0: 'POINTS', 2: 'LINE_LOOP', 6: 'TRIANGLE_FAN' })) if (p.modes[m]) say('draw-mode', `drawn as gl.${n}`);
    const sampler = (t) => (t >= 0x8b5e && t <= 0x8b62) || (t >= 0x8dc1 && t <= 0x8dd8 && ![0x8dc6, 0x8dc7, 0x8dc8].includes(t)), units = (s) => (p.uniforms ?? []).filter(([n, , t]) => sampler(t) && new RegExp(`\\b${n.split(/[[.]/)[0]}\\b`).test(uncomment(p[s]))).reduce((a, [, k]) => a + k, 0); for (const s of ['vert', 'frag']) if (units(s) > 16) say('units', `${units(s)} textures in the ${s} shader, 16 are possible`);
    if (p.state === 'playing') say('late', `first linked ${p.at} s after the start; ${difference(p, c.programs.slice(0, c.programs.indexOf(p)))}`); if (/\(no name/.test(program) && !program.includes('n8ao/') && !program.includes('postprocessing/') && !program.startsWith('MeshDepth') && p.drawn) say('unnamed', 'drawn without a name', 'hint');
  }
  return [...found.values()].map((f) => ({ ...f, cases: [...f.cases], programs: [...f.programs] })).sort((a, b) => Object.keys(RULE).indexOf(a.rule) - Object.keys(RULE).indexOf(b.rule) || a.where.localeCompare(b.where));
}
function report(cases, compiled, { verbose, out, all }) {
  const list = evaluate(cases, compiled), bad = list.filter((f) => f.level === 'error'), hints = list.filter((f) => f.level === 'hint'), lib = list.filter((f) => f.level === 'library'), failed = cases.filter((c) => c.failed), shaders = new Set(cases.flatMap((c) => c.programs.flatMap((p) => [sha('vert' + p.vert), sha('frag' + p.frag)])));
  for (const c of cases) console.log(`case ${c.name}: ${c.programs.length} programs (${['load', 'menu', 'start', 'match', 'later', 'loadout', 'again'].map((p) => `${p} ${c.programs.filter((x) => x.phase === p).length}`).join(', ')})${c.notes?.length ? `, ${c.notes.at(-1)}` : ''}${c.failed ? `  FAILED: ${c.failed}` : ''}${c.errors?.length ? `\n  page: ${c.errors.slice(0, 6).join('\n  page: ')}` : ''}`);
  const show = (rows) => { let rule = ''; for (const f of rows) { if (f.rule !== rule) console.log(`\n${(rule = f.rule)} - ${RULE[f.rule]}`); console.log(`  ${f.where === '-' ? f.programs[0] : f.where}${f.fn ? ` ${f.fn}()` : ''}: ${f.text}${f.code ? `\n      ${f.code}` : ''}\n      in ${f.programs.slice(0, 4).join(', ')}${f.programs.length > 4 ? ` and ${f.programs.length - 4} more` : ''}; cases ${f.cases.join(' ')}`); } };
  show(bad); if (verbose) { console.log('\n--- hints'); show(hints); console.log('\n--- library code, allowed while the Microsoft compiler accepts it'); show(lib); }
  const cold = all ? unreached(cases) : []; if (cold.length) console.log(`\nshader code in src/ that no case above has linked (not checked):\n  ${cold.join('\n  ')}`);
  const checked = compiled ? [...shaders].filter((s) => compiled[s]) : []; console.log(`\n${shaders.size} different shaders. Microsoft compiler: ${compiled ? `${checked.length} checked, ${checked.filter((s) => !compiled[s].ok).length} rejected${checked.length < shaders.size ? `, ${shaders.size - checked.length} NOT CHECKED` : ''}` : 'NOT RUN'}. ${bad.length} violations, ${hints.length} hints, ${lib.length} places in library code.`);
  if (out) fs.writeFileSync(out, JSON.stringify(list, null, 1)); const missing = compiled && checked.length < shaders.size; const clean = !bad.length && !failed.length && !missing; console.log(clean ? 'CLEAN' : 'NOT CLEAN'); return clean ? 0 : 1;
}
const shadersOf = (c) => { const m = new Map(); for (const p of c.programs) for (const stage of ['vert', 'frag']) m.set(sha(stage + p[stage]), { id: sha(stage + p[stage]), stage, source: p[stage] }); return [...m.values()]; };

// ---------------------------------------------------------------- self-test
const F = (body, head = '') => `#version 300 es\nprecision highp float;\nuniform sampler2D t; uniform float u; uniform int k; in vec2 v; out vec4 o;\n${head}\nvoid main(){\n${body}\n}`;
const SAMPLES = [
  ['loop-exit', F('for(int i=0;i<4;i++){ if(u>float(i)) break; o+=texture(t,v); }')], ['loop-exit', F('for(int i=0;i<4;i++) if(u>1.) { o=vec4(1.); return; }')], ['loop-exit', F('for(int i=0;i<4;i++){ cut(); }', 'void cut(){ if(u<.5) discard; }')], ['loop-exit', F('STEP(4)', '#define STEP(n) for(int i=0;i<n;i++){ if(u>1.) continue; o+=vec4(.1); }')],
  [null, F('if(u<.5) discard; for(int i=0;i<4;i++){ o+=texture(t,v)*step(float(i),u); } if(u>1.) return; o*=2.;')], [null, F('#ifdef NOPE\nfor(int i=0;i<4;i++) break;\n#endif\n// for(;;) break;\no=vec4(1.);')], [null, F('for(int i=0;i<4;i++){ switch(i){ case 0: o.x=1.; break; default: o.y=1.; } }')],
  ['variable-index', F('vec3 a=vec3(u); o=vec4(a[k]);')], ['variable-index', F('mat3 m=mat3(u); o=vec4(m[k],1.);')], ['variable-index', F('o=vec4(s.c[k]);', 'struct S{ vec3 c; }; uniform S s;')], ['variable-index', F('o=vec4(l[1][k]);', 'uniform vec4 l[4];')], ['variable-index', F('o=vec4(o.xyz[k]);')], [null, F('o=l[k]*l[k].x+vec4(v[1])+vec4(m[0][2]);', 'uniform vec4 l[4]; uniform mat4 m;')], [null, F('const int A=1; o=vec4(v[A]);')],
  ['else-if-chain', F('if(u<1.) o.x=1.; else if(u<2.) o.x=2.; else if(u<3.) o.x=3.; else if(u<4.) o.x=4.; else if(u<5.) o.x=5.; else if(u<6.) o.x=6.; else o.x=7.;')], [null, F('if(u<1.) o.x=1.; else if(u<2.) o.x=2.; else o.x=3.;')], ['shadow-lod', F('o=vec4(textureLod(d,vec3(v,.5),0.));', 'uniform highp sampler2DShadow d;')], [null, F('o=vec4(texture(d,vec3(v,.5)))+textureLod(t,v,0.);', 'uniform highp sampler2DShadow d;')],
  ['loop-limit', F('for(int i=0;i<k;i++) o+=vec4(.1);')], ['loop-limit', F('int i=0; while(i<4) { i++; }')], [null, F('for(int i=0;i<N;i++) for(float a=0.;a<=3.*float(2);a+=1.) o+=vec4(.1);', '#define N 4')].slice(0, 2), ['smoothstep-order', F('o=vec4(smoothstep(.5,.1,u));')], [null, F('o=vec4(smoothstep(-.5,.1,u));')], ['points', '#version 300 es\nin vec3 p; void main(){ gl_Position=vec4(p,1.); gl_PointSize=2.; }', 'vert'],
];
async function selftest() {
  let bad = 0; for (const [want, source, stage = 'frag'] of SAMPLES) { const got = [...new Set(rules(source, stage).filter((v) => v.level === 'error').map((v) => v.rule))].join(), ok = got === (want ?? ''); if (!ok) { bad++; console.log(`FAIL want ${want ?? 'nothing'}, got ${got || 'nothing'}\n${source.split('\n').slice(3).join('\n')}`); } }
  console.log(`text rules: ${SAMPLES.length - bad} of ${SAMPLES.length} examples right`); if (FXC && !process.argv.includes('--no-fxc')) { const id = `self-${Date.now()}`, r = await compile([{ id, stage: 'vert', source: PROBE('texture(m, position)') }]); const s = json(`${WORK}/compiled.json`, {}); delete s[id]; fs.writeFileSync(`${WORK}/compiled.json`, JSON.stringify(s)); console.log(`Microsoft compiler: works, rejects the old smoke shader and accepts the corrected one (${r[id].ok})`); } else console.log('Microsoft compiler: not set up'); return bad ? 1 : 0;
}

// ---------------------------------------------------------------- command line
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), opt = (n) => { const i = args.indexOf(n); return i < 0 ? null : args.splice(i, 2)[1]; }, has = (n) => { const i = args.indexOf(n); if (i >= 0) args.splice(i, 1); return i >= 0; };
  const site = opt('--site'), out = opt('--json'), noFxc = has('--no-fxc') || !TRANSLATOR, verbose = has('--verbose'), what = args[0] ?? '', store = `${WORK}/cases`; fs.mkdirSync(store, { recursive: true }); let code = 2;
  if (what === 'selftest') code = await selftest();
  else if (what === 'report') { const cases = CASES.map((n) => json(`${store}/${n}.json`)).filter(Boolean); if (!cases.length) console.log('no stored cases'); else { console.log(`${cases.length} of ${CASES.length} cases stored`); code = Math.max(report(cases, noFxc ? null : json(`${WORK}/compiled.json`, {}), { verbose, out, all: true }), cases.length < CASES.length ? 1 : 0); } }
  else if (what === 'build') { console.log(await build()); code = 0; }
  else if (what === 'all') { // one build for all cases, so that nobody's edit changes the ground in between
    let base = site; if (!base) { const b = spawnSync('bash', [path.join(ROOT, 'tools/test/heavy.sh'), 'node', fileURLToPath(import.meta.url), 'build'], { encoding: 'utf8' }); base = b.stdout.trim().split('\n').at(-1); if (b.status) { console.log(`The build failed:\n${b.stderr.slice(-1500)}`); process.exit(1); } }
    fs.rmSync(store, { recursive: true, force: true }); fs.mkdirSync(store); const extra = ['--site', base, ...(noFxc ? ['--no-fxc'] : [])]; for (const n of CASES) { const r = spawnSync('bash', [path.join(ROOT, 'tools/test/heavy.sh'), 'node', fileURLToPath(import.meta.url), n, '--quiet', ...extra], { encoding: 'utf8' }); console.log((r.stdout || r.stderr || '').trim().split('\n').filter((l) => /^case|page:|FAILED|Error|different/.test(l)).join('\n')); } code = spawnSync('node', [fileURLToPath(import.meta.url), 'report', ...(verbose ? ['--verbose'] : []), ...(noFxc ? ['--no-fxc'] : []), ...(out ? ['--json', out] : [])], { stdio: 'inherit' }).status; }
  else if (CASES.includes(what)) {
    has('--quiet'); let c; try { c = await capture(what, site ? path.resolve(site) : await build()); } catch (e) { c = { name: what, programs: [], failed: e.message.split('\n')[0].slice(0, 300) }; } fs.writeFileSync(`${store}/${what}.json`, JSON.stringify(c));
    let compiled = null; if (!noFxc) try { compiled = await compile(shadersOf(c)); } catch (e) { c.failed ??= e.message; compiled = {}; } code = report([c], compiled, { verbose, out });
  } else console.log(`Usage: shader-check.mjs <case>|all|report|selftest   Cases: ${CASES.join(' ')}`);
  process.exit(code);
}
