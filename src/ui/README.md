# ARA UI: how to add your part

Each specialist owns one folder: `src/ui/<name>/` with `index.js` exporting `create(ui)` (sync or async, under 6 s; load heavy things later).
Names: `loading hud crosshair menu loadout settings pause feed`. Import your own `style.css` in `index.js`. Do not edit `shell/`, `styles/`, `fallback/`.
If your folder is missing or fails, a stand-in is shown and the game goes on. The object returned by `create` is stored as `ui.modules.<name>`; its optional `update(dt, t)` runs every frame.
`create(ui)` runs BEFORE world, player, weapons, ai, mode and render exist. Read them from `ui.ctx` when you need them and guard every use: `ui.ctx.weapons?.ammo ?? 0`.

## Screens
`ui.screen(name, { mount(el, ui), enter(params, from), leave(), update(dt, t), back() -> true if handled, overlay })`
Shown by game state: `loading`, `menu` (menu), `pause` (paused), `results` (over). Opened on top: `loadout`, `settings`, and `death` (after player:death; set `overlay: true` to keep the dimmed HUD, class `screen--pass` to let the mouse through).
`mount` runs once, on first use. `ui.open(name, params)`, `ui.back()`, `ui.close(name)`. Esc and arrow keys work already; put `data-first` on the control that gets the first focus. Set `ui.capturing = true` while you wait for a key to bind.

## HUD widgets
`ui.widget(name, { slot, order, hz, mount(el, ui), update(dt, t) })` returns `{ el, show(bool), remove() }`.
Slots: top-left top top-right left center right bottom-left bottom bottom-right, or `full` (whole screen: crosshair, damage direction). See them with `?uigrid=1`.
Suggested: compass `top`; round and score `top-left`; minimap `top-left` below it; kill feed `top-right`; health and armour `bottom-left`; ammo `bottom-right`; score popups and announcements `full`.
No layout reads in `update`. Write through `textSlot`, `varSlot`, `flagSlot` from `ui.dom`: they touch the DOM only on change. Animate only transform and opacity. No allocation per frame.

## Services
- `ui.flow`: `start({ loadout, attachments, mode })`, `restart()`, `pause()`, `resume()`, `quit()`, `fullscreen()`. Emits ui:start, ui:pause, ui:resume, ui:quit. Until `ctx.mode` has `handlesUi: true` or `start()`, the shell changes the state itself.
- `ui.prefs`: `commit((settings) => {...})` changes, saves and emits settings:changed. `prefs.ui` = scale, hudOpacity, contrast, reducedMotion, colorVision ('normal' | 'rotgruen' | 'blaugelb'); `prefs.loadout` = primary, secondary, attachments.
- `ui.stage.show({ element, scene, camera, update, exposure })` draws a 3D scene into a DOM area with the game's renderer (transparent, 4x MSAA). The element and everything above the canvas there must be transparent, use `sheet--clear`. Call `stop()` in `leave`.
- `ui.backdrop.use({ update(camera, dt, t) })` takes the camera in the main menu, `use(null)` gives it back.
- `ui.keys`: `name(code)`, `action(id)`, `forAction(id)`; labels follow the real keyboard layout. `ui.sound(id)` plays `ui_<id>`; `data-sfx="click"` on an element does it for you. `ui.notice(text, 'warn')`.
- `ui.components`: button, keycap, hint, sheet, tabs. `ui.icons`: icon, addIcons, mark, wordmark. `ui.names`: weaponName, weaponKind, number, clock.

## Look
Salt white, brine ink, teal enamel, rust. Shape: one notched corner (`.plate`, `--step`), no rounded cards, no pixel steps. Big wide Archivo (`font-stretch` 108-118 %) for titles, narrow (82 %, class `num`) for figures, Martian Mono only for key caps and small technical data.
Colours come from `styles/tokens.css`; use `--foe` and `--good` for enemy and own side, they change with the colour vision setting. Teal is action and own side, rust is danger and enemies.
Sizes in `rem` (1rem = 16 px at 1080p, 32 px at 2160p), thin lines `--hair`. SVG or type only, no bitmap UI, so it is sharp at 4K. German, sentence case, short.

## Test
`node src/ui/dev/shot.mjs <outDir> --size 3840x2160 menu:state=menu set:state=menu\&ui=settings` renders the UI alone with stand-in data in seconds (`dev/preview.html`; states menu, playing, paused, over). `node src/ui/dev/check.mjs <tempDir>` checks the shell's behaviour. In the game, `?ui=settings` opens a screen after loading.
