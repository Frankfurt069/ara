// Air of the brine hall: sun beams through gates, windows and broken skylights. Every opening throws a slanted prism of light; the part of the
// view ray inside it is computed exactly and only the drifting haze in it is sampled. No shadow map, no visible steps.
import * as THREE from 'three';
import { Effect, EffectAttribute, BlendFunction } from 'postprocessing';
const MAX = 10;
const FRAG = /* glsl */`
uniform mat4 airInverse; uniform vec3 airEye, airSun, airColor, airBox0, airBox1; uniform vec4 airU[AIR_MAX], airV[AIR_MAX], airW[AIR_MAX]; uniform vec4 airSoft[AIR_MAX];
uniform vec4 airGate; uniform float airShade; uniform int airCount; uniform float airTime, airDensity, airMist, airReversed;
float airHash(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float airNoise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(airHash(i), airHash(i + vec3(1,0,0)), f.x), mix(airHash(i + vec3(0,1,0)), airHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(airHash(i + vec3(0,0,1)), airHash(i + vec3(1,0,1)), f.x), mix(airHash(i + vec3(0,1,1)), airHash(i + vec3(1,1,1)), f.x), f.y), f.z); }
float airHaze(vec3 p){ vec3 w = vec3(airTime * .11, -airTime * .05, airTime * .07);
  float n = airNoise(p * .9 + w) * .62 + airNoise(p * 2.6 + w * 2.3 + 4.) * .38; return smoothstep(.18, .86, n) * (.75 + 1.1 * exp(-max(p.y, 0.) * 1.1)); }
void slab(float o, float d, float lo, float hi, inout float a, inout float b){
  float inv = 1. / (abs(d) < 1e-5 ? 1e-5 : d), t0 = (lo - o) * inv, t1 = (hi - o) * inv; a = max(a, min(t0, t1)); b = min(b, max(t0, t1)); }
void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor){
  float z = airReversed > .5 ? depth : depth * 2. - 1.; vec4 h = airInverse * vec4(uv * 2. - 1., z, 1.); vec3 ray = h.xyz / h.w - airEye; float far = min(length(ray), 70.); ray = normalize(ray);
  float a0 = 0., b0 = far; slab(airEye.x, ray.x, airBox0.x, airBox1.x, a0, b0); slab(airEye.y, ray.y, airBox0.y, airBox1.y, a0, b0); slab(airEye.z, ray.z, airBox0.z, airBox1.z, a0, b0);
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), sum = 0., lit = 0.;
  vec3 P = airEye + ray * far; vec4 Q = vec4(P, 1.);
  // No break, continue or return in here: Microsoft's shader compiler can reject early exits, and that ends the whole 3D context.
  for (int i = 0; i < AIR_MAX; i++) {
    float on = step(float(i) + .5, float(airCount)); float a = a0, b = b0; vec4 U = airU[i], V = airV[i], W = airW[i]; vec2 in2 = smoothstep(vec2(-.02), vec2(.06), 1. - abs(vec2(dot(U, Q), dot(V, Q)))); lit = max(lit, in2.x * in2.y * on);
    slab(dot(U.xyz, airEye) + U.w, dot(U.xyz, ray), -1., 1., a, b); slab(dot(V.xyz, airEye) + V.w, dot(V.xyz, ray), -1., 1., a, b);
    float len = max(b - a, 0.) * on, part = 0.; a = clamp(a, 0., far); // a missed opening gives a huge a, and exp() below would overflow
    for (int s = 0; s < 4; s++) { vec3 p = airEye + ray * (a + len * (float(s) + jitter) / 4.); vec4 q = vec4(p, 1.);
      vec2 e = 1. - abs(vec2(dot(U, q), dot(V, q))); float k = dot(W, q); vec2 w = max(airSoft[i].xy * (.35 + k * .16), vec2(1e-4)); vec2 g = smoothstep(vec2(0.), w, e); part += g.x * g.y * airHaze(p) * exp(-k * .045); }
    sum += part * .25 * len;
  }
  // Daylight reaches the room mostly through the gate, so surfaces fall off into the dark with their distance to it.
  vec3 g = P - vec3(clamp(P.x, airGate.x, airGate.y), clamp(P.y, 0., airGate.z), airGate.w); vec3 in3 = step(airBox0, P) * step(P, airBox1 - vec3(.1, 0., .1));
  float dim = 1. - airShade * in3.x * in3.y * in3.z * (1. - lit) * (1. - 1. / (1. + dot(g, g) * .13));
  float c = dot(ray, airSun), phase = .16 + .84 * pow(max(0., (1. + c) * .5), 6.); float mist = max(0., b0 - a0);
  vec3 col = inputColor.rgb * dim * exp(-(sum * airDensity * .35 + mist * airMist)) + airColor * (sum * airDensity * phase + mist * airMist * .22);
  outputColor = vec4(col, inputColor.a);
}`;
/** openings: [{ axis: 'x'|'z'|'y', at, a0, a1, b0, b1 }]; wall along x: a = x, b = y; wall along z: a = z, b = y; roof ('y'): a = x, b = z. sun: direction to the sun. */
function planes(o, sun) {
  const n = o.axis === 'x' ? 'z' : o.axis === 'z' ? 'x' : 'y', [a, b] = o.axis === 'x' ? ['x', 'y'] : o.axis === 'z' ? ['z', 'y'] : ['x', 'z'], inv = 1 / sun[n], half = [(o.a1 - o.a0) / 2, (o.b1 - o.b0) / 2];
  const row = (axis, lo, hi) => { const v = { x: 0, y: 0, z: 0 }, s = 2 / (hi - lo); v[axis] += s; v[n] -= sun[axis] * inv * s; return new THREE.Vector4(v.x, v.y, v.z, s * (sun[axis] * inv * o.at - (lo + hi) / 2)); };
  const w = { x: 0, y: 0, z: 0 }; w[n] = -inv; return { u: row(a, o.a0, o.a1), v: row(b, o.b0, o.b1), w: new THREE.Vector4(w.x, w.y, w.z, o.at * inv), soft: new THREE.Vector4(0.16 / half[0], 0.16 / half[1], 0, 0) };
}
export class AirEffect extends Effect {
  constructor(camera) {
    const fill = () => Array.from({ length: MAX }, () => new THREE.Vector4()), u = (v) => new THREE.Uniform(v);
    super('AraMenuAir', FRAG, { blendFunction: BlendFunction.NORMAL, attributes: EffectAttribute.DEPTH, defines: new Map([['AIR_MAX', String(MAX)]]), uniforms: new Map([
      ['airInverse', u(new THREE.Matrix4())], ['airEye', u(new THREE.Vector3())], ['airSun', u(new THREE.Vector3(0, 1, 0))], ['airColor', u(new THREE.Color(1, 0.8, 0.56).multiplyScalar(2.6))], ['airBox0', u(new THREE.Vector3())], ['airBox1', u(new THREE.Vector3())],
      ['airU', u(fill())], ['airV', u(fill())], ['airW', u(fill())], ['airSoft', u(fill())], ['airCount', u(0)], ['airTime', u(0)], ['airDensity', u(0.16)], ['airMist', u(0.006)], ['airReversed', u(0)], ['airGate', u(new THREE.Vector4())], ['airShade', u(0)]]) });
    this.cam = camera; this.m = new THREE.Matrix4();
  }
  set(name, value) { this.uniforms.get(name).value = value; }
  /** box: [min, max] of the room the light falls into */
  build(openings, sun, box) {
    const g = (n) => this.uniforms.get(n).value; let i = 0;
    for (const o of openings) { const n = o.axis === 'x' ? 'z' : o.axis === 'z' ? 'x' : 'y'; if (i >= MAX || Math.abs(sun[n]) < 0.05) continue; const p = planes(o, sun); g('airU')[i].copy(p.u); g('airV')[i].copy(p.v); g('airW')[i].copy(p.w); g('airSoft')[i].copy(p.soft); i++; }
    this.set('airCount', i); g('airSun').copy(sun); g('airBox0').fromArray(box[0]); g('airBox1').fromArray(box[1]);
  }
  update(renderer, buffer, dt) {
    const g = (n) => this.uniforms.get(n).value, c = this.cam; this.m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).invert(); g('airInverse').copy(this.m); g('airEye').setFromMatrixPosition(c.matrixWorld);
    this.set('airReversed', renderer.state.buffers.depth.getReversed?.() ? 1 : 0); this.set('airTime', g('airTime') + dt);
  }
}

