// Which materials can be drawn together. Two materials that differ in colour, roughness, metalness, rust or years in the weather only become one:
// those values go into the vertices (color, aPack). Everything else about the material stays, its shader included, so the picture is the same.
import * as THREE from 'three';
import { RANGE } from './lay.js';
const BARE = new THREE.Material().customProgramCacheKey(), LIGHT = /^(tRoom|uRoom|tProbe)/, FOLD = { uRust: 2, uGrey: 2 }, PICTURES = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'alphaMap', 'emissiveMap'], glows = (m) => m.emissive && m.emissiveIntensity > 0 && m.emissive.r + m.emissive.g + m.emissive.b > 0 && !m.emissiveMap;
export const BRIGHT = 8; // what color holds of a lamp is an eighth of its light
const text = (v) => (v?.isTexture ? v.uuid : v?.isColor ? v.getHexString() : v?.toArray ? v.toArray().map((x) => +(+x).toFixed(5)).join() : Array.isArray(v) || ArrayBuffer.isView(v) ? Array.from(v, text).join('/') : v && typeof v === 'object' ? '' : String(v));
/** The uniforms a material brings along, asked for without a shader. */
function extras(m) { const s = { uniforms: {}, vertexShader: '', fragmentShader: '' }; try { m.onBeforeCompile?.(s, null); } catch { return null; } return Object.fromEntries(Object.entries(s.uniforms).map(([k, u]) => [k, u?.value])); }
export function families() {
  const known = new Map(), all = new Map();
  /** { family, color: [r, g, b], pack: [roughness, metalness, rust or grey, scratches], alpha } */
  return Object.assign((m) => {
    if (known.has(m)) return known.get(m); let e; const own = extras(m), plain = m.isMeshStandardMaterial && !m.isMeshPhysicalMaterial && own && !PICTURES.some((k) => m[k]) && !m.vertexColors && !m.transparent && !m.polygonOffset && m.side === THREE.FrontSide && m.customProgramCacheKey().startsWith(BARE) && !Object.keys(own).some((k) => !LIGHT.test(k));
    const pictures = PICTURES.map((k) => m[k]?.uuid ?? '-').join(), lamp = glows(m) && plain, enamel = /^(kontor-enamels|hallenbad-worn)/.test(m.customProgramCacheKey()), rest = Object.entries(own ?? { m: m.uuid }).filter(([k]) => !(k in FOLD)).map(([k, v]) => `${k}=${text(v)}`).join();
    const strip = m.name === 'koPalette', key = !m.isMeshStandardMaterial ? m.uuid : strip || (plain && !lamp) ? 'flat' : lamp ? 'lamp' : [m.type, m.side, m.transparent, m.opacity, m.alphaTest, m.depthWrite, m.polygonOffset && m.polygonOffsetFactor, text(m.normalScale), m.envMapIntensity, m.aoMapIntensity, glows(m) ? text(m.emissive) + m.emissiveIntensity : '', pictures, enamel ? '' : m.vertexColors, enamel ? 'enamel' : m.customProgramCacheKey(), JSON.stringify(m.defines ?? {}), rest].join('|');
    if (!all.has(key)) all.set(key, { key, name: strip || key === 'flat' ? 'flat' : lamp ? 'lamp' : m.name, list: [], lamp, enamel, flat: key === 'flat', material: null, folded: false });
    const family = all.get(key); family.list.push(m); const c = lamp ? m.emissive.clone().multiplyScalar(m.emissiveIntensity / BRIGHT) : m.color ?? new THREE.Color(1, 1, 1), worn = /^kontor-enamels/.test(m.customProgramCacheKey()), metal = own?.uRust?.isVector4; if (metal) family.metal = true;
    e = { family, color: [c.r, c.g, c.b], pack: [m.roughness ?? 1, m.metalness ?? 0, ...(metal ? [own.uRust.x, own.uRust.y] : [own?.uRust ?? own?.uGrey ?? 0, worn ? 0.24 : 0.9])], alpha: metal ? own.uRust.z : 1, strip: strip && { color: m.map.image.data, orm: m.roughnessMap.image.data, n: m.map.image.width } }; known.set(m, e); return e;
  }, { all });
}
/** After all materials were asked: the material of a family. One that stands alone keeps its own. */
export function settle(family, tinted = false) {
  if (family.material) return family.material; const list = family.list, base = list.find((m) => m.name !== 'koPalette' && m.name !== 'koEnamels') ?? list[0]; family.folded = tinted || list.length > 1 || base.name === 'koPalette'; if (!family.folded) return (family.material = base);
  const m = base.clone(), before = base.onBeforeCompile, key = base.customProgramCacheKey(); m.name = `${family.name} +${list.length - 1}`; m.userData = { ...base.userData }; m.vertexColors = true; m.color.setScalar(RANGE); m.roughness = m.metalness = 1; if (family.lamp) { m.color.setRGB(0, 0, 0); m.emissive.setRGB(1, 1, 1); m.emissiveIntensity = BRIGHT * RANGE; m.roughness = 1; m.metalness = 1; }
  m.onBeforeCompile = function (s, renderer) {
    before.call(this, s, renderer); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aPack; varying vec4 vPack;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPack = aPack;');
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vPack;'); const at = f.indexOf('void main()'); let head = f.slice(0, at), main = f.slice(at);
    if (family.lamp) main = main.replace('#include <color_fragment>', '').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb;');
    else main = main.replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( diffuse * vColor.rgb, opacity );').replace('#include <color_fragment>', '').replace('#include <roughnessmap_fragment>', THREE.ShaderChunk.roughnessmap_fragment).replace('#include <metalnessmap_fragment>', THREE.ShaderChunk.metalnessmap_fragment).replace(/(?<![\w.])roughness(?!\w)/g, 'vPack.x').replace(/(?<![\w.])metalness(?!\w)/g, 'vPack.y').replace(family.metal ? /$^/ : /(?<![\w.])(uRust|uGrey)(?!\w)/g, 'vPack.z');
    if (family.metal) main = main.replace('void main() {', 'void main() {\nvec4 coatOf = vec4(vPack.z, vPack.w, vColor.a, step(vPack.y, .005));').replace(/(?<![\w.])uRust(?!\w)/g, 'coatOf');
    if (family.enamel) main = main.replace('scratch * .45);', 'scratch * vPack.w * .5);'); s.fragmentShader = head + main;
  };
  m.customProgramCacheKey = () => `${key}|packed${family.lamp ? ' lamp' : ''}${family.metal ? ' metal' : ''}${family.enamel ? ' enamel' : ''}`; return (family.material = m);
}
/** Movable things far away, laid together: what belongs to the thing (its own place, its tint) comes with the corners instead of the instance. */
export function still(base) {
  const m = base.clone(), before = base.onBeforeCompile, key = base.customProgramCacheKey(); m.name = `${base.name} far`; m.userData = { ...base.userData };
  m.onBeforeCompile = function (s, renderer) { before.call(this, s, renderer); s.vertexShader = s.vertexShader.replace('#ifdef USE_INSTANCING\nattribute vec4 aTint;', 'attribute vec3 aO; attribute vec4 aON;\n#ifndef USE_INSTANCING\nattribute vec4 aTint;').replace('vO = transformed; vON = objectNormal;\n#ifdef USE_INSTANCING', 'vO = aO; vON = aON.xyz;\n#ifndef USE_INSTANCING'); };
  m.customProgramCacheKey = () => `${key}|still`; return m;
}
