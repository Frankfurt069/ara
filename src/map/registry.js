// All parts of a map and how they are loaded.
// maps/<id>/parts/<name>.js is the specialist's file, maps/<id>/base/<name>.js the simple version that stands in while the first one is
// missing, broken or switched off. Both export build(ctx, layout) -> { objects, colliders, batches?, update?, dispose? }.
// The Salzwerk is older than the folders: its files lie in src/map/parts and src/map/base.
const FILES = { ...import.meta.glob(['./maps/*/parts/*.js', './maps/*/base/*.js']), ...import.meta.glob(['./parts/*.js', './base/*.js']) };
const file = (id, folder, name) => FILES[`./maps/${id}/${folder}/${name}.js`] ?? (id === 'salzwerk' ? FILES[`./${folder}/${name}.js`] : undefined);

// Stage 1 builds everything solid; collision and ctx.map.raycast exist afterwards. Stage 2 lies on finished surfaces.
// Stage 3 lights the result, stage 4 sees all merged meshes in ctx.map.root.
export const STAGES = [
  ['ground', 'walls', 'siedehalle', 'kristallhof', 'verladestrasse', 'kontor', 'foerderbruecke', 'pumpenhaus', 'kai', 'roofs', 'props_industrial', 'props_vehicles', 'props_cover', 'pipes_cables'],
  ['vegetation', 'decals'], ['lighting'], ['optimise'],
];
/** Stages of a map: look.stages, else every file of its folders goes into stage 1, except the names that always run later. */
export function stagesOf(id, look = {}) {
  if (look.stages) return look.stages; if (id === 'salzwerk') return STAGES;
  const later = STAGES.slice(1), known = new Set(later.flat()), found = new Set();
  for (const path of Object.keys(FILES)) { const m = path.match(/^\.\/maps\/([^/]+)\/(?:parts|base)\/([^/]+)\.js$/); if (m?.[1] === id && !known.has(m[2])) found.add(m[2]); }
  return [[...found].sort(), ...later];
}

// ?base=all or ?base=walls,roofs shows the simple version; ?skip=decals leaves a part out.
const listed = (params, key, name) => { const v = params?.get?.(key); return !!v && (v === 'all' || v.split(',').includes(name)); };

const run = async (load, name, ctx, layout) => {
  const module = await load(); if (typeof module.build !== 'function') throw new Error(`${name}: build(ctx, layout) is not exported`);
  const r = (await module.build(ctx, layout)) ?? {}; for (const k of ['objects', 'colliders']) if (r[k] !== undefined && r[k] !== 'base' && !Array.isArray(r[k])) throw new Error(`${name}: ${k} must be an array`);
  for (const c of Array.isArray(r.colliders) ? r.colliders : []) if (!c?.geometry?.attributes?.position) throw new Error(`${name}: a collider has no geometry`);
  return r;
};

export async function buildPart(name, ctx, layout, id = 'salzwerk') {
  if (listed(ctx.params, 'skip', name)) return { name, source: 'skipped' };
  const own = file(id, 'parts', name), base = file(id, 'base', name);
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