/** Dust that lights up where it drifts through the beam of one opening. */
export function createDust(o, sun, box, count = 700) {
  const p = planes(o, sun), pos = new Float32Array(count * 3), seed = new Float32Array(count * 2); let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < count; i++) { for (let k = 0; k < 3; k++) pos[i * 3 + k] = rnd(); seed[i * 2] = rnd(); seed[i * 2 + 1] = rnd(); }
  // Quads instead of gl.POINTS, which Direct3D 11 has to imitate with a geometry shader.
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('place', new THREE.InstancedBufferAttribute(pos, 3)); g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 2)); g.instanceCount = count;
  const size = new THREE.Vector3().subVectors(new THREE.Vector3(...box[1]), new THREE.Vector3(...box[0]));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
    uniforms: { uTime: { value: 0 }, uMin: { value: new THREE.Vector3(...box[0]) }, uSize: { value: size }, uU: { value: p.u }, uV: { value: p.v }, uH: { value: 1080 }, uAspect: { value: 16 / 9 }, uColor: { value: new THREE.Color(1, 0.82, 0.6).multiplyScalar(5) } },
    vertexShader: /* glsl */`attribute vec2 seed; attribute vec3 place; varying vec2 vP; uniform float uTime, uH, uAspect; uniform vec3 uMin, uSize; uniform vec4 uU, uV; varying float vA;
void main(){ float s = seed.x * 6.283; vec3 q = place * uSize + vec3(sin(uTime * .13 + s) * .5 + uTime * .035, sin(uTime * .21 + s * 2.) * .22 - uTime * (.012 + seed.y * .02), cos(uTime * .17 + s) * .4);
  q = uMin + mod(q, uSize); vec4 h = vec4(q, 1.); vec2 e = 1. - abs(vec2(dot(uU, h), dot(uV, h))); float lit = smoothstep(0., .1, e.x) * smoothstep(0., .1, e.y);
  vec4 mv = viewMatrix * h; float d = -mv.z, px = (.0022 + seed.y * .0034) * uH * projectionMatrix[1][1] * .5 / max(d, .1); gl_Position = projectionMatrix * mv;
  float grow = max(px, 1.6 * uH / 1080.); vA = lit * min(1., px * px / (grow * grow)) * (.55 + .45 * sin(uTime * (.8 + seed.y) + s * 3.)) * smoothstep(.5, 1.6, d); vP = position.xy; gl_Position.xy += position.xy * grow / vec2(uH * uAspect, uH) * gl_Position.w; }`,
    fragmentShader: 'uniform vec3 uColor; varying float vA; varying vec2 vP; void main(){ float d = length(vP); float a = (1. - smoothstep(.1, 1., d)) * vA; if (a < .004) discard; gl_FragColor = vec4(uColor * a, a); }' });
  const points = new THREE.Mesh(g, m); points.frustumCulled = false; points.name = 'menu dust'; return points;
}
