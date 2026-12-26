// Materials of the Salzwerk (names sw...). materials(ctx) announces them; a picture is only loaded when a material is really used. Call it (or bench(ctx) from shapes.js) before building.
// Families: the layered paint and the worn enamel of the Hallenbad, the floors of core/assets/surface.js, and three small additions in surface.js next to this file.
import * as THREE from 'three';
import { weathered, vec4 } from '../maps/hallenbad/surface/shader.js';
import { worn, cardboard, sheeting } from '../maps/hallenbad/surface/sheet.js';
import { glass as wired } from '../maps/hallenbad/surface/glass.js';
import bath from '../maps/hallenbad/surface/sizes.json';
import { buildSurface } from '../../core/assets/surface.js';
import { patched, dusty, boards, dirtyGlass, crusted } from './surface.js';
import own from './sizes.json';
import packed from './packed.json';
const lin = (hex) => { const c = new THREE.Color(hex); return new THREE.Vector3(c.r, c.g, c.b); }, DIRT = lin(0x8c7a5c);
// Where a set lies: s: this map, h: Hallenbad, g: Gerbergasse, without prefix public/textures
const HOME = { s: 'maps/salzwerk/textures/', h: 'maps/hallenbad/textures/', g: 'maps/gerbergasse/textures/' }, dirOf = (set) => (set[1] === ':' ? HOME[set[0]] + set.slice(2) : `textures/${set}`) + '/';
const alley = Object.fromEntries(['boards', 'timber', 'paint', 'planks'].flatMap((s) => ['color', 'normal', 'orm'].map((k) => [`${HOME.g}${s}/${k}`, [[`${HOME.g}${s}/${k}.webp`, 1024], [`${HOME.g}${s}/${k}.2k.ktx2`, 2048]]])));

