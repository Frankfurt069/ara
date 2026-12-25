// Pictures of the grown plants for the distance: node impostors.mjs <workdir>. Needs cards.*.png and trees.bin.
// Writes far.color.png (albedo, coverage), far.data.png (normal xy in picture axes, openness, leaf share), far.sky.png (openness by direction) and public/vista/trees/far.json.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { openStage } from './stage.mjs'; import { raw, shrink, fill, Atlas } from './lib.mjs';
const out = process.argv[2], again = process.argv[3] !== 'none', SIZE = 2048, SS = 3, target = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../public/vista/trees/far.json');
const single = (name, row, w = 256, x0 = 0, n = 8) => Array.from({ length: n }, (_, i) => ({ name, rect: [x0 + i * w, row * 256, w, 256], turn: (i / n) * Math.PI * 2, plants: [[name, 0, 0, 1, 0]] }));
// A piece of wood: plants in a strip, [kind, x, z, scale, turn].
const grove = (name, row, kinds, seed) => Array.from({ length: 4 }, (_, i) => { let s = seed + i * 97; const r = () => (s = (s * 48271) % 2147483647) / 2147483647, plants = []; for (let k = 0; k < 16; k++) plants.push([kinds[Math.floor(r() * kinds.length)], ((k + 0.5) / 16 - 0.5) * 34 + (r() - 0.5) * 4, (k % 3) * 5 - 5 + (r() - 0.5) * 3, 0.8 + r() * 0.35, r() * 6.28]); return { name, rect: [i * 512, row * 256, 512, 256], turn: 0, plants }; });
const SHOTS = [...single('stoneA', 0), ...single('stoneB', 1), ...single('coast', 2), ...single('cypressA', 3, 128, 0), ...single('cypressB', 3, 128, 1024), ...single('olive', 4), ...single('masticA', 5), ...grove('grove', 6, ['stoneB', 'coast', 'olive', 'stoneB', 'olive', 'stoneA'], 11), ...grove('mixed', 7, ['stoneB', 'cypressA', 'olive', 'olive', 'coast', 'olive', 'cypressB', 'stoneB'], 29)];
fs.mkdirSync(out + '/far', { recursive: true });
if (again) { const s = await openStage({ out }); try {
  await s.page.evaluate(async () => {
    const { THREE } = stage, { readPlants } = await import('/src/map/vista/trees.js'), plants = readPlants(await (await fetch('/pub/vista/trees/trees.bin')).arrayBuffer()), tl = new THREE.TextureLoader(), tex = async (u, srgb, repeat) => { const t = await tl.loadAsync(u); t.flipY = false; t.anisotropy = 2; if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
    const u = { tLeaf: { value: await tex('/out/cards.color.png', true) }, tData: { value: await tex('/out/cards.data.png') }, tBark: { value: await tex('/ph/textures/pine_bark/color.jpg', true, true) }, mode: { value: 0 }, wood: { value: new THREE.Vector3(1, 1, 1) } };
    const TINT = { cypressA: [0.11, 0.17, 0.08], cypressB: [0.11, 0.17, 0.08] };
    const make = (kind) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...u, wood: { value: new THREE.Vector3(...(TINT[kind] ?? [0.62, 0.52, 0.72])) } },
      vertexShader: `attribute vec4 aSky, aSway; varying vec2 vUv; varying vec3 vN, vP, vO; varying vec2 vC; void main(){ mat3 r = mat3(modelViewMatrix); r /= length(r[0]); vN = r * normal; vO = r * aSky.xyz * 1.5875; vC = vec2(aSky.w * 1.5875, aSway.w); vUv = uv * mix(1., 16., step(.5, aSway.w)); vec4 p = modelViewMatrix * vec4(position, 1.); vP = p.xyz; gl_Position = projectionMatrix * p; }`,
      fragmentShader: `varying vec2 vUv; varying vec3 vN, vP, vO; varying vec2 vC; uniform sampler2D tLeaf, tData, tBark; uniform float mode; uniform vec3 wood;
vec3 enc(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
void main(){ float w = step(.5, vC.y); vec4 t = texture2D(tLeaf, vUv), d = texture2D(tData, vUv), b = texture2D(tBark, vUv); if (w < .5 && t.a < .36) discard;
 vec3 n = normalize(vN), px = dFdx(vP), py = dFdy(vP); vec2 sx = dFdx(vUv), sy = dFdy(vUv); vec3 a = cross(py, n), c = cross(n, px), T = a * sx.x + c * sy.x, S = a * sx.y + c * sy.y; float k = inversesqrt(max(max(dot(T, T), dot(S, S)), 1e-20)); vec2 m = (d.xy * 2. - 1.) * (1. - w); n = normalize(T * k * m.x - S * k * m.y + n * max(sqrt(max(1. - dot(m, m), 0.)), .35)); n.z = max(n.z, .05); n = normalize(n);
 float f = mix(mix(.4, 1., d.z), 1., w); vec3 col = mix(t.rgb, b.rgb * wood, w);
 gl_FragColor = vec4(mode < .5 ? enc(col) : mode < 1.5 ? vec3(1.) : mode < 2.5 ? n * .5 + .5 : mode < 3.5 ? vO * f / 1.2 * .5 + .5 : vec3(vC.x * f, d.w * (1. - w), 0.), 1.); }` });
    const mats = {}, renderer = stage.renderer;
    stage.far = async (shot, file, ss) => {
      const g = new THREE.Group(); for (const [kind, x, z, s, turn] of shot.plants) { const geo = plants[kind + '.near'], o = new THREE.Mesh(geo, (mats[kind] ??= make(kind))); o.scale.setScalar(geo.userData.size * s); o.position.set(x, 0, z); o.rotation.y = turn; g.add(o); } g.rotation.y = shot.turn;
      const px = shot.rect[2] * ss, py = shot.rect[3] * ss, dir = [0, 0.03, 1], f = stage.fit(g, dir, null, px / py); f.w *= 1.03; f.h *= 1.03; f.root[0] = 0.5 + (f.root[0] - 0.5) / 1.03; f.root[1] = 0.5 + (f.root[1] - 0.5) / 1.03;
      const scene = new THREE.Scene(); scene.add(g); const reach = 60, cam = new THREE.OrthographicCamera(-f.w / 2, f.w / 2, f.h / 2, -f.h / 2, 0, reach * 2), c = new THREE.Vector3(...f.center); cam.position.copy(c).addScaledVector(new THREE.Vector3(...dir).normalize(), reach); cam.lookAt(c); cam.updateMatrixWorld();
      // Nothing below the ground: roots end there.
      renderer.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.05)]; renderer.localClippingEnabled = false; renderer.setSize(px, py, false);
      for (const [m, name] of ['color', 'alpha', 'normal', 'sky', 'open'].entries()) { u.mode.value = m; for (const k of Object.values(mats)) k.uniforms.mode.value = m; renderer.setClearColor(0, 1); renderer.render(scene, cam); await stage.save(renderer.domElement, `${file}.${name}.png`); } return f;
    };
  });
  for (const [i, shot] of SHOTS.entries()) { const f = await s.page.evaluate(([shot, file, ss]) => stage.far(shot, file, ss), [shot, `far/${i}`, SS]); fs.writeFileSync(`${out}/far/${i}.json`, JSON.stringify(f)); }
} finally { await s.close(); } }
const color = new Atlas(SIZE, SIZE, 4), data = new Atlas(SIZE, SIZE, 4, 128), sky = new Atlas(SIZE / 2, SIZE / 2, 4, 128), cells = {};
for (const [i, shot] of SHOTS.entries()) {
  const [x, y, w, h] = shot.rect, f = `${out}/far/${i}`, cover = await raw(`${f}.alpha.png`, 0), get = async (n, k = SS) => shrink(await raw(`${f}.${n}.png`), cover, k), c = await get('color'), n = await get('normal'), o = await get('open'), k = await get('sky', SS * 2), C = fill(c), N = fill(n), O = fill(o), K = fill(k), fit = JSON.parse(fs.readFileSync(f + '.json'));
  color.put(x, y, w, h, (p) => [C[p * 3], C[p * 3 + 1], C[p * 3 + 2], p % w === 0 || p % w === w - 1 || p < w ? 0 : c.alpha[p]]); data.put(x, y, w, h, (p) => [N[p * 3], N[p * 3 + 1], O[p * 3], O[p * 3 + 1]]); sky.put(x / 2, y / 2, w / 2, h / 2, (p) => [K[p * 3], K[p * 3 + 1], K[p * 3 + 2], 255]);
  (cells[shot.name] ??= []).push({ uv: [x / SIZE, y / SIZE, (x + w) / SIZE, (y + h) / SIZE], w: +fit.w.toFixed(3), h: +fit.h.toFixed(3), root: fit.root.map((v) => +v.toFixed(4)) });
}
await color.png(`${out}/far.color.png`); await data.png(`${out}/far.data.png`); await sky.png(`${out}/far.sky.png`); fs.writeFileSync(target, JSON.stringify({ cells })); console.log(Object.entries(cells).map(([k, v]) => `${k} ${v[0].w}x${v[0].h} root ${v[0].root}`).join('\n'));
