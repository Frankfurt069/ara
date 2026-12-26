// Shared parts of aiming devices: a reticle that stands at infinity, and the view through a magnifying scope.
//   createReticle(ctx, mesh, { draw, extent, color, gain })   turns a flat mesh into a collimated reticle
//       draw(g, n)  paints white on a transparent canvas of n x n; extent = angle in radians from the middle to the edge of the canvas;
//       gain        brightness, above 1 it glows through the bloom. The mark covers the same angle in the world at every magnification.
//   createOptic(part, ctx, options)                           the usual behaviour of a sight; see docs/ARSENAL.md for the node names
// The reticle is only seen where the mesh is, so it wanders in the window and disappears at the edge like a real one.
import * as THREE from 'three';
const eye = new THREE.Vector3(), pictures = new Map();
const VERT = 'varying vec3 vRay; uniform vec3 uEye; void main(){ vRay = position - uEye; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const FRAG = `varying vec3 vRay; uniform sampler2D uMark; uniform vec3 uColor; uniform float uExtent; uniform float uShow;
void main(){ vec2 a = vRay.xy / max(-vRay.z, 1e-4) / uExtent; vec2 inside = step(abs(a), vec2(1.)); float k = texture2D(uMark, a * .5 + .5).a * inside.x * inside.y * uShow;
gl_FragColor = vec4(uColor, k);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
export const DRAW = {
  punkt(g, n) { g.beginPath(); g.arc(n / 2, n / 2, n * 0.2, 0, 7); g.fill(); },
  ring(g, n) { const c = n / 2; g.lineWidth = n * 0.022; g.beginPath(); g.arc(c, c, n * 0.42, 0, 7); g.stroke(); g.beginPath(); g.arc(c, c, n * 0.02, 0, 7); g.fill(); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2, x = Math.cos(a), y = Math.sin(a); g.beginPath(); g.moveTo(c + x * n * 0.42, c + y * n * 0.42); g.lineTo(c + x * n * 0.49, c + y * n * 0.49); g.stroke(); } },
  winkel(g, n) { const c = n / 2; g.lineWidth = n * 0.012; g.beginPath(); g.moveTo(c - n * 0.05, c + n * 0.06); g.lineTo(c, c); g.lineTo(c + n * 0.05, c + n * 0.06); g.stroke(); for (let i = 1; i < 5; i++) { const w = n * (0.05 - i * 0.008), y = c + n * (0.06 + i * 0.075); g.fillRect(c - w, y, w * 2, n * 0.006); } g.fillRect(n * 0.02, c - n * 0.003, n * 0.28, n * 0.006); g.fillRect(n * 0.7, c - n * 0.003, n * 0.28, n * 0.006); },
  strich(g, n) { const c = n / 2, t = Math.max(1.5, n * 0.0022); g.fillRect(0, c - t / 2, c - n * 0.012, t); g.fillRect(c + n * 0.012, c - t / 2, c, t); g.fillRect(c - t / 2, c + n * 0.012, t, c); g.fillRect(c - t / 2, 0, t, c - n * 0.012); g.beginPath(); g.arc(c, c, t * 1.1, 0, 7); g.fill(); for (let i = 1; i < 10; i++) { const l = n * (i % 5 ? 0.009 : 0.018), d = i * n * 0.045; for (const s of [-1, 1]) { g.fillRect(c + s * d - t / 2, c - l, t, l * 2); g.fillRect(c - l, c + s * d - t / 2, l * 2, t); } } for (const [x, y, w, h] of [[0, c - t * 2, n * 0.05, t * 4], [n * 0.95, c - t * 2, n * 0.05, t * 4], [c - t * 2, n * 0.95, t * 4, n * 0.05]]) g.fillRect(x, y, w, h); },
  // For 1x and 6x: a dot in a broken circle finds near targets fast, the fine scale inside serves at 6x.
  kreis(g, n) { const c = n / 2; DRAW.strich(g, n); g.clearRect(c - n * 0.035, c - n * 0.035, n * 0.07, n * 0.07); g.beginPath(); g.arc(c, c, n * 0.0075, 0, 7); g.fill(); g.lineWidth = n * 0.008; g.lineCap = 'butt'; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(c, c, n * 0.105, (i + 0.14) * Math.PI / 2, (i + 0.86) * Math.PI / 2); g.stroke(); } },
};
function picture(ctx, draw, n) {
  const key = `${draw}|${n}`; if (pictures.has(key)) return pictures.get(key); const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = 'round'; draw(g, n);
  const t = new THREE.CanvasTexture(c); t.name = 'reticle'; t.anisotropy = 8; pictures.set(key, t); return t;
}
export function createReticle(ctx, mesh, { draw = DRAW.punkt, extent = 0.004, color = 0xff2a14, gain = 6, size = 512, blend = THREE.AdditiveBlending } = {}) {
  const u = { uEye: { value: new THREE.Vector3() }, uMark: { value: picture(ctx, draw, size) }, uColor: { value: new THREE.Color(color).multiplyScalar(gain) }, uExtent: { value: extent }, uShow: { value: 1 } };
  mesh.material = new THREE.ShaderMaterial({ name: 'ARA reticle', uniforms: u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: blend }); mesh.renderOrder = 3; mesh.frustumCulled = false;
  mesh.onBeforeRender = (r, scene, camera) => {
    mesh.worldToLocal(eye.setFromMatrixPosition(camera.matrixWorld)); u.uEye.value.copy(eye); const view = camera === ctx.weapons?.viewmodelCamera;
    u.uExtent.value = extent * (view ? Math.tan((camera.fov * Math.PI) / 360) / Math.tan((ctx.camera.fov * Math.PI) / 360) : 1); u.uShow.value = view ? 1 : 0;
  };
  return { uniforms: u, set color(c) { u.uColor.value.set(c).multiplyScalar(gain); }, dispose() { mesh.material.dispose(); } };
}
/**
 * part: see docs/ARSENAL.md. Nodes: reticle (flat mesh), lens_* (glass), and for scopes: ocular (what stays visible while aiming), tube (hidden then),
 * shade (black ring around the ocular, only while aiming). Reads the magnification from s.sight, so a 1 to 6 power scope darkens its surroundings only when it magnifies.
 */
