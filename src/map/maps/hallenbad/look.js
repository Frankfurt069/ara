// How the Hallenbad looks and sounds: numbers and names only. What is missing here comes from the defaults in src/map/environment.js.
export const look = {
  // Clear winter morning: the low sun stands in the south and falls through the high windows across the deck into the basin. Everything else is cool sky light.
  sun: { dir: [0.3, 0.55, 0.78], color: 0xfff3e2, intensity: 6.8 }, shadow: { x: 24, z: 22, distance: 50, far: 100 }, fog: { color: 0xb4c6ca, density: 0.006 }, fill: { sky: 0xc6dde2, ground: 0x7a908c, intensity: 0.62 },
  sound: {
    rooms: {
      schwimmhalle: { indoor: true, rt: 3.2, wet: 0.6, pre: 0.02, damp: 5200 }, becken: { indoor: true, rt: 3, wet: 0.62, pre: 0.012, damp: 5200 }, galerie: { indoor: true, rt: 2.8, wet: 0.55, pre: 0.016, damp: 5200 }, kassenhalle: { indoor: true, rt: 1.6, wet: 0.45, pre: 0.012, damp: 4600 },
      duschen: { indoor: true, rt: 1.8, wet: 0.5, pre: 0.01, damp: 5600 }, aufsicht: { indoor: true, rt: 0.8, wet: 0.36, pre: 0.006, damp: 4400 }, umkleiden: { indoor: true, rt: 0.9, wet: 0.42, pre: 0.006, damp: 4800 }, technikgang: { indoor: true, rt: 1.2, wet: 0.48, pre: 0.008, damp: 3400 },
    },
    beds: { schwimmhalle: 'amb.siedehalle', becken: 'amb.siedehalle', galerie: 'amb.siedehalle', kassenhalle: 'amb.kontor', duschen: 'amb.pumpenhaus', aufsicht: 'amb.kontor', umkleiden: 'amb.kontor', technikgang: 'amb.pumpenhaus' },
  },
  minimap: { range: 26, storey: 2.4 },
  plan: { labels: { Kassenhalle: [-15.4, 2.6, 90], Umkleiden: [0, -9.8], Schwimmhalle: [0, 6.3], Duschen: [14.6, -3.4, 90], Aufsicht: [15.6, 4.2, 90], Technikgang: [0, 10] } },
  menu: { hero: { x: -9.2, z: -4.7, yaw: 0.92 }, camera: { x: -12.35, y: 1.1, z: -7.05, fov: 34, intro: 0.3 }, look: { y: 0.9 }, frame: 0.655 },
};
