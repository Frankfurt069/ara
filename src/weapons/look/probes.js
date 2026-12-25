// Reflections that belong to the place. Some places of the level are photographed once into small HDR cube maps, prefiltered like the sky, and the
// nearest ones in sight are mixed into one cube map: the environment of the first-person scene. Every material in that scene profits, also arms.
//
// The pictures are taken one cube face per frame, first behind the loading screen if someone calls capture(), otherwise in the menu. They use the
// shaders the level needs anyway. Mixing costs 6 small draws per frame, only while the mix changes. When anything fails, the sky stays in use.
import * as THREE from 'three';
const SIZE = 256, MIX = 4, BRIGHTEST = 14; // the sun itself is cut off: it comes from the lamp of the scene, not from the reflection
const QUAD_VERT = 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = vec4(position.xy, 0., 1.); }';
// Direction of a texel for each face, as WebGL lays a cube map out. o + x * r + y * u, y counts upwards in the target.
const FACES = [[[1, 0, 0], [0, 0, -1], [0, -1, 0]], [[-1, 0, 0], [0, 0, 1], [0, -1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, 1]], [[0, -1, 0], [1, 0, 0], [0, 0, -1]], [[0, 0, 1], [1, 0, 0], [0, -1, 0]], [[0, 0, -1], [-1, 0, 0], [0, -1, 0]]];
const DIR = 'varying vec2 vP; uniform vec3 uO; uniform vec3 uR; uniform vec3 uU;';
const CUT = `${DIR} uniform samplerCube uFrom; void main(){ vec3 c = textureLod(uFrom, uO + vP.x * uR + vP.y * uU, 0.).rgb; c = clamp(c, vec3(0.), vec3(60000.)); float m = max(max(c.r, c.g), c.b); gl_FragColor = vec4(c * min(1., ${BRIGHTEST}. / max(m, .0001)), 1.); }`;
const BLEND = `${DIR} uniform samplerCube uA; uniform samplerCube uB; uniform samplerCube uC; uniform samplerCube uD; uniform vec4 uW; uniform float uLod;
void main(){ vec3 d = uO + vP.x * uR + vP.y * uU; gl_FragColor = vec4(textureLod(uA, d, uLod).rgb * uW.x + textureLod(uB, d, uLod).rgb * uW.y + textureLod(uC, d, uLod).rgb * uW.z + textureLod(uD, d, uLod).rgb * uW.w, 1.); }`;

