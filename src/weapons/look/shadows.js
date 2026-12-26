// Shadows inside the first-person picture. The sun of the viewmodel scene gets a tight shadow map around weapon and hands (half a millimetre per
// pixel on "high"), so sights, rails, fingers and the magazine throw real shadows on the weapon. A second map seen from above holds a soft contact
// shadow: where something covers the sky, reflections and ambient light fade. Its light has no brightness, it only carries the map.
// The world keeps its own shadow maps: ViewmodelPass switches them off, here they are switched on for this scene alone.
import * as THREE from 'three';
import { lighten, step } from './shadowLod.js';
const BOX = 0.58, DEPTH = 1.5; // half the edge of the covered cube and its depth, metres
/** 16 taps spread evenly over a disc of 19 mm, a little denser in the middle: dark under a part, fading out around it. In shadow map units. */
const TAPS = Array.from({ length: 16 }, (_, i) => { const r = (0.019 / (BOX * 2)) * ((i + 0.5) / 16) ** 0.62, a = i * 2.39996; return [(Math.cos(a) * r).toFixed(6), (Math.sin(a) * r).toFixed(6)]; });
const ON = 'defined(USE_SHADOWMAP) && defined(SHADOWMAP_TYPE_PCF) && NUM_DIR_LIGHT_SHADOWS > 1';
export const CONTACT = {
  pars: `
#if ${ON}
float lkContact() { vec3 c = vDirectionalShadowCoord[1].xyz / vDirectionalShadowCoord[1].w; c.z -= .0016; float s = 0.;
${TAPS.map(([x, y]) => `  s += texture(directionalShadowMap[1], vec3(c.xy + vec2(${x}, ${y}), c.z));`).join('\n')}
  vec2 e = 1. - smoothstep(vec2(.44), vec2(.5), abs(c.xy - .5)); return mix(1., s / 16., e.x * e.y); }
#endif`,
  // Also in here: the shooter. A mirror that points back at the camera shows a dark jacket, not the sky behind it.
  apply: `
#if ${ON} && defined(USE_ENVMAP)
{ float open = lkContact(); vec3 up = viewMatrix[1].xyz, r = reflect(-geometryViewDir, normal);
  irradiance *= mix(1., open, .72 * saturate(dot(normal, up) * .6 + .5));
  float me = smoothstep(.45, .95, r.z) * (1. - smoothstep(-.1, .55, r.y)); float seen = mix(1., open, .85 * smoothstep(-.35, .5, dot(r, up))) * (1. - .72 * me); radiance *= seen;
#ifdef USE_CLEARCOAT
  clearcoatRadiance *= seen;
#endif
}
#endif`,
};
export function createShadows(ctx, rig, first) {
  const { sun, scene, view } = rig, { renderer } = ctx, q = new THREE.Vector3(), centre = new THREE.Vector3(); let since = 1, on = false, sky = null;
  const setup = (light, edge, radius, bias, normal) => { const s = light.shadow; light.castShadow = true; if (s.mapSize.x !== edge) { s.mapSize.set(edge, edge); s.map?.depthTexture?.dispose(); s.map?.dispose(); s.map = null; } Object.assign(s.camera, { left: -BOX, right: BOX, top: BOX, bottom: -BOX, near: 0.01, far: DEPTH }); s.camera.updateProjectionMatrix(); s.radius = radius; s.bias = bias; s.normalBias = normal; };
  const cast = (o) => { if (o.isMesh) { const m = o.material, solid = !!m && !m.transparent && !o.userData.noShadow; o.castShadow = solid; o.receiveShadow = solid; if (solid) lighten(o); } };
  sun.name = 'viewmodel sun'; scene.onBeforeRender = () => { if (on) renderer.shadowMap.needsUpdate = true; };
  function setLevel(level) {
    on = !!level.sun && renderer.shadowMap.enabled; since = 1; sun.castShadow = on; if (on) setup(sun, level.sun, 1.7, -0.00035, 0.0005);
    if (on && level.sky) { if (!sky) { sky = new THREE.DirectionalLight(0xffffff, 0); sky.name = 'viewmodel sky'; } setup(sky, level.sky, 1, 0, 0.002); scene.add(sky, sky.target); } else if (sky) { sky.removeFromParent(); sky.target.removeFromParent(); }
  }
  setLevel(first);
  return {
    setLevel,
    /** After the light of the frame is set. Weapon, attachments and arms may change at any time, so the meshes are looked through four times a second. */
    update(dt) {
      if (!on) return; if ((since += dt) > 0.25) { since = 0; view.traverse(cast); } step();
      // The covered cube sits where the weapon is held: in front of and a little below the eye.
      centre.set(0.02, -0.08, -0.42).applyQuaternion(view.quaternion); q.copy(sun.position).normalize(); if (q.lengthSq() < 0.5) q.set(0.4, 0.8, 0.3).normalize();
      sun.target.position.copy(centre); sun.position.copy(centre).addScaledVector(q, DEPTH / 2); if (sky) { sky.target.position.copy(centre); sky.position.copy(centre); sky.position.y += DEPTH / 2; }
    },
    refresh() { since = 1; }, dispose() { on = false; scene.onBeforeRender = () => {}; sun.castShadow = false; if (sky) { sky.removeFromParent(); sky.target.removeFromParent(); } },
  };
}
