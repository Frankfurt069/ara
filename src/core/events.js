// Tiny synchronous event bus. Event names and payloads are listed in docs/CONTRACT.md.
export class Events {
  #map = new Map();
  on(name, fn) {
    if (!this.#map.has(name)) this.#map.set(name, new Set());
    this.#map.get(name).add(fn);
    return () => this.#map.get(name)?.delete(fn);
  }
  emit(name, payload) {
    const set = this.#map.get(name);
    if (set) for (const fn of set) { try { fn(payload); } catch (e) { console.error(`[event ${name}]`, e); } }
  }
}
