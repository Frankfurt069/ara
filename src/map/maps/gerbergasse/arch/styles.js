// What each house wears. Key: trade in layout.js, with /n for the n-th house of that name. Missing entries come from ORDINARY, turned by the number of the house, so neighbours differ.
//   kind  surround of the openings (stone, band, timber, brick)      frame, shutter, door  colours of openings.js      slats  louvred shutters
//   shop  colour of a shop front, name = its board, shut = how it was left      quoins  dressed corner stones      band  string course between the floors      dormers  number on the front roof
export const SHOPS = {
  Apotheke: { shop: 'teal', name: 'Apotheke', shut: 'blind', kind: 'stone', shutter: null, quoins: true, band: true, dormers: 2, frame: 'white' },
  Eisenwaren: { shop: 'brown', name: 'Eisenwaren', shut: 'boards', kind: 'band', shutter: 'grey', slats: true, band: true, dormers: 2 },
  Schuhmacher: { shop: 'red', name: 'Schuhmacher', shut: 'blind', kind: 'timber', shutter: 'red', slats: false, frame: 'cream' },
  'Bäckerei': { shop: 'cream', name: 'Bäckerei', shut: 'blind', kind: 'timber', shutter: 'green', slats: false, frame: 'white' },
  'Färberei': { shop: 'blue', name: 'Färberei', shut: 'boards', kind: 'stone', shutter: 'white', slats: true, quoins: true, dormers: 2, band: true },
  Kerzenzieher: { kind: 'timber', shutter: 'ochre', slats: false, door: 'brown', boards: true },
  'Zunfthaus der Gerber': { kind: 'timber', shutter: 'red', slats: false, door: 'brown', boards: true, quoins: true, frame: 'cream' },
  Fuhrhalter: { gate: 'green', name: 'Fuhrhalterei', kind: 'stone', shutter: 'green', slats: true, dormers: 1 },
  Mietshaus: { kind: 'timber', shutter: 'brown', slats: false, door: 'green', frame: 'white', dormers: 3 }, 'Haus des Müllers': { kind: 'stone', shutter: 'white', slats: true, door: 'red', quoins: true, dormers: 3, band: true },
  'Küsterhaus': { kind: 'timber', shutter: 'teal', slats: false, door: 'brown', boards: true }, Schmied: { gate: 'brown', kind: 'brick', shutter: null, frame: 'grey' }, Rindenlager: { gate: 'brown', kind: 'brick', shutter: 'brown', slats: false, frame: 'grey' },
  'Lohmühle': { kind: 'timber', shutter: 'brown', slats: false, door: 'brown', boards: true, frame: 'grey' }, Hinterhaus: { kind: 'band', shutter: null, frame: 'grey', plainFoot: true },
};
const ORDINARY = [
  { kind: 'band', shutter: 'green', slats: true, door: 'green', frame: 'white', dormers: 1 }, { kind: 'stone', shutter: 'grey', slats: true, door: 'brown', frame: 'cream', quoins: true, band: true, dormers: 2 }, { kind: 'band', shutter: 'brown', slats: false, door: 'brown', boards: true, frame: 'white' },
  { kind: 'band', shutter: 'teal', slats: true, door: 'teal', frame: 'white', band: true, dormers: 1 }, { kind: 'stone', shutter: 'ochre', slats: true, door: 'red', frame: 'white' },
];
export const styleOf = (k, i) => ({ frame: 'white', shutter: 'green', slats: true, door: 'green', kind: 'band', ...(SHOPS[k.use] ?? ORDINARY[i % ORDINARY.length]) });
/** Houses with rooms: colours of the openings, sign over the door [side, u from the middle of that front]. */
export const ROOMS = {
  gasthaus: { kind: 'stone', shutter: 'red', slats: true, frame: 'cream', door: 'brown', quoins: true, band: true, wainscot: 1.15 }, gerberei: { kind: 'brick', shutter: null, frame: 'grey', door: 'brown' },
  sattlerei: { kind: 'stone', shutter: 'brown', slats: true, frame: 'white', door: 'green', band: true, skirting: true }, boettcherei: { kind: 'timber', shutter: 'green', slats: false, frame: 'cream', door: 'green', skirting: true },
};