export function createOptic(part, ctx, options = {}) {
  // In finished models a node is an empty with its mesh below; the stand-ins name the mesh itself.
  const node = part.find('reticle'), mark = node?.isMesh ? node : (node?.children.find((c) => c.isMesh) ?? null), tube = part.find('tube'), scope = options.mag > 1, shade = part.find('shade') ?? (scope && node && mark && part.view === 'first' ? ringOf(node, mark) : null), reticle = mark?.isMesh && part.view === 'first' ? createReticle(ctx, mark, options) : null; if (mark && !reticle) mark.visible = false; if (shade) shade.visible = false;
  // `inside` tells the weapon to leave everything but this sight out of the picture: nothing of the gun may show up in the glass.
  // Seen from the eye point the coating hardly reflects: the reflections are blended with a constant that fades while aiming. No change of shader.
  const panes = []; if (part.view === 'first') part.node?.traverse((o) => { const m = o.isMesh && o.material; if (m && m.userData.look === 'glass' && m.blending === THREE.CustomBlending) { m.blendSrc = THREE.ConstantAlphaFactor; m.userData.full = o.parent?.userData.node === 'lens_rear' && scope ? 0.45 : 1; m.blendAlpha = m.userData.full; panes.push(m); } });
  return { reticle, inside: false, update(dt, s) { const k = s.active ? 1 - 0.86 * s.ads : 1; for (let i = 0; i < panes.length; i++) panes[i].blendAlpha = k * panes[i].userData.full; if (!scope) return; const near = s.active && s.ads > 0.82, inside = (this.inside = near && s.mag > 1); if (tube) tube.visible = !near; if (shade) shade.visible = inside; }, dispose() { reticle?.dispose(); } };
}
// A scope without a mesh of its own for the surroundings gets one that fits its eyepiece.
function ringOf(node, mark) { const g = mark.geometry; g.computeBoundingBox(); mark.updateMatrix(); const b = g.boundingBox.clone().applyMatrix4(mark.matrix), c = b.getCenter(new THREE.Vector3()), o = makeShade((b.max.x - b.min.x) / 2, c.z + 0.001); o.position.x = c.x; o.position.y = c.y; node.add(o); return o; }
/** Black ring that hides everything beside the ocular of a scope; r = radius of the glass. */
export function makeShade(r, z) {
  const g = new THREE.RingGeometry(1, 4, 96, 3), p = g.attributes.position, c = new Float32Array(p.count * 4), at = [0.96, 1.01, 1.05, 14], dark = [0, 0.85, 1, 1];
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), k = Math.round(Math.hypot(x, y)) - 1, s = (at[k] * r) / (k + 1); p.setXY(i, x * s, y * s); c[i * 4 + 3] = dark[k]; } g.setAttribute('color', new THREE.BufferAttribute(c, 4));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ name: 'scope shade', vertexColors: true, transparent: true, depthWrite: false, fog: false })); m.name = 'shade'; m.position.z = z; m.renderOrder = 4; return m;
}
