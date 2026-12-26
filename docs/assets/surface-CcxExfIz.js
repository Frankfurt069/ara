import{mr as e}from"./three.core-BYoksY3U.js";var t={asphalt:.86,yard:.84,salt:.72,metal:.5,steel:.45,glass:.1,water:.08};function n(){return{build(n,r,{texture:i}){let a=`textures/${r.set}/`,o=r.metalness??0,s=new e({map:i(a+`color.webp`,{srgb:!0}),normalMap:i(a+`normal.webp`),color:r.color??0xffffff,roughness:t[n]??(r.wet?.8:.9),metalness:Math.min(.3,o===1?0:o)});return s.onBeforeCompile=e=>{e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
varying float vHeight;`).replace(`#include <project_vertex>`,`#include <project_vertex>
vec4 phonePos=vec4(transformed,1.);
#ifdef USE_INSTANCING
phonePos=instanceMatrix*phonePos;
#endif
vHeight=(modelMatrix*phonePos).y+step(.6,(mat3(modelMatrix)*objectNormal).y)*2.;`),e.fragmentShader=e.fragmentShader.replace(`#include <common>`,`#include <common>
varying float vHeight;`).replace(`#include <map_fragment>`,`#include <map_fragment>
float broad=texture2D(map,vMapUv*.13+.37).g;diffuseColor.rgb*=mix(.74,1.2,clamp(broad*1.6,0.,1.))*mix(.7,1.,smoothstep(0.,1.1,vHeight));
${r.salt?`diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.85,.82),.72);`:``}`)},s.customProgramCacheKey=()=>`phone-surface-${+!!r.salt}`,s}}}export{n as create};