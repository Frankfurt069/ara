// Why the Hallenbad looks the way it does. Plain data for whoever builds its parts: every room, who used it, and what happened to it.
//
// The place: Stadtbad of a small town, opened 1972, closed in the middle of a repair. The basin lost water, the town had it emptied, tiles were
// ordered, a scaffold was put up under the leaking roof, then the money ran out. So there are two layers and nothing else: the bath as it was used,
// and the building site inside it. The building site came in through the entrance hall and left its material on the way to the basin.
//
// The way of a guest is a ring, and it is the ring the player runs: entrance (west), changing rooms (north), showers (east), basin (middle), back.
// Staff use the other half: the supervisor sits in the south east, the plant corridor connects him with the entrance behind the scenes.
// The building: one tall hall with frames every 4.2 m and windows between them; low flat-roofed annexes west, east and south; two stair towers in the north.
export const rooms = {
  Kassenhalle: { who: 'guests in street shoes', use: 'buy a ticket, pass the turnstiles to the changing rooms or take the stairs to the gallery with street shoes on', light: 'cool daylight through the glazed entrance and from the stair tower', colour: 'brown quarry tiles, white walls, ochre counter', landmark: 'ticket counter, stairs', plays: 'home side; stairs, hall, changing rooms and plant corridor all start here' },
  Umkleiden: { who: 'guests; school classes in the west half, single cabins in the east half', use: 'lockers, benches, cabins, hair dryers', light: 'thin strip windows under the ceiling, one tube still lit in each half', colour: 'white tiles, lockers in faded teal', landmark: 'rows of teal lockers (west), cabins (east)', plays: 'close range; the way swings from side to side at every fire wall' },
  Duschen: { who: 'guests before the swim', use: 'three open stalls, floor falls to a gutter', light: 'only what comes through the doors', colour: 'teal tiles to the ceiling, rust under every shower head', landmark: 'the only fully teal room', plays: 'link between changing rooms and hall, tight, three ways out' },
  Schwimmhalle: { who: 'swimmers', use: 'deck around the basin, warm benches along both long walls, planters, lane rope reel, chair of the lifeguard', light: 'low cool sun through six windows above the south annex, falls across the deck into the basin', colour: 'white tiles, teal band at the edge', landmark: 'clock in the west, red score board in the east', plays: 'open middle lane; cover every 3 to 5 m' },
  Becken: { who: 'swimmers, later the tilers', use: '16.7 x 8 m, four lanes, 1.05 m deep in the west and 1.80 m in the east; broad steps for beginners in the shallow end', light: 'the brightest floor of the map, the sun patches end here', colour: 'pale teal mosaic, dark lane lines, brown tide mark', landmark: 'scaffold in the middle', plays: 'the shallow end shows your head, the deep end hides you; three ways out' },
  Galerie: { who: 'parents and spectators of the swimming club', use: 'two rows of seat steps, a booth for time keeping and announcements in the middle', light: 'high north windows from behind', colour: 'concrete, wooden seats', landmark: 'glazed booth', plays: 'looks over the hall, but not under itself; two ends, both behind a door; open railing, so it is seen from everywhere' },
  Aufsicht: { who: 'lifeguard and first aid', use: 'desk behind the window to the basin, couch, medicine cabinet; the ambulance comes to the emergency exit', light: 'one warm emergency light above the exit, the only warm light of the map', colour: 'white, warm on one side', landmark: 'warm light', plays: 'far side; window to the hall, escape stairs up, plant corridor' },
  Technikgang: { who: 'bath engineer', use: 'west: workshop and store; middle: three sand filters and the circulation pumps of the basin; east: heat exchanger and chlorine dosing', light: 'cold tubes, some flicker', colour: 'raw concrete, grey filters, ochre pumps', landmark: 'the three filters', plays: 'longest way around, best hidden; the way swings around the machines' },
};
// Things on walls and ceilings that belong to a place but stop nobody. [x, y, z] is the middle of the back, size [w, h, d], face: where it looks.
export const fixtures = [
  { kind: 'entrance', x: -17.8, y: 1.3, z: 4.4, size: [4, 2.6, 0.08], face: 'east', mat: 'paintWhite', why: 'glazed main entrance, boarded up from outside, daylight in the gaps' },
  { kind: 'emergencyExit', x: 17.8, y: 1.1, z: 3.7, size: [1.5, 2.2, 0.08], face: 'west', mat: 'paintTeal', why: 'double door for the ambulance, chained' },
  { kind: 'emergencyLight', x: 17.78, y: 2.45, z: 3.7, size: [0.5, 0.2, 0.1], face: 'west', mat: 'paintOchre', why: 'battery light above the exit' },
  { kind: 'clock', x: -12.85, y: 5.2, z: 0, size: [1.5, 1.5, 0.1], face: 'east', mat: 'paintWhite', why: 'hall clock with a sweep hand, stopped; shows west' },
  { kind: 'scoreboard', x: 12.85, y: 5.2, z: 0, size: [4.4, 1.5, 0.14], face: 'west', mat: 'paintRed', why: 'times of the four lanes; shows east' },
  { kind: 'electric', x: -17.8, y: 1.3, z: 9.2, size: [1.6, 1.8, 0.25], face: 'east', mat: 'paintGrey', why: 'main switchboard of the plant' },
  { kind: 'chlorineSign', x: 9.4, y: 2.6, z: 10.6, size: [0.6, 0.4, 0.03], face: 'east', mat: 'paintOchre', why: 'warning at the dosing station' },
];
// Water: where it comes in, where it stands. r is the radius of the wet floor. from: height of the leak.
export const leaks = [
  { x: 2.6, z: -6.2, r: 1.3, from: 8, why: 'roof drain, the reason for the scaffold' }, { x: -0.6, z: -1.9, r: 1.1, from: 8, why: 'same crack, drips into the basin' }, { x: 6.9, z: 0.6, r: 1.8, from: 0, why: 'rain water collects at the deepest point of the basin' },
  { x: 14.6, z: -5, r: 1.2, from: 2.2, why: 'shower pipe' }, { x: 2.7, z: 10, r: 1.4, from: 1.1, why: 'pump seal' }, { x: -15, z: -5.8, r: 0.9, from: 6.6, why: 'window of the stair tower' },
  { x: -7.4, z: 4.9, r: 1.7, from: 8, why: 'gutter of the south windows runs over' }, { x: 8.9, z: 5, r: 1.6, from: 8, why: 'same gutter' }, { x: -9.9, z: -5, r: 1.6, from: 8, why: 'rain through the glass roof, runs to the floor drain' }, { x: 11.4, z: -4.2, r: 1.5, from: 8, why: 'the same on the other side' },
  { x: -4.6, z: 2.6, r: 1.5, from: 8, why: 'missing pane above the shallow end' }, { x: 3, z: -1.2, r: 1.7, from: 8, why: 'missing panes above the middle' },
];
// Every pipe has two ends: circulation of the basin water. For the plant corridor.
export const pipes = ['overflow gutter of the basin > collector pipe under the south deck > pumps', 'pumps > three filters, side by side > heat exchanger', 'heat exchanger > chlorine dosing > inlets in the deep end', 'heat exchanger > hot water > showers'];
