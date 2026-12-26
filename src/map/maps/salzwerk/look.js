// How the salt works looks and sounds: numbers and names only.
export const look = {
  // Clear afternoon after a shower: low sun over the quay, blue sky with white clouds, hard shadows. The panorama was prepared by tools/maps/salzwerk/sky.py, its sun stands exactly where `sun.dir` points.
  // The light of the sky comes from the small picture `hdri`; the large one is only looked at. After a change of sun or sky run tools/maps/salzwerk/light.mjs, probes.mjs and puddles.mjs again.
  sky: { hdri: 'salzwerk_light', light: 0.8, picture: 'maps/salzwerk/sky/sky', background: 4.4 },
  sun: { dir: [0.716, 0.5, 0.487], color: 0xffdcb0, intensity: 7.2 }, shadow: { x: 56, z: 44, distance: 90, far: 190 }, fog: { color: 0xa9bfd2, density: 0.0026 },
  // The zones of src/audio/zones.js are made for this map, so there is nothing to add.
  sound: {},
  minimap: { area: { x: -47, z: -37, w: 97, h: 74 }, range: 46, storey: 2.2 },
  plan: { view: { x: -46, y: -36, w: 95, h: 72 }, labels: { Siedehalle: [-26, -9.7], Kontor: [30.6, -15.8], Pumpenhaus: [-32, 28.4], Kai: [42, 14, 90], Verladestraße: [24.5, 32.3], Kristallhof: [5, -17.5] } },
  // The soldier in the south gate of the Siedehalle against the low sun.
  menu: {
    hero: { x: -18.75, z: -9.25, yaw: 1.05 }, camera: { x: -22.35, y: 1.06, z: -13.05, fov: 29.5, intro: 1.15 }, look: { y: 0.87 }, frame: 0.655,
    patrol: { x0: -14.4, x1: -8.6, z: 0.2, speed: 1.25, wait: 5 },
    hall: { building: 'siedehalle', top: 10.6, dust: [[-23.5, 0.05, -13.5], [-15.6, 3.4, -8.1]] }, wet: { x0: -23.6, x1: -15.2, z0: -14.4, z1: -8.25, pool: [-19.9, -10.7] },
  },
};
