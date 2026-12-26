import * as THREE from 'three';
import { rnd, pick, basis } from './random.js';
// Lit, shadowed decals as instanced quads: one draw call per decal sheet. The material is in the opaque queue on purpose
// (transparent = false with custom blending): a transparent material in ctx.scene makes N8AO draw the whole scene again.
const T = new THREE.Vector3(), B = new THREE.Vector3(), M = new THREE.Matrix4(), P = new THREE.Vector3(), R = new THREE.Vector3(), BACK = new THREE.Vector3(), CLIP = new Float32Array(4);
class DecalPool {
  constructor(ctx, sheet, textures, capacity, uniforms) {
    this.sheet = sheet; this.capacity = capacity; this.head = 0; this.used = 0; this.until = 0;
    const g = new THREE.PlaneGeometry(1, 1), attr = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.info = attr('aInfo'); this.clip = attr('aClip'); // info: cell + rotation / 2 pi, birth, life, heat | clip: left, right, bottom, top in -0.5..0.5
    const m = new THREE.MeshStandardMaterial({ map: textures.color, normalMap: textures.normal ?? null, roughnessMap: textures.orm ?? null, metalnessMap: textures.orm ?? null, roughness: textures.orm ? 1 : 0.85, metalness: textures.orm ? 1 : 0, transparent: false, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    m.name = `fx-decal:${sheet.name}`; if (textures.normal) m.normalScale.set(1, -1).multiplyScalar(sheet.normalScale ?? 1);
    m.onBeforeCompile = (s) => {
      s.uniforms.uTime = uniforms.uTime; s.uniforms.uGrid = { value: new THREE.Vector2(sheet.cols, sheet.rows) };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aInfo, aClip; uniform vec2 uGrid; uniform float uTime; varying float vFade, vHot; varying vec2 vCell;')
        .replace('#include <uv_vertex>', `vec2 dq = clamp(position.xy, aClip.xz, aClip.yw); float dn = floor(aInfo.x), dr = fract(aInfo.x) * 6.2831853, dC = cos(dr), dS = sin(dr); vCell = mat2(dC, -dS, dS, dC) * dq;
vec2 dc = vec2(mod(dn, uGrid.x), floor(dn / uGrid.x)), duv = (dc + vec2(vCell.x + .5, .5 - vCell.y)) / uGrid;
float dAge = uTime - aInfo.y; vFade = dAge < 0. || dAge > aInfo.z ? 0. : 1. - smoothstep(aInfo.z * .9, aInfo.z, dAge); vHot = aInfo.w * exp(-dAge * 2.2);
#ifdef USE_MAP
vMapUv = duv;
#endif
#ifdef USE_NORMALMAP
vNormalMapUv = duv;
#endif
#ifdef USE_ROUGHNESSMAP
vRoughnessMapUv = duv;
#endif
#ifdef USE_METALNESSMAP
vMetalnessMapUv = duv;
#endif`).replace('#include <begin_vertex>', 'vec3 transformed = vec3(dq, 0.); if (vFade <= 0.) transformed = vec3(0.);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFade, vHot; varying vec2 vCell;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= vFade; if (max(abs(vCell.x), abs(vCell.y)) > .496 || diffuseColor.a < .004) discard;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (vHot > .01) totalEmissiveRadiance += vec3(1., .22, .03) * vHot * 6. * smoothstep(.35, 1., diffuseColor.a) * (1. - smoothstep(0., .25, dot(diffuseColor.rgb, vec3(.333))));'); // the dark centre glows after a hit on metal
    };
    m.customProgramCacheKey = () => 'fx-decal';
    const mesh = (this.mesh = new THREE.InstancedMesh(g, m, capacity)); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.count = 0; mesh.visible = false; mesh.renderOrder = 50; mesh.name = m.name; mesh.userData.treatAsOpaque = true; mesh.raycast = () => {}; ctx.scene.add(mesh);
    this.attributes = [mesh.instanceMatrix, this.info, this.clip]; this.slots = [{ start: 0, count: 0 }, { start: 0, count: 0 }, { start: 0, count: 0 }]; this.from = -1; this.to = 0;
  }
  add(cell, matrix, clip, time, life, heat) {
    const i = this.head; this.head = (i + 1) % this.capacity; this.used = Math.max(this.used, i + 1); this.until = Math.max(this.until, time + life);
    this.mesh.setMatrixAt(i, matrix); this.info.setXYZW(i, cell, time, life, heat); this.clip.array.set(clip, i * 4);
    if (this.from < 0) { this.from = i; this.to = i + 1; } else { this.from = Math.min(this.from, i); this.to = Math.max(this.to, i + 1); }
  }
  sync(time) {
    if (!this.ready) { this.ready = true; this.mesh.count = 0; this.mesh.visible = true; return; } // visible for one frame without a quad: compiles the shader before play starts
    const live = this.until > time; this.mesh.visible = live; if (!live) { this.used = this.head = 0; this.from = -1; return; } this.mesh.count = this.used; if (this.from < 0) return;
    for (let j = 0; j < 3; j++) { const a = this.attributes[j], s = this.slots[j]; s.start = this.from * a.itemSize; s.count = (this.to - this.from) * a.itemSize; a.updateRanges.length = 0; a.updateRanges.push(s); a.needsUpdate = true; } this.from = -1;
  }
}
export class Decals {
  constructor(ctx, core) { this.ctx = ctx; this.core = core; this.kinds = new Map(); this.pools = []; const sheets = core.sheets.ofKind('decal').sort((a, b) => b.name.startsWith('base_') - a.name.startsWith('base_')); for (const s of sheets) this.use(s); }
  use(sheet) { const pool = new DecalPool(this.ctx, sheet, this.core.sheets.textures(sheet), this.core.tier.decals, this.core.uniforms); this.pools.push(pool); for (const [k, cells] of Object.entries(sheet.kinds ?? {})) this.kinds.set(k, { pool, cells, size: sheet.sizes?.[k] ?? [0.1, 0.14] }); } // later sheets replace the base_ ones
  has(kind) { return this.kinds.has(kind); }
  /** size in metres (a number, or chosen from the sheet's range), rotation in radians, life in seconds, heat 0..1 glows for a moment. */
  add(point, normal, kind, size = 0, rotation = rnd() * 6.2832, life = 45, heat = 0) {
    const k = this.kinds.get(kind) ?? this.kinds.get('bullet_concrete'); if (!k) return; if (!size) size = k.size[0] + (k.size[1] - k.size[0]) * rnd();
    basis(normal, T, B); // the quad stays level so that fit() can cut it along a wall edge; the picture turns inside it
    CLIP[0] = CLIP[2] = -0.5; CLIP[1] = CLIP[3] = 0.5; if (this.core.tier.fitDecals && size > 0.05) this.fit(point, normal, size);
    P.copy(point).addScaledVector(normal, 0.0015 + 0.0015 * rnd()); M.makeBasis(R.copy(T).multiplyScalar(size), BACK.copy(B).multiplyScalar(size), normal).setPosition(P);
    k.pool.add(pick(k.cells) + ((((rotation / 6.2831853) % 1) + 1) % 1) * 0.999, M, CLIP, this.core.uniforms.uTime.value, life, heat);
  }
  /** Cuts the decal where the wall ends, so that it does not hang over an edge. */
  fit(point, normal, size) {
    const w = this.ctx.world; if (!w?.raycast) return; BACK.copy(normal).negate();
    const solid = (axis, d) => { P.copy(point).addScaledVector(axis, d * size).addScaledVector(normal, 0.05); const h = w.raycast(P, BACK, 0.09); return !!h && h.normal.dot(normal) > 0.8; };
    for (let i = 0; i < 4; i++) { const axis = i < 2 ? T : B, sign = i % 2 ? 1 : -1; if (solid(axis, 0.42 * sign)) continue; let lo = 0, hi = 0.42; for (let j = 0; j < 4; j++) { const m = (lo + hi) / 2; if (solid(axis, m * sign)) lo = m; else hi = m; } CLIP[i] = lo * sign; }
  }
  sync(time) { for (const p of this.pools) p.sync(time); }
  clear() { for (const p of this.pools) p.until = -1; }
}
