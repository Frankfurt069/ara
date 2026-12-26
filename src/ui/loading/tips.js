// Hints for the loading screen. {action} becomes the player's own key; a hint whose key is not assigned is left out.
// Every sentence describes something the game really does: check src/player, src/weapons and src/modes before you change one.
export const TIPS = [
  'Drück im Sprint {crouch}, dann rutschst du in die nächste Deckung.',
  '{jump} bringt dich auch über Mauern: Lauf auf die Kante zu und drück die Taste, du kletterst von selbst.',
  '{light} schaltet Laser oder Waffenlampe aus und wieder ein.',
  'Lade mit {reload} nach, bevor das Magazin leer ist. Das geht schneller als mit leerer Waffe.',
  'Panzerplatten wachsen nicht nach. Setz mit {plate} eine neue ein, sobald du in Deckung bist.',
  'Halte {grenade} gedrückt, um die Granate zurückzuhalten. Der Zünder läuft schon in deiner Hand.',
  'Magazin leer mitten im Gefecht? Die Pistole auf {weapon2} ist schneller bereit als ein neues Magazin.',
  'Mit {ads} zielst du genauer, läufst aber langsamer. Ziel erst, wenn du stehst oder Deckung hast.',
  'Bleibst du eine Weile ohne Treffer, erholt sich deine Gesundheit von selbst.',
  'Von der Förderbrücke siehst du den ganzen Kristallhof. Der Hof sieht dich aber auch.',
  'Nach jeder Schicht kommt Nachschub. Nutz die Pause, um nachzuladen und die Stellung zu wechseln.',
];
// Control overview: [text, actions]. The first group starts with the four movement keys, drawn as they lie on the keyboard.
export const CONTROLS = [
  [['Sprinten', ['sprint']], ['Springen, klettern', ['jump']], ['Ducken, rutschen', ['crouch']], ['Hinlegen', ['prone']]],
  [['Schießen', ['fire']], ['Zielen', ['ads']], ['Nachladen', ['reload']], ['Nahkampf', ['melee']]],
  [['Granate', ['grenade']], ['Rauch', ['tactical']], ['Panzerplatte', ['plate']], ['Waffe wechseln', ['weapon1', 'weapon2']]],
];
