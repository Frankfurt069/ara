function e(e,t){if(t.mobile||e.alphaToCoverage)return e;let n=e.onBeforeCompile,r=e.customProgramCacheKey.call(e);return e.alphaToCoverage=!0,Object.assign(e,{blending:5,blendSrc:201,blendDst:200,blendSrcAlpha:200,blendDstAlpha:201}),e.onBeforeCompile=function(e,t){n.call(this,e,t),e.fragmentShader=e.fragmentShader.replace(`#include <alphatest_fragment>`,`#ifdef USE_ALPHATEST
#ifdef ALPHA_TO_COVERAGE
diffuseColor.a = clamp((diffuseColor.a - alphaTest) / max(fwidth(diffuseColor.a), .01), 0., 1.); if (diffuseColor.a <= 0.) discard;
#else
if (diffuseColor.a < alphaTest) discard;
#endif
#endif`)},e.customProgramCacheKey=()=>`${r}|soft`,e}export{e as t};