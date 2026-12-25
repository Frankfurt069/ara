// Acoustic facts per map zone. Keys come from zoneKey(name). reverb.js and the "place" switch of layers read this table.
// rt = decay time in s, wet = return level, pre = gap before the first echo in s, damp = low-pass of the tail in Hz.
export const ZONES = {
  siedehalle: { indoor: true, rt: 2.6, wet: 0.55, pre: 0.022, damp: 4200 },
  kontor: { indoor: true, rt: 0.7, wet: 0.38, pre: 0.006, damp: 5200 },
  pumpenhaus: { indoor: true, rt: 1.3, wet: 0.5, pre: 0.008, damp: 3600 },
  kristallhof: { indoor: false, rt: 1.5, wet: 0.24, pre: 0.045, damp: 3200 },
  verladestrasse: { indoor: false, rt: 1.2, wet: 0.26, pre: 0.03, damp: 3800 },
  foerderbruecke: { indoor: false, rt: 1.1, wet: 0.2, pre: 0.035, damp: 3400 },
  kai: { indoor: false, rt: 0.9, wet: 0.12, pre: 0.06, damp: 2600 },
};
export const zoneInfo = (key) => ZONES[key] ?? ZONES.kristallhof;
