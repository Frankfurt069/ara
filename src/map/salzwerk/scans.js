// The scanned things of the Salzwerk out of one pack (made by tools/maps/salzwerk/scans.mjs): one file of shapes and two atlases, one for the rooms and one for the yard, instead of 50 model files with three pictures each.
// All of them share a handful of materials, so that parts/optimise.js can lay them together.   const parts = await scan(ctx, 'maps/salzwerk/models/stool.glb') -> [{ geometry, material, kind }] or null (not in the pack, phone, no pack): then take the model file.
import * as THREE from 'three';
import { ktx2Loader, trim } from '../../core/compressed.js';
const DIR = 'maps/salzwerk/scans/', packs = new WeakMap();
async function open(ctx) {
  const base = import.meta.env?.BASE_URL ?? './', read = ctx.assets.read ?? (async (u) => { const r = await fetch(base + u); if (!r.ok || /text\/html/.test(r.headers.get('content-type') ?? '')) throw new Error(`not found: ${u}`); return r.arrayBuffer(); });
  const edge = (ctx.assets.library?.tier?.textureSize ?? 2048) >= 2048 ? 4096 : 2048, picture = ctx.assets.packed ?? (async (u, size) => trim(await ktx2Loader(ctx.renderer).loadAsync(base + u), size));
  const [list, bin, ...pics] = await Promise.all([read(`${DIR}scans.json`).then((b) => JSON.parse(new TextDecoder().decode(b))), read(`${DIR}scans.bin`), ...['in', 'out'].flatMap((a) => ['color', 'normal', 'orm'].map((m) => picture(`${DIR}${a}.${m}.ktx2`, m === 'orm' ? edge / 2 : edge)))]);
  const aniso = Math.min(8, ctx.renderer.capabilities.getMaxAnisotropy()), sets = {}; ['in', 'out'].forEach((a, i) => { const [color, normal, orm] = pics.slice(i * 3, i * 3 + 3); color.colorSpace = THREE.SRGBColorSpace; for (const [t, m] of [[color, 'color'], [normal, 'normal'], [orm, 'orm']]) { t.name = `${DIR}${a}.${m}`; t.anisotropy = aniso; t.needsUpdate = true; if (t.isCompressedTexture) t.onUpdate = () => { for (const p of t.mipmaps) p.data = null; t.onUpdate = null; }; } sets[a] = { map: color, normalMap: normal, roughnessMap: orm, metalnessMap: orm }; }); // once on the card, nobody reads the blocks again
  return { list, bin, sets, made: new Map(), looks: new Map() };
}
/** Materials: solid (both faces), front, cut (leaves, nets: holes from the picture), glass */
function look(pack, atlas, kind) {
  const k = `${kind} ${atlas}`; if (pack.looks.has(k)) return pack.looks.get(k); const m = new THREE.MeshStandardMaterial({ ...pack.sets[atlas], roughness: 1, metalness: 1, side: kind === 'front' ? THREE.FrontSide : THREE.DoubleSide }); m.name = `scan ${k}`;
  if (kind === 'cut') m.alphaTest = 0.45; if (kind === 'glass') Object.assign(m, { transparent: true, opacity: 0.3, depthWrite: false, metalness: 0, roughness: 0.12, metalnessMap: null, roughnessMap: null, normalMap: null }); pack.looks.set(k, m); return m;
}
export async function scan(ctx, file) {
  if (ctx.mobile) return null; const kit = ctx.map.materials; if (!packs.has(kit)) packs.set(kit, open(ctx).catch((e) => { console.warn('[scans]', e?.message ?? e, '- model files instead'); return null; }));
  const pack = await packs.get(kit), e = pack?.list[file]; if (!e) return null; if (pack.made.has(file)) return pack.made.get(file);
  const parts = e.map((p) => { const q = new Uint16Array(pack.bin, p.pos, p.n * 4), pos = new Float32Array(p.n * 3), g = new THREE.BufferGeometry(); for (let i = 0; i < p.n; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = (q[i * 4 + k] / 65535) * p.size + p.lo[k];
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(pack.bin, p.nor, p.n * 4), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(pack.bin, p.uv, p.n * 2), 2, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(pack.bin, p.idx, p.i), 1)); return { geometry: g, material: look(pack, p.atlas, p.kind), kind: p.kind }; });
  pack.made.set(file, parts); return parts;
}
