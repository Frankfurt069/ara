import{A as e,mr as t}from"./three.core-BYoksY3U.js";import{t as n}from"./surface-A2GtfhED.js";import{n as r}from"./compressed-Fee9odw5.js";var i=`
varying vec3 vWP; uniform sampler2D tOrm; vec3 gOrm = vec3(1.); float gRough = 0.; float gHigh = 0.;
#ifdef OLD_LIME
uniform sampler2D tUnder, tUnderN; uniform float uRatio; float gHole = 0.;
#endif
float oh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float on(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(oh(i),oh(i+vec3(1.,0.,0.)),f.x),mix(oh(i+vec3(0.,1.,0.)),oh(i+vec3(1.,1.,0.)),f.x),f.y),mix(mix(oh(i+vec3(0.,0.,1.)),oh(i+vec3(1.,0.,1.)),f.x),mix(oh(i+vec3(0.,1.,1.)),oh(i+vec3(1.,1.,1.)),f.x),f.y),f.z);}`,a=`
float oDirt = vColor.a, oMac = on(vWP * .37) * .6 + on(vWP * 1.4) * .4, oFine = on(vWP * 5.3); vec3 oTint = vColor.rgb;
gOrm = texture2D(tOrm, vMapUv).rgb; vec3 oTex = texture2D(map, vMapUv).rgb; vec3 oN = texture2D(normalMap, vMapUv).xyz;
#ifdef OLD_DETAIL
vec2 oUv = vMapUv * .81 + vec2(.37, .61); vec3 oOrm2 = texture2D(tOrm, oUv).rgb; float oPick = smoothstep(-.07, .07, (on(vWP * .62 + 31.) - .5) * 1.3 + (oOrm2.r - gOrm.r) * .5);
gOrm = mix(gOrm, oOrm2, oPick); oTex = mix(oTex, texture2D(map, oUv).rgb, oPick); oN = mix(oN, texture2D(normalMap, oUv).xyz, oPick);
#endif
gRough = gOrm.g; vec3 oCol = oTex * oTint * diffuse; float oUp = 1. - smoothstep(.3, .8, abs(oWN.y));
float oRun = on(vec3(vWP.x * 7.3, vWP.y * .42, vWP.z * 7.3)) * .65 + on(vec3(vWP.x * 19., vWP.y * .9, vWP.z * 19.)) * .35;
oCol *= mix(.8, 1.16, oMac);
#ifdef OLD_LIME
{ // the coat
  float q = on(vWP * .62 + 11.) * .56 + on(vWP * 2.1 + 3.) * .27 + on(vWP * 7.7) * .17 + (gOrm.r - .5) * .03;
  float edge = .735 - oDirt * .13 - (on(vWP * .13 + 5.) - .5) * .16;
  gHole = smoothstep(edge, edge + .014, q); float flake = smoothstep(edge - .05, edge - .036, q + (oFine - .5) * .03), halo = smoothstep(edge - .2, edge, q);
  oCol *= 1. - .2 * smoothstep(.42, .8, oRun) * oUp * (.35 + oDirt);
  oCol = mix(oCol, oCol * vec3(.86, .84, .8), halo * .5); oCol = mix(oCol, oTex * vec3(1.5, 1.4, 1.18), flake * .55);
  oCol = mix(oCol, oCol * vec3(.52, .5, .44), smoothstep(.25, 1., oDirt * .85 + (oMac - .5) * .7) * .75);
  vec2 bUv = vMapUv * uRatio; vec3 brick = texture2D(tUnder, bUv).rgb * mix(.75, 1.5, oFine) * vec3(1.35, 1.2, 1.1);
  float dust = smoothstep(.45, .7, on(vWP * 3.1 + 9.)); brick = mix(brick, vec3(.3, .26, .2) * (.6 + gOrm.r * .5), dust * .55); brick *= mix(.55, 1., smoothstep(edge, edge + .07, q)); // shade under the edge of the coat
  oCol = mix(oCol, brick, gHole); oN = mix(oN, texture2D(tUnderN, bUv).xyz, gHole); gRough = mix(gRough, .92, gHole);
  gHigh = -.016 * gHole - .002 * flake + .02 * on(vWP * 1.1 + 40.);
}
#endif
#ifdef OLD_WALL
oCol *= 1. - .22 * smoothstep(.45, .8, oRun) * oUp; oCol = mix(oCol, oCol * vec3(.5, .52, .42), smoothstep(.3, 1., oDirt + (oMac - .5) * .8) * .8); gHigh = .012 * on(vWP * 1.7);
#endif
#ifdef OLD_STONE
{
  float joint = 1. - smoothstep(.35, .8, gOrm.r), green = smoothstep(.48, .74, on(vWP * .55 + 5.) * .7 + oFine * .3 + oDirt * .28), dust = smoothstep(.2, 1., oDirt + (oMac - .5) * .8);
  oCol = mix(oCol, vec3(.07, .09, .03) * (.6 + oFine), joint * green * .75); oCol = mix(oCol, vec3(.2, .16, .11) * (.5 + gOrm.r * .7), dust * (.35 + joint * .4)); 
  gRough = mix(gRough * mix(.78, 1., oMac), .95, max(dust, joint)); gHigh = .035 * on(vWP * .9 + 20.);
}
#endif
#ifdef OLD_ROOF
{
  float moss = smoothstep(.55, .75, on(vWP * .8 + 2.) * .55 + oFine * .3 + oDirt * .3), lichen = smoothstep(.66, .74, on(vWP * 9.) * .6 + on(vWP * 1.7 + 8.) * .4);
  oCol = mix(oCol, vec3(.1, .11, .045), moss * .6); oCol = mix(oCol, vec3(.34, .32, .24), lichen * .35); oCol *= 1. - .25 * smoothstep(.45, .8, on(vec3(vWP.x * 2.2, vWP.y * .5, vWP.z * 2.2)));
}
#endif
#ifdef OLD_PLAIN
oCol = mix(oCol, oCol * vec3(.55, .5, .42), smoothstep(.2, 1., oDirt + (oMac - .5) * .6) * .8);
#endif
diffuseColor.rgb = oCol;`,o=`
{ vec3 m = oN * 2. - 1.; m.xy *= normalScale; m = tbn * m; normal = m / max(length(m), 1e-6);
#ifdef OLD_HIGH
  vec3 P = -vViewPosition, sx = dFdx(P), sy = dFdy(P), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1) * faceDirection, near = 1. - smoothstep(9., 26., length(P));
  vec3 g = (det < 0. ? -1. : 1.) * (dFdx(gHigh) * r1 + dFdy(gHigh) * r2) * near, k = (abs(det) + 1e-9) * normal - g; normal = k / max(length(k), 1e-9);
#endif
}`,s=`
{ float ao = mix(1., gOrm.r, .9); reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao * ao; }`;function c({set:e,kind:n,texture:r,under:c,ratio:l=1,detail:u=!0}){let d=`textures/${e}/`,f=r(d+`orm.webp`),p=new t({map:r(d+`color.webp`,{srgb:!0}),normalMap:r(d+`normal.webp`),roughness:1,metalness:0}),m=[`OLD_${n.toUpperCase()}`,...u&&n!==`plain`?[`OLD_DETAIL`]:[],.../lime|wall|stone/.test(n)?[`OLD_HIGH`]:[]];return p.onBeforeCompile=e=>{e.uniforms.tOrm={value:f},c&&Object.assign(e.uniforms,{tUnder:{value:c.color},tUnderN:{value:c.normal},uRatio:{value:l}});let t=m.map(e=>`#define ${e}`).join(`
`);e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
varying vec3 vWP; varying vec3 vOldN;`).replace(`#include <project_vertex>`,`#include <project_vertex>
vec4 oldP = vec4(transformed, 1.); vec3 oldN = objectNormal;
#ifdef USE_INSTANCING
oldP = instanceMatrix * oldP; oldN = mat3(instanceMatrix) * oldN;
#endif
vWP = (modelMatrix * oldP).xyz; vOldN = mat3(modelMatrix) * oldN;`);let n=e.fragmentShader,r=(e,t)=>{n=n.replace(`#include <${e}>`,t)};r(`common`,`#include <common>
${t}
varying vec3 vOldN;${i}`),r(`map_fragment`,``),r(`color_fragment`,a.replace(`vec3 oTint = vColor.rgb;`,`
#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
vec3 oTint = vColor.rgb;
#else
vec3 oTint = vec3(1.);
#endif
vec3 oWN = vOldN / max(length(vOldN), 1e-6);`).replace(`float oDirt = vColor.a,`,`
#ifdef USE_COLOR_ALPHA
float oDirt = vColor.a;
#else
float oDirt = .2;
#endif
float`)),r(`roughnessmap_fragment`,`float roughnessFactor = clamp(gRough, .05, 1.);`),r(`normal_fragment_maps`,o),r(`aomap_fragment`,s),e.fragmentShader=n},p.customProgramCacheKey=()=>`ara-old-${m.join(`-`)}`,p}var l=`maps/gerbergasse/textures/`,u=3.5,d=2.4,f={plaster:2,brick:2,rooftile:2,fieldstone:2,sandstone:2,timber:2,planks:2,boards:2,paint:2,cobble:2,paving:2},p={lime:{set:`plaster`,tile:2.3,kind:`lime`},soft:{set:`leather`,tile:.8,kind:`plain`,side:2},cloth:{set:`linen`,tile:.62,kind:`plain`,side:2},jute:{set:`jute`,tile:.42,kind:`plain`,side:2},glazed:{set:`plaster`,tile:1.1,kind:`plain`},brickwork:{set:`brick`,tile:1.9,kind:`wall`},cobble:{set:`cobble`,tile:2.4,kind:`stone`},paving:{set:`paving`,tile:2.9,kind:`stone`},rooftile:{set:`rooftile`,tile:3.4,kind:`roof`},fieldstone:{set:`fieldstone`,tile:2,kind:`wall`},sandstone:{set:`sandstone`,tile:1.7,kind:`wall`},timber:{set:`timber`,tile:.9,kind:`plain`},paint:{set:`paint`,tile:.9,kind:`plain`},planks:{set:`planks`,tile:2,kind:`plain`},boards:{set:`boards`,tile:2.2,kind:`plain`}},m={limeOchre:[`lime`,[1.8,1.24,.66],`concrete`],limeSand:[`lime`,[1.8,1.46,.98],`concrete`],limeWhite:[`lime`,[1.86,1.72,1.42],`concrete`],limeRose:[`lime`,[1.72,1.06,.76],`concrete`],limeSage:[`lime`,[1.38,1.36,.95],`concrete`],limeBlue:[`lime`,[1.12,1.24,1.16],`concrete`],leather:[`soft`,[.62,.42,.25],`fabric`],cloth:[`cloth`,[1.75,1.68,1.5],`fabric`],sacking:[`jute`,[1.2,1.1,.95],`fabric`],clothBlue:[`cloth`,[.2,.36,.72],`fabric`],clothRed:[`cloth`,[.95,.15,.1],`fabric`],glaze:[`glazed`,[.13,.36,.24],`concrete`],sandstone:[`sandstone`,[1.42,1.18,.86],`concrete`],fieldstone:[`fieldstone`,[1.25,1.14,.98],`concrete`],cobble:[`cobble`,[1.32,1.24,1.14],`concrete`],paving:[`paving`,[1.5,1.38,1.22],`concrete`],rooftile:[`rooftile`,[1.62,1.36,1.16],`concrete`],brick:[`brickwork`,[1.25,1.12,1.02],`concrete`],brickOld:[`brickwork`,[1,.94,.9],`concrete`],timber:[`timber`,[.78,.6,.46],`wood`],planks:[`planks`,[1.7,1.42,1.16],`wood`],boards:[`boards`,[1.34,1.3,1.12],`wood`],shutter:[`paint`,[.16,.3,.2],`wood`],paint:[`paint`,[1.5,1.42,1.24],`wood`]},h={earth:[`Ground103`,2.6,[1.15,.98,.8],`dirt`],silt:[`silt`,2.4,[2.1,1.75,1.35],`dirt`,1],leaf:[`plaster`,1.2,[.42,.66,.12],`dirt`,1]},g={pane:{color:1317663,roughness:.12,metalness:.2},dark:{color:328966,roughness:1},glow:{color:0xffe2b0,emissive:0xffc070,emissiveIntensity:3,roughness:.6},iron:{color:2499615,roughness:.58,metalness:.55}},_=/^(=(paint|sandstone|timber|soft|cloth|jute)|iron|leaf|foliage|posters|bottle|hoop|rubber|castiron|steel|brass|cheese|sausage|paint(White|Ochre|Grey)|lamp(Red|Amber)|plate|pane)$/,v=(e,t)=>{e.boundingBox||e.computeBoundingBox();let{min:n,max:r}=e.boundingBox,i=t?20:15,a=(e,t,n,r)=>Math.min(r-1,Math.max(0,Math.floor(((e+t)/2+n)/i)));return`m${a(n.x,r.x,30,60/i)}|m${a(n.z,r.z,22.5,3)}`},y=new WeakSet;function b(e){let i=e.map,{assets:a}=e;if(y.has(i.materials))return i;y.add(i.materials),function(e){let t=e.assets?.library;if(!t||e.mobile)return;let{files:n}=t.manifest;if(!n)return;for(let[e,t]of Object.entries(f))for(let r of[`color`,`normal`,`orm`]){let i=`${l}${e}/${r}`;n[i]=[[`${i}.webp`,1024],[`${i}.2k.ktx2`,2048],...t>2&&r!==`orm`?[[`${i}.4k.ktx2`,4096]]:[]]}let{ktx2:i}=t,a=i.loadAsync.bind(i);i.loadAsync=(t,n)=>t.includes(l)?r(e.renderer).loadAsync(t,n):a(t,n)}(e);let o=e=>(t,n={})=>a.texture(t.replace(`textures/`,l),{...n,repeat:+(u/e).toFixed(3)}),s={};for(let[t,{set:r,tile:f,kind:m,side:h}]of Object.entries(p)){let g=o(f),_={set:r,tile:f,metalness:0},v=m===`lime`&&(([e,t])=>({color:e,normal:t}))([`color`,`normal`].map(e=>a.texture(`${l}brick/${e}.webp`,{srgb:e===`color`,repeat:+(u/p.brickwork.tile).toFixed(3)}))),y=e.mobile?a.hooks?.call?.(`materials`,`build`,t,_,{...a,texture:g})??n(t,_,{texture:g}):c({set:r,kind:m,texture:g,under:v,ratio:f/p.brickwork.tile,detail:e.tier?.detail!==!1});e.mobile&&/^(soft|cloth|jute|boards|paint|planks|timber|glazed|rooftile)$/.test(t)&&(y.normalMap=null),y.name=`alt ${t}`,y.vertexColors=!0,y.color.setScalar(d),h&&(y.side=h),s[t]=y,i.materials.set(`=${t}`,y,`concrete`)}let _=new Map,v=i.material;for(let[e,[t,,n]]of Object.entries(m))i.materials.set(e,s[t],n);i.material=e=>{let t=m[e];if(!t)return v(e);if(!_.has(e)){let n=s[t[0]],r=n.clone();Object.assign(r,{name:`alt ${e}`,vertexColors:!1,onBeforeCompile:n.onBeforeCompile,customProgramCacheKey:n.customProgramCacheKey}),r.color.setRGB(...t[1]),_.set(e,r)}return _.get(e)};for(let[t,[r,s,c,l,d]]of Object.entries(h)){let f=d?o(s):(e,t={})=>a.texture(e,{...t,repeat:+(u/s).toFixed(3)}),p={set:r,tile:s,metalness:0},m=a.hooks?.call?.(`materials`,`build`,t,p,{...a,texture:f})??n(t,p,{texture:f});m.color.setRGB(...c),m.name=t,t===`leaf`&&(m.side=2),e.mobile&&d&&(m.normalMap=null),a.hooks?.call?.(`materials`,`finish`,m,t,p),i.materials.set(t,m,l)}for(let[e,n]of Object.entries(g)){let r=new t(n);r.name=e,i.materials.set(e,r,e===`pane`?`glass`:e===`iron`?`metal`:`concrete`)}let b=e.mobile?i.material(`pane`):new t({color:12109e3,metalness:.9,roughness:.07,transparent:!0,opacity:.32,depthWrite:!1});return e.mobile||(b.name=`window glass`),i.materials.set(`glazing`,b,`glass`),i.builder&&=S(i.builder,e.mobile),i}function x(t,n){let r=t.attributes.normal,i=n?127:32767;if(r.itemSize!==3)return;let a=new(n?Int8Array:Int16Array)(r.count*4);for(let e=0;e<r.count;e++)a[e*4]=Math.round(r.getX(e)*i),a[e*4+1]=Math.round(r.getY(e)*i),a[e*4+2]=Math.round(r.getZ(e)*i);t.setAttribute(`normal`,new e(a,4,!0)),n&&function(t){if(t.index)return;let n=Object.values(t.attributes),r=n[0].count,i=new Uint32Array(r),a=[],o=(e,t)=>n.every(n=>{for(let r=0;r<n.itemSize;r++)if(n.array[e*n.itemSize+r]!==n.array[t*n.itemSize+r])return!1;return!0});for(let e=0;e<r;e++){let t=-1;if(e%6>2)for(let n=e-e%6,r=n+3;n<r&&t<0;n++)o(e,n)&&(t=i[n]);t<0&&(t=a.length,a.push(e)),i[e]=t}for(let[n,r]of Object.entries(t.attributes)){let i=r.itemSize,o=new r.array.constructor(a.length*i);for(let e=0;e<a.length;e++)for(let t=0;t<i;t++)o[e*i+t]=r.array[a[e]*i+t];t.setAttribute(n,new e(o,i,r.normalized))}t.setIndex(new e(i,1))}(t)}var S=(t,n)=>()=>{let r=t(),{add:i,box:a,result:o}=r,s=r.materials;return r.add=(t,a,o={})=>{let c=m[t];if(!c)return i.call(r,t,a,o);let l=i.call(r,`=${c[0]}`,a,{...o,surface:o.surface??s.surface(t)}),u=l.attributes.position.count,f=new Uint8Array(u*4),{position:p,normal:h}=l.attributes,g=o.tint??[1,1,1],_=e=>Math.max(0,Math.min(255,Math.round(e*255/d)));if(o.paint)for(let e=0;e<u;e++){let[t,n,r,i=0]=o.paint(p.getX(e),p.getY(e),p.getZ(e),h.getX(e),h.getY(e),h.getZ(e));f[e*4]=_(c[1][0]*g[0]*t),f[e*4+1]=_(c[1][1]*g[1]*n),f[e*4+2]=_(c[1][2]*g[2]*r),f[e*4+3]=Math.max(0,Math.min(255,i*255))}else{let e=[_(c[1][0]*g[0]),_(c[1][1]*g[1]),_(c[1][2]*g[2]),(g[3]??0)*255];for(let t=0;t<u;t++)f.set(e,t*4)}if(l.setAttribute(`color`,new e(f,4,!0)),l.userData={},!n&&!o.paint&&o.uv===!1&&a.userData.lo&&!(o.matrix?.determinant()<0)){let t=a.userData.lo(),n=t.attributes.position.count,r=new Uint8Array(n*4);o.matrix&&t.applyMatrix4(o.matrix);for(let e=0;e<n;e++)r.set([f[0],f[1],f[2],f[3]],e*4);t.setAttribute(`color`,new e(r,4,!0)),l.userData.far=t}return l},n&&(r.box=(e,t,n,i,o,s,c,l)=>a.call(r,e,t,n,i,o,s,c,{...l,bevel:0})),r.result=e=>{let t=new Map;for(let[e,i]of r.batches){let[r,a,o,s]=e.split(`|`),c=(e,n)=>{t.has(e)||t.set(e,[]),t.get(e).push(...n)};if(_.test(r)||!n&&r===`=rooftile`)for(let e of i)c(`${r}|${v(e,n)}|1`,[e]);else c(`${r}|${a<0?-1:0}|${o<0?-1:0}|${n?1:s}`,i)}for(let[e,r]of[...t]){if(n||e[0]!==`=`||!_.test(e.split(`|`)[0]))continue;let i=e=>e.reduce((e,t)=>e+t.attributes.position.count,0),a=r.map(e=>e.userData.far??e),o=i(r)-i(a);if(o>5e3&&o>i(r)*.35){let n=e.split(`|`)[0];s.set(`${n}.far`,s.get(n),`wood`),t.set(e.replace(`|`,`.far|`),a)}}let i=new Set;for(let e of t.values())for(let t of e)i.has(t)||(i.add(t),x(t,n));return r.batches=t,o.call(r,e)},r};export{b as n,v as t};