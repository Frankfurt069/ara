// All parts of the level and how they are loaded.
// parts/<name>.js is the specialist's file, base/<name>.js the simple version that stands in while the first one is
// missing, broken or switched off. Both export build(ctx, layout) -> { objects, colliders, batches?, update?, dispose? }.
const PARTS = import.meta.glob('./parts/*.js'), BASE = import.meta.glob('./base/*.js');

// Stage 1 builds everything solid; collision and ctx.map.raycast exist afterwards. Stage 2 lies on finished surfaces.
// Stage 3 lights the result, stage 4 sees all merged meshes in ctx.map.root.
export const STAGES = [
  ['ground', 'walls', 'siedehalle', 'kristallhof', 'verladestrasse', 'kontor', 'foerderbruecke', 'pumpenhaus', 'kai', 'roofs', 'props_industrial', 'props_vehicles', 'props_cover', 'pipes_cables'],
  ['vegetation', 'decals'], ['lighting'], ['optimise'],
];

// ?base=all or ?base=walls,roofs shows the simple version; ?skip=decals leaves a part out.
const listed = (params, key, name) => { const v = params?.get?.(key); return !!v && (v === 'all' || v.split(',').includes(name)); };

const run = async (load, name, ctx, layout) => {
  const module = await load(); if (typeof module.build !== 'function') throw new Error(`${name}: build(ctx, layout) is not exported`);
  const r = (await module.build(ctx, layout)) ?? {}; for (const k of ['objects', 'colliders']) if (r[k] !== undefined && r[k] !== 'base' && !Array.isArray(r[k])) throw new Error(`${name}: ${k} must be an array`);
  for (const c of Array.isArray(r.colliders) ? r.colliders : []) if (!c?.geometry?.attributes?.position) throw new Error(`${name}: a collider has no geometry`);
  return r;
};

export async function buildPart(name, ctx, layout) {
  if (listed(ctx.params, 'skip', name)) return { name, source: 'skipped' };
  const own = PARTS[`./parts/${name}.js`], base = BASE[`./base/${name}.js`];
  if (own && !listed(ctx.params, 'base', name)) {
    try {
      const r = await run(own, name, ctx, layout);
      // colliders:'base' replaces the picture only and keeps the simple collision.
      if (r.colliders === 'base') r.colliders = base ? (await run(base, name, ctx, layout)).colliders : [];
      return { name, source: 'part', ...r };
    } catch (e) { console.error(`[map part ${name}]`, e); ctx.errors?.push({ name: `map/${name}`, message: String(e?.stack || e) }); }
  }
  if (!base) return { name, source: 'missing' };
  try { return { name, source: 'base', ...(await run(base, name, ctx, layout)) }; } catch (e) { console.error(`[map base ${name}]`, e); ctx.errors?.push({ name: `map/base/${name}`, message: String(e?.stack || e) }); return { name, source: 'failed' }; }
}
