// How the Gerbergasse looks and sounds: numbers and names only. What is missing here comes from the defaults in src/map/environment.js.
// Late afternoon: the sun stands 36 degrees high in the south-west. It lights the north and east side of the square and the front of the tannery;
// street and alleys lie half in shade, the ends of every way are bright.
const lane = (rt, wet, pre, damp) => ({ indoor: false, rt, wet, pre, damp }), room = (rt, wet, pre, damp) => ({ indoor: true, rt, wet, pre, damp });
export const look = {
  sun: { dir: [-0.66, 0.59, 0.47], color: 0xffcb96, intensity: 5.4 }, sky: { light: 0.7 }, fill: { sky: 0xffe2c0, ground: 0xc79a6c, intensity: 0.28 }, shadow: { x: 39, z: 34, distance: 70, far: 140 }, fog: { color: 0xcdbb9f, density: 0.0045 },
  sound: {
    rooms: {
      brunnenplatz: lane(1.3, 0.3, 0.028, 3800), gerbergasse: lane(1.0, 0.32, 0.016, 4200), westgasse: lane(0.9, 0.3, 0.016, 4200), ostgasse: lane(0.9, 0.3, 0.016, 4200), hinterhoefe: lane(0.7, 0.22, 0.018, 3400), graben: lane(1.1, 0.36, 0.012, 3000),
      gasthaus: room(0.6, 0.36, 0.005, 4600), gerberei: room(0.95, 0.42, 0.008, 4000), sattlerei: room(0.4, 0.28, 0.004, 3600), boettcherei: room(0.5, 0.32, 0.005, 4000),
    },
    beds: { ...Object.fromEntries(['brunnenplatz', 'gerbergasse', 'westgasse', 'ostgasse', 'hinterhoefe', 'graben'].map((z) => [z, 'amb.verladestrasse'])), ...Object.fromEntries(['gasthaus', 'gerberei', 'sattlerei', 'boettcherei'].map((z) => [z, 'amb.kontor'])) },
  },
  minimap: { range: 36, storey: 2.4 },
  plan: { labels: { Gerbergasse: [-0.4, -15.4], Gasthaus: [-19.8, 0.9], Sattlerei: [4.2, -8.7], Brunnenplatz: [1.4, 4.4], Gerberei: [15.6, 9.9], Böttcherei: [-10.2, 9.3], Hinterhöfe: [-9.8, 15.2], Graben: [-4.6, 20.4], Westgasse: [-28.2, 10, 90], Ostgasse: [27.4, -4, 90] } },
  menu: { hero: { x: -3.6, z: 1.9, yaw: 0.75 }, camera: { x: -5.4, y: 1.1, z: -2.3, fov: 34, intro: 1 }, look: { y: 0.9 }, frame: 0.655, patrol: { x0: 0.6, x1: 4.2, z: 4.1, speed: 1.2, wait: 5 } },
};
