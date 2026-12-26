// Smooth rims for leaves with cut-out edges. With multisampling the share of a pixel that the leaf covers decides (alpha to coverage), so twigs far away
// stay calm; without samples it cuts exactly as before. The step is guarded: fwidth can be 0, and a smoothstep between equal edges is undefined.
// Colour replaces what is there, alpha stays as it was (1): the canvas is transparent, a leaf with half an alpha would let the page shine through.
import * as THREE from 'three';
const CUT = `#ifdef USE_ALPHATEST
#ifdef ALPHA_TO_COVERAGE
diffuseColor.a = clamp((diffuseColor.a - alphaTest) / max(fwidth(diffuseColor.a), .01), 0., 1.); if (diffuseColor.a <= 0.) discard;
#else
if (diffuseColor.a < alphaTest) discard;
#endif
#endif`;
export function softAlpha(material, ctx) {
  if (ctx.mobile || material.alphaToCoverage) return material; const before = material.onBeforeCompile, key = material.customProgramCacheKey.call(material);
  material.alphaToCoverage = true; Object.assign(material, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); material.onBeforeCompile = function (s, r) { before.call(this, s, r); s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', CUT); };
  material.customProgramCacheKey = () => `${key}|soft`; return material;
}
