// node src/ui/loadout/check.mjs <outDir> [--size 1920x1080] [--shots name,name] [--game]   Behaviour of the loadout screen plus pictures.
// Uses the UI preview with stand-in data; --game runs the real game instead (slow without a GPU).
import { createRequire } from 'node:module'; import { createServer } from 'vite'; import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('/opt/node22/lib/node_modules/playwright'), a = process.argv.slice(2), out = a[0], opt = (n, d) => (a.includes(n) ? a[a.indexOf(n) + 1] : d);
if (!out) throw new Error('usage: check.mjs <outDir>'); fs.mkdirSync(out, { recursive: true });
const [W, H] = opt('--size', '960x540').split('x').map(Number), shots = opt('--shots', '').split(',').filter(Boolean), game = a.includes('--game'), query = opt('--q', '');
const cacheDir = `${fs.realpathSync(out)}/.vite-${process.pid}`, server = await createServer({ cacheDir, server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, logLevel: 'silent' }); await server.listen();
const base = `http://127.0.0.1:${server.httpServer.address().port}/`, url = game ? `${base}?noai=1&ui=loadout${query}` : `${base}src/ui/dev/preview.html?state=menu&ui=loadout${query}`;
const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); let bad = 0; const ok = (name, pass, more = '') => { if (!pass) bad++; console.log(pass ? 'ok  ' : 'FAIL', name, pass ? '' : JSON.stringify(more)); };
try {
  const pg = await br.newPage({ viewport: { width: W, height: H } }); pg.setDefaultTimeout(80000); await pg.addInitScript(() => { const s = document.createElement('style'); s.textContent = 'vite-error-overlay{display:none}'; addEventListener('DOMContentLoaded', () => document.head.append(s)); });
  pg.on('console', (m) => /loadout|shader|WebGL: INVALID/i.test(m.text()) && ['error', 'warning'].includes(m.type()) && !/KHR_parallel|GPU stall/.test(m.text()) && console.log(`[${m.type()}]`, m.text().slice(0, 900))); pg.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await pg.goto(url); const scene = '__ARA.ui.modules.loadout.scene'; await pg.waitForFunction(`window.__ARA?.ready && ${scene}?.model && !${scene}.scene.environment?.isRenderTargetTexture`); const wait = (ms) => pg.waitForTimeout(ms), kit = () => pg.evaluate(() => __ARA.settings.loadout), text = (q) => pg.locator(q).first().innerText();
  const settle = (ms = 2500) => wait(game ? ms * 2 : ms), snap = async (n) => { if (!shots.includes(n)) return; await pg.screenshot({ path: `${out}/${n}.png`, timeout: 90000 }); console.log('picture', n); };
  if (!shots.length || shots.includes('rest')) { await settle(6000); await snap('rest'); }
  if (!shots.length || shots.includes('part')) {
    await pg.evaluate(() => { const b = document.querySelectorAll('.part')[0]; b.dispatchEvent(new PointerEvent('pointerenter')); }); await settle(); ok('hover previews the change', /anbringen/.test(await text('.spec-sheet__note')) && (await pg.locator('.spec.is-better').count()) > 0 && (await pg.locator('.anchor.is-near').count()) === 1); await snap('part'); await pg.evaluate(() => document.querySelectorAll('.part')[0].dispatchEvent(new PointerEvent('pointerleave')));
  }
  if (!shots.length) {
    await pg.evaluate(() => document.querySelectorAll('.part')[0].click()); ok('attachment is stored', (await kit()).attachments.falk7?.[0] === 'kompensator', await kit()); ok('stored in localStorage', await pg.evaluate(() => JSON.parse(localStorage.getItem('ara.settings.v1')).loadout.attachments.falk7[0] === 'kompensator'));
    await pg.evaluate(() => document.querySelectorAll('.part')[1].click()); ok('one attachment per place', (await kit()).attachments.falk7.join() === 'schalldaempfer', await kit()); await pg.evaluate(() => document.querySelectorAll('.part')[1].click()); ok('second click removes it', (await kit()).attachments.falk7.length === 0);
    const yaw = () => pg.evaluate(() => __ARA.ui.modules.loadout.scene.pose.yaw), y0 = await yaw(); await pg.mouse.move(W * 0.5, H * 0.45); await pg.mouse.down(); await pg.mouse.move(W * 0.62, H * 0.45, { steps: 3 }); await pg.mouse.up(); await wait(700); ok('dragging turns the weapon', Math.abs((await yaw()) - y0) > 0.3, [y0, await yaw()]);
    await pg.evaluate(() => [...document.querySelectorAll('.gun')].at(-1).click()); await pg.waitForFunction(`${scene}.model?.id === 'dorn45'`); ok('sidearm keeps the primary', (await kit()).primary === 'falk7' && (await text('.lo__name')) === 'Dorn 45', await kit());
    await pg.evaluate(() => document.querySelectorAll('.gun')[1].click()); await pg.waitForFunction(`${scene}.model?.id === 'wespe9'`); ok('click carries the weapon', (await kit()).primary === 'wespe9' && (await pg.locator('.gun.is-carried').count()) === 2, await kit());
    await pg.waitForFunction(() => document.querySelectorAll('.gun__shape.is-drawn').length === 6, null, { timeout: 60000 }).then(() => ok('six silhouettes', true), () => ok('six silhouettes', false)); 
    await pg.keyboard.press('ArrowDown'); ok('arrow keys move in the rack', await pg.evaluate(() => document.activeElement.matches('.gun')));
    await pg.keyboard.press('Escape'); await wait(400); ok('Esc goes back and frees the stage', await pg.evaluate(() => __ARA.ui.router.current === 'menu' && !__ARA.ui.stage.active));
    const start = await pg.evaluate(() => new Promise((r) => { __ARA.events.on('ui:start', r); __ARA.ui.open('loadout'); document.querySelector('.lo__foot .btn').click(); })); ok('start uses the choice', start.loadout.join() === 'wespe9,dorn45', start);
    await pg.evaluate(() => { __ARA.settings.loadout = { primary: 'gibtsnicht', secondary: 'falk7', attachments: { falk7: { muzzle: 'laser' } } }; __ARA.ui.open('loadout'); }); ok('broken saved data is ignored', (await text('.lo__name')) === 'Falk 7' && (await pg.locator('.part[aria-pressed=true]').count()) === 0);
  }
  for (const id of ['wespe9', 'brecher12', 'lanze338', 'amboss6', 'dorn45']) if (shots.includes(id)) { await pg.evaluate((n) => { __ARA.ui.close('loadout'); __ARA.ui.open('loadout', { weapon: n }); }, id); await pg.waitForFunction(`${scene}.model?.id === '${id}'`); await settle(4000); await snap(id); }
  const over = await pg.evaluate(() => ['.rack', '.spec-sheet', '.parts'].map((q) => { const e = document.querySelector(q); return e && e.offsetParent ? [q, e.scrollHeight - e.clientHeight, e.scrollWidth - e.clientWidth] : null; }).filter((x) => x && (x[1] > 1 || x[2] > 1))); if (shots.length) ok('nothing is cut off', !over.length, over);
  ok('no errors from this module', !(await pg.evaluate(() => __ARA.errors.some((e) => /loadout/.test(e.name)))));
} catch (e) { ok('run', false, e.message.slice(0, 600)); } finally { await br.close(); await server.close(); fs.rmSync(cacheDir, { recursive: true, force: true }); }
console.log(bad ? `${bad} failed` : 'all good'); process.exitCode = bad ? 1 : 0;
