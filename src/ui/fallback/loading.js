import { wordmark } from '../shell/icons.js';
export function loadingFallback(ui) {
  let bar; const set = (v) => bar?.style.setProperty('--p', v); let value = 0; ui.on('load:progress', (e) => set((value = e.value)));
  return { mount(el, { dom: { h } }) { bar = h('div', { class: 'boot__fill' }); set(value); el.append(h('div', { class: 'boot' }, wordmark(), h('p', { class: 'lead' }, 'Das Salzwerk wird geladen'), h('div', { class: 'boot__track', role: 'progressbar', 'aria-label': 'Ladefortschritt' }, bar))); } };
}