// Paint, plaster, paper that comes off, and floors inside. name: [set, metres per picture, colour of the coat, set below or null, metres, brightness below, { lost 0..1, grime 0..1, dado: [colour, height above the floor], metal }, surface]
const LAYERED = {
  swOffice: ['h:paint', 3, [1.1, 1.06, 0.94], 'h:flake', 2.4, 1.2, { lost: 0.3, grime: 0.6, dado: [0x6f8f7c, 1.3] }], swOfficeOchre: ['h:paint', 3, [1.1, 1.06, 0.94], 'h:flake', 2.4, 1.2, { lost: 0.3, grime: 0.6, dado: [0xa9854c, 1.3] }],
  swPlaster: ['h:paint', 3, [1.1, 1.07, 0.98], 'h:flake', 2.4, 1.2, { lost: 0.34, grime: 0.75 }], swWallpaper: ['s:wallpaper', 1.06, [0.95, 0.94, 0.9], 'h:flake', 2.4, 1.1, { lost: 0.27, grime: 0.6 }], swCeil: ['h:paint', 3, [1.08, 1.07, 1.02], 'h:form', 3, 1.05, { lost: 0.36, grime: 0.7 }],
  swHallWall: ['h:paint', 3, [1.05, 1.06, 1], 'h:flake', 2.4, 1.1, { lost: 0.42, grime: 1, dado: [0x3f7f7a, 1.6] }], swPanel: ['s:ceiling', 1.25, [1, 1, 1], null, 1, 1, { lost: 0, grime: 0.45 }], swConcrete: ['h:form', 3, [1.02, 1, 0.96], null, 1, 1, { lost: 0, grime: 0.8 }],
  swLino: ['s:lino', 2, [0.92, 1, 0.98], null, 1, 1, { lost: 0, grime: 0.7 }], swParquet: ['s:parquet', 3.4, [0.82, 0.88, 0.9], null, 1, 1, { lost: 0, grime: 0.6 }, 'wood'], swFloor: ['h:floor', 3, [1.2, 1.2, 1.18], null, 1, 1, { lost: 0, grime: 0.6 }],
  swChecker: ['s:checker', 0.5, [1, 1, 1], null, 1, 1, { lost: 0, grime: 0.7, metal: 0.55 }, 'metal'],
};
// Outside floors and the wet hall. name: [definition for buildSurface, addition]
const FLOORS = {
  swSlab: [{ set: 'Concrete034', tile: 3.5, color: 0x9d978a, metalness: 0, wet: 0.45, slabs: 5 }], swHallFloor: [{ set: 'Concrete047A', tile: 3, color: 0xb9b4aa, metalness: 0, wet: 0.95, slabs: 6 }, dusty], swAsphalt: [{ set: 'Asphalt031', tile: 4, color: 0x8b8984, metalness: 0, wet: 0.7 }, patched],
};
// Painted sheet metal: colour, 0 laminate .. 1 steel that rusts
const ENAMEL = { swTeal: [0x3f8783, 0.75], swOchre: [0xc48a34, 0.7], swRed: [0x98291d, 0.8], swWhite: [0xe2e0d4, 0.6], swGrey: [0x8a9088, 0.6], swGreen: [0x4f6b57, 0.6], swCream: [0xd3c6a0, 0.45], swBlack: [0x23262a, 0.35], swBlue: [0x33506b, 0.5], swPrimer: [0x74452f, 0.95] };
// Boards: made for b.board(), which lays the grain along the piece. [set, metres per picture, colour, grey 0..1 (years in the weather)]
const WOOD = { swCrate: ['Wood094', 1.2, 0xd2c8b0, 0.35], swCrateOld: ['Wood094', 1.2, 0xa9a08e, 0.85], swOak: ['Wood095', 1.6, 0x9a917c, 0.25], swVeneer: ['Wood092', 1.4, 0x8c8b7a, 0.35], swTimber: ['h:board', 1.6, 0xd8ccb8, 0.5], swPly: ['h:plywood', 1.6, 0xffffff, 0.15] };
// The picture's grain runs up (v) in these sets, sideways (u) in all others
export const UPRIGHT = new Set(['swTimber', 'swVeneer']);
const SCANS = { swJute: ['g:jute', 0.5, 0xc9ae82, 'fabric', 1], swCanvas: ['g:linen', 0.6, 0x7e8468, 'fabric', 1], swLeather: ['h:leather', 0.7, 0x3a2a22, 'fabric', 0.9], swRope: ['g:jute', 0.12, 0xb59a6b, 'fabric', 1] };
const PLAIN = {
  swSteel: [{ color: 0xaeb3b4, roughness: 0.3, metalness: 0.95 }, 'metal'], swAlu: [{ color: 0x9da3a4, roughness: 0.4, metalness: 0.85 }, 'metal'], swBrass: [{ color: 0xb08a48, roughness: 0.34, metalness: 0.9 }, 'metal'], swRubber: [{ color: 0x141617, roughness: 0.85 }, 'dirt'], swBakelite: [{ color: 0x17130f, roughness: 0.24 }, 'wood'],
  swPlastic: [{ color: 0xcfc8b2, roughness: 0.45 }, 'wood'], swPaper: [{ color: 0xe4ddca, roughness: 0.92 }, 'fabric'], swLabel: [{ color: 0xe4ddca, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, 'fabric'], swDial: [{ color: 0xece7d8, roughness: 0.5 }, 'glass'], swShadow: [{ color: 0x08090a, roughness: 1 }, 'concrete'], swFabric: [{ color: 0x5b4a33, roughness: 0.96 }, 'fabric'], swTar: [{ color: 0x0d0e0f, roughness: 0.55 }, 'concrete'],
  swLampOn: [{ color: 0xffe2b0, emissive: 0xffc070, emissiveIntensity: 4, roughness: 0.4 }, 'glass'], swTubeOn: [{ color: 0xe8f2f4, emissive: 0xdcefff, emissiveIntensity: 3, roughness: 0.4 }, 'glass'], swLampOff: [{ color: 0xc9ccc2, roughness: 0.25 }, 'glass'],
};
// Graphics memory: 2K only for the colour and the relief of surfaces that fill the picture, 1K for everything else (tools/maps/salzwerk/pack.mjs). A 2K pair costs 10.6 MB, a 1K set of three 4 MB.
const LARGE = /\/(MapRust|Concrete034|Concrete047A|Concrete048|Asphalt031|Bricks097|Bricks102|Metal055A|Metal063|Wood094|Wood095|Ground054|flake|parquet|lino|street|aggregate)\/(color|normal)\.|papers|puddles/, edgeOf = (url) => (LARGE.test(url) ? 4096 : 1024);
const done = new WeakSet();
export function materials(ctx) {
  const kit = ctx.map, { assets } = ctx, define = kit.materials.define; if (done.has(kit.materials)) return kit; done.add(kit.materials);
  if (assets.library?.manifest) { const { files } = assets.library.manifest; Object.assign(files, bath, alley, own); if (!ctx.mobile) { for (const [key, list] of Object.entries(packed)) files[key] = [...(files[key] ?? []).filter(([f]) => f !== list[0][0]), ...list]; assets.library.limit = edgeOf; } }
  const get = (set) => (url, o) => assets.texture(dirOf(set) + url.split('/').pop(), o), three = (set) => { const g = get(set), orm = g('orm.webp'); return { map: g('color.webp', { srgb: true }), normalMap: g('normal.webp'), roughnessMap: orm }; };
  const put = (name, tile, surface, make) => define(name, () => { const m = make(); m.name = name; m.userData.tile = tile; return m; }, { tile, surface });
  // Phones get the simple material of src/mobile/surface.js: colour, relief, broad shading. Uneven coats keep their mean colour.
  const phone = (name, set, tile, color, metalness = 0) => { const m = assets.hooks?.call?.('materials', 'build', name, { set, tile, metalness }, { ...assets, texture: get(set) }) ?? new THREE.MeshStandardMaterial({ map: get(set)('color.webp', { srgb: true }) }); Array.isArray(color) ? m.color.setRGB(...color) : m.color.set(color); return m; };
  // Places where the roof leaks: layout.leaks = [{ x, z, r }]. They stay wet.
  const leaks = (kit.layout?.leaks ?? []).slice(0, 12).map((l) => vec4(l.x, l.z, l.r, l.y ?? kit.layout.groundY(l.x, l.z))); while (leaks.length < 12) leaks.push(vec4(0, 0, 0.01, -99));
  for (const [name, [set, tile, coat, below, tile2, bright, o, surface = 'concrete']] of Object.entries(LAYERED)) put(name, tile, surface, () => {
    if (ctx.mobile) return phone(name, set, tile, o.dado ? coat.map((v, i) => v * (lin(o.dado[0]).toArray()[i] * 1.1 + 0.18)) : coat);
    const second = below ? three(below) : {}, [dado, height] = o.dado ?? [0, 0], d = lin(dado), m = new THREE.MeshStandardMaterial({ ...three(set), roughness: 1, metalness: o.metal ?? 0 });
    return weathered(m, 'layered', { uLeaks: leaks, uDirt: DIRT, uCoat: new THREE.Vector3(...coat), uLayer: vec4(o.lost, o.grime, tile / tile2, bright), uDado: vec4(d.x, d.y, d.z, height), ...(below && { tColor2: second.map, tNormal2: second.normalMap, tOrm2: second.roughnessMap }) }, below ? { COAT: '' } : {});
  });
  for (const [name, [def, extra]] of Object.entries(FLOORS)) put(name, def.tile, 'concrete', () => { if (ctx.mobile) return phone(name, def.set, def.tile, def.color); const m = buildSurface(name, def, assets); return extra ? extra(m) : m; });
  for (const [name, [color, rust]] of Object.entries(ENAMEL)) put(name, 1.7, 'metal', () => (ctx.mobile ? phone(name, 'h:paint', 1.7, color) : worn(new THREE.MeshStandardMaterial({ ...three('h:paint'), color, roughness: 0.6, metalness: 0 }), rust)));
  for (const [name, [set, tile, color, grey]] of Object.entries(WOOD)) put(name, tile, 'wood', () => (ctx.mobile ? phone(name, set, tile, new THREE.Color(color).lerp(new THREE.Color(0x7d8a94), 0.25 + grey * 0.35)) : boards(new THREE.MeshStandardMaterial({ ...three(set), color, roughness: 1, metalness: 0 }), grey)));
  for (const [name, [set, tile, color, surface, roughness]] of Object.entries(SCANS)) put(name, tile, surface, () => (ctx.mobile ? phone(name, set, tile, color) : new THREE.MeshStandardMaterial({ ...three(set), color, roughness, metalness: 0 })));
  for (const [name, [o, surface]] of Object.entries(PLAIN)) put(name, 1, surface, () => new THREE.MeshStandardMaterial(o));
  put('swSalt', 1.5, 'salt', () => (ctx.mobile ? phone('swSalt', 'Ground054', 1.5, [2, 2.6, 4.2]) : crusted(new THREE.MeshStandardMaterial({ ...three('Ground054'), roughness: 1, metalness: 0 }))));
  put('swCarton', 1.1, 'fabric', () => { const m = ctx.mobile ? phone('swCarton', 'h:paint', 1.1, 0xa8845a) : new THREE.MeshStandardMaterial({ ...three('h:paint'), color: 0xa8845a, metalness: 0 }); return ctx.mobile ? m : cardboard(m); });
  put('swFoil', 2.6, 'fabric', () => { const m = ctx.mobile ? phone('swFoil', 'h:paint', 2.6, 0xcfdcd6) : new THREE.MeshStandardMaterial({ ...three('h:paint'), color: 0xcfdcd6, roughness: 0.5, metalness: 0, side: THREE.DoubleSide }); return ctx.mobile ? m : sheeting(m); });
  put('swGlass', 1, 'glass', () => dirtyGlass(ctx.mobile)); put('swGlassWired', 1, 'glass', () => { const m = wired(ctx); m.emissiveIntensity *= 0.12; return m; });
  return kit;
}
/** Names by family, for the sample wall and for lists. */
export const NAMES = { layered: Object.keys(LAYERED), floors: Object.keys(FLOORS), enamel: Object.keys(ENAMEL), wood: Object.keys(WOOD), scans: Object.keys(SCANS), plain: Object.keys(PLAIN), other: ['swSalt', 'swCarton', 'swFoil', 'swGlass', 'swGlassWired', 'galvanised', 'galvanisedOld'] };
