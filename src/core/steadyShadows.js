// Import in main.js before any material is built. three turns the five shadow taps by a noise that hangs on the pixels of the screen: as soon as the camera
// moves, that noise crawls through every soft shadow edge. Narrow edges (the sun of the world) get a fixed set of taps instead, each already smoothed by the
// card, so an edge stays exactly where it is. Wide ones (the light on the weapon) keep the noise, because fixed taps would show as steps there.
import { ShaderChunk } from 'three';
const NAME = 'shadowmap_pars_fragment', FROM = 'float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;', at = ShaderChunk[NAME].indexOf(FROM); // the first one: sun and spot lights
if (at < 0) console.warn('[steadyShadows] the shadow noise is gone, check after the three.js update');
else ShaderChunk[NAME] = ShaderChunk[NAME].slice(0, at) + 'float phi = shadowRadius > 2.0 ? interleavedGradientNoise( gl_FragCoord.xy ) * PI2 : 0.6;' + ShaderChunk[NAME].slice(at + FROM.length);