export function createProbes(ctx, first) {
  const { renderer } = ctx, probes = [], jobs = [], v = new THREE.Vector3(), d = new THREE.Vector3(); let made = null, skyOf = null, ready = 0, dirtyFace = 6, wait = 0, failed = false, gen = null, raw = null, cut = null, planned = false, wanted = first.probes, spots = null;
  const state = { get texture() { return made ? made.texture : null; }, get count() { return ready; }, probes, capture, update, dispose, setLevel(l) { if (l.probes > wanted) { wanted = l.probes; if (planned && !failed) { planned = false; requestAnimationFrame(idle); } } }, get done() { return failed || (planned && !jobs.length); } };
  const quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false;
  const face = (name, frag, u) => new THREE.ShaderMaterial({ name, vertexShader: QUAD_VERT, fragmentShader: frag, uniforms: { uO: { value: new THREE.Vector3() }, uR: { value: new THREE.Vector3() }, uU: { value: new THREE.Vector3() }, ...u }, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  const cutter = face('look probe cut', CUT, { uFrom: { value: null } }), mixer = face('look probe mix', BLEND, { uA: { value: null }, uB: { value: null }, uC: { value: null }, uD: { value: null }, uW: { value: new THREE.Vector4() }, uLod: { value: 0 } });
  const cube = (depth) => new THREE.WebGLCubeRenderTarget(SIZE, { type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace, generateMipmaps: false, minFilter: THREE.LinearFilter, depthBuffer: depth });

  // The mix has its size from the first frame on, filled with the sky: another size would mean another shader in the middle of a match.
  function allocate() {
    const sky = ctx.scene.environment; if (!sky?.isPMREMTexture || sky === skyOf || failed) return; skyOf = sky;
    if (!made) { made = new THREE.WebGLCubeRenderTarget(SIZE, { type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace, generateMipmaps: false, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false }); for (let l = 0; SIZE >> l >= 8; l++) made.texture.mipmaps.push({ width: SIZE >> l, height: SIZE >> l }); made.texture.isPMREMTexture = true; made.texture.name = 'look surroundings'; }
    if (ready) return; const u = mixer.uniforms, last = made.texture.mipmaps.length - 1, from = Math.max(1, sky.mipmaps.length - 1); u.uA.value = u.uB.value = u.uC.value = u.uD.value = sky; u.uW.value.set(1, 0, 0, 0);
    for (let i = 0; i < 6; i++) for (let l = 0; l <= last; l++) { u.uLod.value = (l * from) / last; draw(mixer, made, i, l); }
  }
  /** Runs fn with a clean renderer and puts everything back, also after an error. */
  function guarded(fn) {
    const target = renderer.getRenderTarget(), f = renderer.getActiveCubeFace(), lod = renderer.getActiveMipmapLevel(), auto = renderer.autoClear, sh = renderer.shadowMap.autoUpdate, need = renderer.shadowMap.needsUpdate, tm = renderer.toneMapping;
    renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = true; try { fn(); } finally { renderer.setRenderTarget(target, f, lod); renderer.autoClear = auto; renderer.shadowMap.autoUpdate = sh; renderer.shadowMap.needsUpdate = need; renderer.toneMapping = tm; }
  }
  function draw(material, target, i, lod = 0) {
    const [o, r, u] = FACES[i]; material.uniforms.uO.value.set(...o); material.uniforms.uR.value.set(...r); material.uniforms.uU.value.set(...u); quad.material = material;
    const n = target.width >> lod; target.viewport.set(0, 0, n, n); renderer.autoClear = false; renderer.setRenderTarget(target, i, lod); renderer.render(quad, flat); target.viewport.set(0, 0, target.width, target.height);
  }
  /** One place per named zone, where there is most room; then the places that are farthest from all others. */
  function plan() {
    planned = true; const w = ctx.world; if (!w?.raycast || !w.layout?.bounds) { failed = true; return; }
    const fresh = !probes.length; if (!spots) { spots = []; const { x0, x1, z0, z1 } = w.layout.bounds, ring = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new THREE.Vector3(Math.cos((i * Math.PI) / 4), 0, Math.sin((i * Math.PI) / 4))), down = new THREE.Vector3(0, -1, 0), up = new THREE.Vector3(0, 1, 0);
    for (let x = x0 + 3; x < x1 - 2; x += 3.5) for (let z = z0 + 3; z < z1 - 2; z += 3.5) {
      const y = w.layout.groundY?.(x, z) ?? 0; v.set(x, y + 1.6, z); const g = w.raycast(v, down, 4); if (!g || g.distance < 1.1 || g.distance > 2.2) continue; let room = 30;
      for (const r of ring) room = Math.min(room, w.raycast(v, r, 30)?.distance ?? 30); if (room < 1.2) continue; const roof = w.raycast(v, up, 40); spots.push({ pos: v.clone(), room: Math.min(room, 5) + (roof && roof.distance < 1.2 ? -3 : 0), zone: w.layout.zoneAt?.(x, z) ?? '', open: !roof });
    } }
    const old = new Set(probes), take = (s) => probes.push({ pos: s.pos.clone(), zone: s.zone, weight: 0, goal: 0, hidden: false, target: null }), zones = [...new Set(spots.map((s) => s.zone))].slice(0, wanted);
    if (fresh) for (const z of zones) take(spots.filter((s) => s.zone === z).reduce((a, b) => (b.room > a.room ? b : a)));
    while (probes.length < Math.min(wanted, spots.length)) take(spots.reduce((a, b) => (gap(b) > gap(a) ? b : a))); if (!probes.length) failed = true;
    function gap(s) { let m = 1e9; for (const p of probes) m = Math.min(m, p.pos.distanceTo(s.pos) * (p.zone === s.zone ? 1 : 1.35)); return m + Math.min(s.room, 3); }
    // Nearest to the first spawn first: these are needed first.
    const start = w.spawns?.player?.[0]?.pos; if (start) probes.sort((a, b) => a.pos.distanceTo(start) - b.pos.distanceTo(start));
    for (const p of probes) if (!old.has(p)) { for (let i = 0; i < 6; i++) jobs.push(() => shoot(p, i)); jobs.push(() => develop(p)); }
    if (!made) guarded(allocate);
  }
  let cams = null, sunDrawn = false; const seen = new THREE.Matrix4();
  function shoot(p, i) {
    raw ??= cube(true); if (!cams) { const c = new THREE.CubeCamera(0.12, 600, raw); c.coordinateSystem = renderer.coordinateSystem; c.updateCoordinateSystem(); cams = c; }
    cams.position.copy(p.pos); cams.updateMatrixWorld(true); const cam = cams.children[i]; seen.copy(cam.matrixWorld);
    // The sun map of the level covers the whole map, so it is drawn for the first picture only.
    renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = !sunDrawn && renderer.shadowMap.enabled; sunDrawn = true; renderer.setRenderTarget(raw, i); renderer.clear(); renderer.render(ctx.scene, cam);
  }
  function develop(p) {
    cut ??= cube(false); cutter.uniforms.uFrom.value = raw.texture; for (let i = 0; i < 6; i++) draw(cutter, cut, i); cutter.uniforms.uFrom.value = null; gen ??= new THREE.PMREMGenerator(renderer);
    p.target = gen.fromCubemap(cut.texture); p.target.texture.name = `look probe ${p.zone}`; ready++; if (ready === 1) { p.weight = p.goal = 1; } wait = 0;
    if (dirtyFace > 5 || ready === 1) { dirtyFace = 0; if (ready === 1 && made) mix(6); }
    if (!jobs.length) { gen.dispose(); gen = null; raw.dispose(); cut.dispose(); raw = cut = cams = null; sunDrawn = false; }
  }
  const best = [];
  function mix(faces) {
    best.length = 0; for (const p of probes) if (p.target && p.weight > 0.004) best.push(p); best.sort(byWeight); if (best.length > MIX) best.length = MIX; let sum = 0; for (const p of best) sum += p.weight; if (!sum) return;
    const u = mixer.uniforms, [a, b = a, c = a, e = a] = best, n = best.length; u.uA.value = a.target.texture; u.uB.value = b.target.texture; u.uC.value = c.target.texture; u.uD.value = e.target.texture; u.uW.value.set(a.weight, n > 1 ? b.weight : 0, n > 2 ? c.weight : 0, n > 3 ? e.weight : 0).divideScalar(sum);
    for (let k = 0; k < faces && dirtyFace < 6; k++, dirtyFace++) for (let l = 0; l < made.texture.mipmaps.length; l++) { u.uLod.value = l; draw(mixer, made, dirtyFace, l); }
  }
  const byWeight = (a, b) => b.weight - a.weight;
  function step(n) { for (; n > 0 && jobs.length && !failed; n--) try { guarded(jobs[0]); jobs.shift(); } catch (e) { failed = true; jobs.length = 0; console.warn('[look] surroundings not captured, the sky is used', e); } }
  /** Takes all pictures now, in small steps with a pause between them. For the loading screen. */
  async function capture(report) { if (!wanted) return 0; if (!planned) try { plan(); } catch (e) { failed = true; console.warn('[look] probes', e); } const all = jobs.length || 1; while (jobs.length && !failed) { step(1); report?.(1 - jobs.length / all); await new Promise((r) => setTimeout(r, 0)); } return ready; }

  let turn = 0; const look = (p, eye, w) => { d.copy(p.pos).sub(eye); const l = d.length(); p.hidden = l > 0.5 && !!w?.raycast?.(eye, d.divideScalar(l), l); };
  /** Every now and then: which places are near and in sight? In between the mix follows smoothly. */
  function update(dt, eye) {
    if (!failed && wanted && !ready && ctx.scene.environment !== skyOf) try { guarded(allocate); } catch (e) { failed = true; made = null; console.warn('[look] surroundings', e); } if (failed || !ready || !made || !eye) return; const w = ctx.world;
    // Two sight checks at a time, so that no frame pays for all of them.
    if ((wait -= dt) <= 0) {
      wait = 0.08; for (let n = 0; n < 2; n++) { const p = probes[(turn = (turn + 1) % probes.length)]; if (p.target) look(p, eye, w); }
      let sum = 0; for (const p of probes) { p.goal = p.target ? (p.hidden ? 0.004 : 1) / (p.pos.distanceToSquared(eye) + 2) ** 2 : 0; sum += p.goal; } // squared: the nearest place clearly leads, so shiny parts show one picture, not two
      for (const p of probes) { p.goal /= sum || 1; if (p.goal < 0.03) p.goal = 0; }
    }
    const k = 1 - Math.exp(-5 * dt); let moved = 0; for (const p of probes) { const n = p.goal - p.weight; p.weight += Math.abs(n) < 0.002 ? n : n * k; moved += Math.abs(p.weight - (p.shown ?? -1)); }
    if (dirtyFace > 5 && moved > 0.02) { dirtyFace = 0; for (const p of probes) p.shown = p.weight; } if (dirtyFace < 6) mixOne();
  }
  const one = () => mix(1); function mixOne() { guarded(one); }
  // Without a call to capture() the pictures are taken in the menu, one step per frame.
  // Not on a computer without a graphics card (browser tests): there one picture takes seconds. capture() still works.
  const slow = /swiftshader|llvmpipe|software/i.test(ctx.gpu ?? '');
  function idle() { if (failed || slow || (planned && !jobs.length)) return; requestAnimationFrame(idle); if (!wanted || !ctx.ready || ctx.state === 'playing' || ctx.graphicsLost) return; if (!planned) try { plan(); } catch (e) { failed = true; console.warn('[look] probes', e); return; } step(1); }
  requestAnimationFrame(idle);
  function dispose() { failed = true; jobs.length = 0; for (const p of probes) p.target?.dispose(); made?.dispose(); raw?.dispose(); cut?.dispose(); gen?.dispose(); cutter.dispose(); mixer.dispose(); quad.geometry.dispose(); }
  return state;
}
