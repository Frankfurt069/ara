// How the Hallenbad looks and sounds: numbers and names only. What is missing here comes from the defaults in src/map/environment.js.
export const look = {
  // The low sun stands in the south and falls through the high windows into the basin.
  sun: { dir: [0.3, 0.55, 0.78], color: 0xffe0b6, intensity: 6 }, shadow: { x: 24, z: 22, distance: 50, far: 100 }, fog: { color: 0xb8c4c0, density: 0.006 }, fill: { sky: 0xcfe2df, ground: 0x7d8a80, intensity: 0.7 },
  sound: {
    rooms: {
      schwimmhalle: { indoor: true, rt: 3.2, wet: 0.6, pre: 0.02, damp: 5200 }, becken: { indoor: true, rt: 3, wet: 0.62, pre: 0.012, damp: 5200 }, galerie: { indoor: true, rt: 2.8, wet: 0.55, pre: 0.016, damp: 5200 }, kassenhalle: { indoor: true, rt: 1.6, wet: 0.45, pre: 0.012, damp: 4600 },
      duschen: { indoor: true, rt: 1.8, wet: 0.5, pre: 0.01, damp: 5600 }, umkleiden: { indoor: true, rt: 0.9, wet: 0.42, pre: 0.006, damp: 4800 }, technikgang: { indoor: true, rt: 1.2, wet: 0.48, pre: 0.008, damp: 3400 },
    },
    beds: { schwimmhalle: 'amb.siedehalle', becken: 'amb.siedehalle', galerie: 'amb.siedehalle', kassenhalle: 'amb.kontor', duschen: 'amb.pumpenhaus', umkleiden: 'amb.kontor', technikgang: 'amb.pumpenhaus' },
  },
  minimap: { range: 26, storey: 2.4 },
  plan: { labels: { Kassenhalle: [-15.4, -3.2, 90], Umkleiden: [0, -9.8], Schwimmhalle: [0, 6.6], Duschen: [15.5, 1.5, 90], Technikgang: [0, 10.2] } },
  menu: { hero: { x: -9.9, z: 1.2, yaw: 1.2 }, camera: { x: -13.6 + 0.9, y: 1.1, z: -2.4, fov: 34, intro: 0.5 }, look: { y: 0.9 }, frame: 0.655 },
};
