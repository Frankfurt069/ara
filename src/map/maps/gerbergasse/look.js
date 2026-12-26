// How the Gerbergasse looks and sounds: numbers and names only. What is missing here comes from the defaults in src/map/environment.js.
export const look = {
  sun: { dir: [-0.5, 0.62, 0.45], color: 0xffd9ae, intensity: 4.8 }, shadow: { x: 38, z: 32, distance: 70, far: 140 }, fog: { color: 0xc6bba8, density: 0.004 },
  sound: {
    rooms: {
      brunnenplatz: { indoor: false, rt: 1.3, wet: 0.3, pre: 0.028, damp: 3800 }, gerbergasse: { indoor: false, rt: 1.0, wet: 0.32, pre: 0.016, damp: 4200 }, westgasse: { indoor: false, rt: 0.9, wet: 0.3, pre: 0.016, damp: 4200 }, ostgasse: { indoor: false, rt: 0.9, wet: 0.3, pre: 0.016, damp: 4200 },
      hinterhoefe: { indoor: false, rt: 0.8, wet: 0.24, pre: 0.02, damp: 3600 }, gasthaus: { indoor: true, rt: 0.6, wet: 0.36, pre: 0.005, damp: 4600 }, gerberei: { indoor: true, rt: 0.9, wet: 0.42, pre: 0.008, damp: 4200 },
    },
    beds: { brunnenplatz: 'amb.verladestrasse', gerbergasse: 'amb.verladestrasse', westgasse: 'amb.verladestrasse', ostgasse: 'amb.verladestrasse', hinterhoefe: 'amb.verladestrasse', gasthaus: 'amb.kontor', gerberei: 'amb.kontor' },
  },
  minimap: { range: 36, storey: 2.4 },
  plan: { labels: { Gerbergasse: [-3, -15.4], Gasthaus: [-19.6, -0.2], Brunnenplatz: [0.4, 4.2], Gerberei: [15.6, 9.6], Hinterhöfe: [-4, 12.6], Westgasse: [-28, 12, 90], Ostgasse: [28, -4, 90] } },
  menu: { hero: { x: -3.6, z: 1.9, yaw: 0.75 }, camera: { x: -5.4, y: 1.1, z: -2.3, fov: 34, intro: 1 }, look: { y: 0.9 }, frame: 0.655, patrol: { x0: 3, x1: 8, z: 4.4, speed: 1.2, wait: 5 } },
};
