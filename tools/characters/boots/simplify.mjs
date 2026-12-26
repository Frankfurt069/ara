// node simplify.mjs <in.json>   {base, jobs:[{n, a, t, want, out, weights}]}: thins meshes, keeps seams, returns indices into the old vertices
import fs from 'node:fs'; import { MeshoptSimplifier as S } from 'meshoptimizer'; await S.ready;
for (const j of JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))) {
  const b = (f, C) => { const x = fs.readFileSync(f); return new C(x.buffer.slice(x.byteOffset, x.byteOffset + x.byteLength)); }, idx = b(j.f + '.t', Uint32Array), pos = b(j.f + '.p', Float32Array), at = b(j.f + '.a', Float32Array), n = pos.length / 3, w = at.length / n;
  let best = idx; for (const s of [1, 0.4, 0.1]) { const [r, e] = S.simplifyWithAttributes(idx, pos, 3, at, w, j.weights.map((x) => x * s), null, j.want * 3, 0.2, ['Prune']); if (r.length < best.length) best = r; if (best.length <= j.want * 3 * 1.1) { console.log(j.f.split('/').pop(), idx.length / 3, '->', best.length / 3, 'error', e.toFixed(4)); break; } }
  fs.writeFileSync(j.f + '.o', Buffer.from(best.buffer, best.byteOffset, best.byteLength));
}
