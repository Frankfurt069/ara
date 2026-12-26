import * as THREE from 'three';
// The armourer's bench behind the weapon: a path-traced picture (tools/ui/loadout_backdrop.py), stored as (x / RANGE) ^ (1 / 2.4).
// Drawn as the first object of the stage scene, so weapon and background share exposure and tone mapping.
const RANGE = 6, ASPECT = 16 / 9;
export function createBackdrop() {
  const u = { map: { value: null }, amount: { value: 0 }, aspect: { value: ASPECT }, shift: { value: new THREE.Vector2() }, zoom: { value: 1 }, time: { value: 0 }, px: { value: 1080 } };
  const material = new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec2 vUv;void main(){vUv=position.xy;gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader: /* glsl */`
      varying vec2 vUv; uniform sampler2D map; uniform float amount, aspect, zoom, time, px; uniform vec2 shift;
      float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      void main(){
        vec2 cover = aspect > ${ASPECT.toFixed(4)} ? vec2(1., ${ASPECT.toFixed(4)} / aspect) : vec2(aspect / ${ASPECT.toFixed(4)}, 1.);
        vec3 c = pow(texture2D(map, vUv * cover * .5 * .96 / zoom + .5 + shift).rgb, vec3(2.4)) * ${RANGE.toFixed(1)};
        c = mix(vec3(.012, .02, .021), c, amount);
        // Darker towards the panels on both sides and the strip at the bottom; brightest behind the weapon.
        float side = smoothstep(.38, 1., abs(vUv.x + .04)), low = 1. - smoothstep(-.95, -.15, vUv.y), high = smoothstep(.55, 1.1, vUv.y);
        c *= mix(1., .16, side) * mix(1., .2, low) * mix(1., .45, high);
        float l = dot(c, vec3(.3, .6, .1)); c = mix(vec3(l), c, 1.12);
        vec2 g = floor((vUv * .5 + .5) * vec2(px * aspect, px)); c *= 1. + (hash(g + fract(time) * 61.) - .5) * .085; // film grain, hides that the picture is soft and avoids banding
        gl_FragColor = vec4(c, 1.);
      }` });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material); mesh.frustumCulled = false; mesh.renderOrder = -100; mesh.castShadow = mesh.receiveShadow = false;
  return { mesh, uniforms: u,
    async load(url, renderer) {
      const r = await fetch(url); if (!r.ok) throw new Error('not found: ' + url); const image = await createImageBitmap(await r.blob(), { imageOrientation: 'flipY', colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
      const t = new THREE.Texture(image); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; renderer.initTexture(t); u.map.value = t; } };
}
