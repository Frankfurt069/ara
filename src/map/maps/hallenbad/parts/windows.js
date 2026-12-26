// Window frames and what is left of the glass. Wired panes, blind with forty years of steam: they glow in the daylight and hide the outside; the broken ones show the sky and let the sun in sharply.
import * as THREE from 'three';
import { bench, wallsOf } from '../shapes.js';
export function build(ctx, L) {
  const b = bench(ctx), rnd = b.random('windows'), shapes = { whole: [], broken: [] };
  for (const w of wallsOf(L)) for (const [a, c, lo, hi, kind] of w.openings) {
    if (kind !== 'window') continue; const { axis, at, y, t } = w, Y = y + lo, T = y + hi, wide = c - a, tall = T - Y, inside = !w.outer && w.mat === 'tileWhite', n = Math.max(1, Math.round(wide / 1.07)), F = 0.055, off = at + (w.outer || w.upper ? 0.04 * Math.sign(at || 1) : 0), m = inside ? 'paintGrey' : 'paintWhite';
    const bar = (s0, s1, y0, y1, d = 0.035) => b.along(axis, m, s0, s1, y0, y1, off - d, off + d, { bevel: 0.006 });
    bar(a, c, Y, Y + F); bar(a, c, T - F, T); bar(a, a + F, Y + F, T - F); bar(c - F, c, Y + F, T - F);
    const rows = tall > 2 ? [Y + F, Y + tall * 0.72, T - F] : [Y + F, T - F]; if (rows.length > 2) bar(a + F, c - F, rows[1] - 0.025, rows[1] + 0.025, 0.03);
    for (let i = 1; i < n; i++) { const s = a + wide * i / n; bar(s - 0.025, s + 0.025, Y + F, T - F, 0.03); }
    for (let i = 0; i < n; i++) for (let j = 0; j + 1 < rows.length; j++) {
      const s0 = a + (i ? wide * i / n + 0.025 : F), s1 = i === n - 1 ? c - F : a + wide * (i + 1) / n - 0.025, y0 = rows[j] + (j ? 0.025 : 0), y1 = rows[j + 1] - (j + 2 < rows.length ? 0.025 : 0);
      if (!b.plain && !inside) { const g = 0.014, bead = (p, q, u, v) => b.along(axis, 'hbRubber', p, q, u, v, off - 0.012, off + 0.012, { shadow: false }); bead(s0, s1, y0, y0 + g); bead(s0, s1, y1 - g, y1); bead(s0, s0 + g, y0, y1); bead(s1 - g, s1, y0, y1); }
      const r = rnd(), state = inside ? 'shards' : r < 0.1 ? 'gone' : r < 0.27 ? 'shards' : r < 0.4 ? 'broken' : 'whole'; if (state === 'gone') continue;
      const P = (s, h, k = 0) => (axis === 'x' ? [s, h, off + k] : [off + k, h, s]), face = (list) => { for (const g of list) shapes.whole.push(g); };
      const ring = 14, edge = (k) => { const u = (k / ring) * Math.PI * 2, x = Math.cos(u), z = Math.sin(u), q = Math.max(Math.abs(x), Math.abs(z)); return [(s0 + s1) / 2 + x / q * (s1 - s0) / 2, (y0 + y1) / 2 + z / q * (y1 - y0) / 2]; };
      if (state === 'whole') face([[P(s0, y0), P(s1, y0), P(s1, y1)], [P(s0, y0), P(s1, y1), P(s0, y1)]]);
      else { // splinters from the frame towards a jagged hole
        const cx = s0 + (s1 - s0) * rnd(0.3, 0.7), cy = y0 + (y1 - y0) * rnd(0.35, 0.7), size = state === 'broken' ? 0.34 : 0.86, hole = Array.from({ length: ring }, (_, k) => { const [x, z] = edge(k), f = Math.min(0.97, size * rnd(0.55, 1.2)); return [cx + (x - cx) * f, cy + (z - cy) * f]; });
        for (let k = 0; k < ring; k++) { const q = (k + 1) % ring, [ax, ay] = edge(k), [bx, by] = edge(q); if (state === 'shards' && rnd() < 0.28) continue; const mx = (hole[k][0] + hole[q][0]) / 2, my = (hole[k][1] + hole[q][1]) / 2, corner = Math.abs(ax - bx) > 0.01 && Math.abs(ay - by) > 0.01 ? [Math.abs(ax - cx) > Math.abs(bx - cx) ? ax : bx, Math.abs(ay - cy) > Math.abs(by - cy) ? ay : by] : null;
          if (corner) face([[P(ax, ay), P(...corner), P(bx, by)]]); if (rnd() < 0.5) face([[P(ax, ay), P(bx, by), P(...hole[k])], [P(bx, by), P(...hole[q]), P(...hole[k])]]); else face([[P(ax, ay), P(bx, by), P(mx + (ax - mx) * 0.25, my + (ay - my) * 0.25)]]); }
      }
    }
  }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(shapes.whole.flat(2), 3)); geometry.computeVertexNormals(); const mesh = new THREE.Mesh(geometry, glass(ctx)); mesh.name = 'hallenbad glass'; mesh.renderOrder = 2;
  return b.done({ objects: [mesh] });
}
function glass(ctx) {
  const m = new THREE.MeshStandardMaterial({ color: 0xb9c6c4, roughness: 0.34, metalness: 0, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false, emissive: 0xcfe2ea, emissiveIntensity: 1 }); m.name = 'hallenbad glass'; if (ctx.mobile) { m.emissiveIntensity = 0.55; m.opacity = 0.8; return m; }
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWP; float g3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float gn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(g3(i), g3(i + vec3(1.,0.,0.)), f.x), mix(g3(i + vec3(0.,1.,0.)), g3(i + vec3(1.,1.,0.)), f.x), f.y), mix(mix(g3(i + vec3(0.,0.,1.)), g3(i + vec3(1.,0.,1.)), f.x), mix(g3(i + vec3(0.,1.,1.)), g3(i + vec3(1.,1.,1.)), f.x), f.y), f.z); }`)
      .replace('#include <map_fragment>', `float s = vWP.x + vWP.z, film = gn(vWP * vec3(1.1, .8, 1.1)) * .5 + gn(vec3(vWP.x * 9., vWP.y * .7, vWP.z * 9.)) * .32 + gn(vWP * 14.) * .18, blind = smoothstep(.2, .72, film);
vec2 w = abs(fract(vec2(s, vWP.y) / .025) - .5), wf = fwidth(vec2(s, vWP.y) / .025); float wire = max(1. - smoothstep(.0, .06 + wf.x, w.x), 1. - smoothstep(.0, .06 + wf.y, w.y)) * (1. - smoothstep(.25, .7, max(wf.x, wf.y)));
diffuseColor.rgb *= mix(vec3(.55, .56, .5), vec3(1.), blind) * (1. - wire * .5); diffuseColor.a = clamp(mix(.34, .9, blind) + wire * .25, 0., 1.);`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= mix(.35, 1., blind) * (1. - wire * .45);');
  };
  m.customProgramCacheKey = () => 'hallenbad-glass'; return m;
}
