// Dust in the sun: soft beams from the six high south windows down to the deck and into the basin. One draw call of thin sheets that add light; a sheet seen from its edge fades out, so no sheet shows.
import * as THREE from 'three';
export function build(ctx, L) {
  if (ctx.mobile || typeof document === 'undefined') return { objects: [] };
  const wall = L.buildings.halle.partitions.find((w) => w.upper && w.axis === 'x' && w.at > 7), sun = ctx.map.env.sunDir, low = ctx.settings?.quality === 'low', pos = [], nor = [], uv = [], seed = [], v = new THREE.Vector3(), n = new THREE.Vector3(), H = ctx.map.random('shafts');
  const sheet = (p, q, normal, k) => { // p, q: the edge at the window; the sheet follows the sun down to the floor of deck or basin
    const end = ([x, y, z]) => { const d = (y + 0.9) / sun.y; return [x - sun.x * d, -0.9, z - sun.z * d]; }, c = [p, q, end(q), end(p)], u = [[0, 0], [0, 1], [1, 1], [1, 0]];
    for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...c[i]); nor.push(...normal); uv.push(...u[i]); seed.push(k); }
  };
  n.set(sun.z, 0, -sun.x).normalize(); const side = n.toArray(); n.crossVectors(v.set(1, 0, 0), sun).normalize(); const flat = n.toArray();
  for (const [a, c, lo, hi, kind] of wall.openings) {
    if (kind !== 'window') continue; const y0 = wall.y + lo, y1 = wall.y + hi, z = wall.at - 0.2, A = low ? 2 : 4, B = low ? 1 : 3;
    for (let i = 0; i < A; i++) { const x = a + (c - a) * (i + 0.5) / A; sheet([x, y0, z], [x, y1, z], side, H(0, 90) + 1 / A); }
    for (let i = 0; i < B; i++) { const y = y0 + (y1 - y0) * (i + 0.5) / B; sheet([a, y, z], [c, y, z], flat, H(0, 90) + 1 / B); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 1));
  const time = { value: 0 }, m = new THREE.ShaderMaterial({
    name: 'hallenbad sun beams', transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: time, uSun: { value: sun.clone() }, uGain: { value: low ? 0.075 : 0.037 } },
    vertexShader: 'attribute float seed; varying vec3 vP, vN; varying vec2 vU; varying float vS; void main(){ vP = (modelMatrix * vec4(position, 1.)).xyz; vN = normal; vU = uv; vS = seed; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }',
    fragmentShader: /* glsl */`uniform float uTime, uGain; uniform vec3 uSun; varying vec3 vP, vN; varying vec2 vU; varying float vS;
float c3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(c3(i), c3(i + vec3(1.,0.,0.)), f.x), mix(c3(i + vec3(0.,1.,0.)), c3(i + vec3(1.,1.,0.)), f.x), f.y), mix(mix(c3(i + vec3(0.,0.,1.)), c3(i + vec3(1.,0.,1.)), f.x), mix(c3(i + vec3(0.,1.,1.)), c3(i + vec3(1.,1.,1.)), f.x), f.y), f.z); }
void main(){ vec3 d = vP - cameraPosition; float far = max(length(d), 1e-3); d /= far;
  float ray = smoothstep(.18, .85, n3(vec3(vU.y * 5., vS * 3.7, 2.)) * .65 + n3(vec3(vU.y * 17., vS * 5.1, 8.)) * .35), rim = smoothstep(0., .1, vU.y) * (1. - smoothstep(.9, 1., vU.y)), run = smoothstep(0., .03, vU.x) * pow(max(1. - vU.x, 0.), .75);
  float dust = .55 + .9 * n3(vP * .7 + vec3(uTime * .05, uTime * .03, 0.)) * n3(vP * 2.3 - vec3(0., uTime * .06, uTime * .04)) * 1.6, face = abs(dot(d, vN)); face *= face;
  float scatter = .55 + 1.5 * pow(max(dot(d, uSun) * .5 + .5, 0.), 4.);
  gl_FragColor = vec4(vec3(1., .95, .86) * uGain * ray * rim * run * dust * face * scatter * (1. - smoothstep(12.4, 12.8, abs(vP.x))) * smoothstep(.3, 2.2, far) * (1. - .5 * smoothstep(8., 24., far)), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
  const mesh = new THREE.Mesh(g, m); mesh.name = 'hallenbad sun beams'; mesh.renderOrder = 6; mesh.matrixAutoUpdate = false; mesh.frustumCulled = false;
  return { objects: [mesh], update(dt) { time.value = (time.value + dt) % 2000; } };
}
