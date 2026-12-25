// GPU time of a frame through EXT_disjoint_timer_query_webgl2. Results arrive a few frames late; nothing waits for them.
const RING = 6;
export class GpuTimer {
  constructor(renderer, off = false) {
    this.gl = renderer.getContext(); this.ext = off ? null : this.gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.ms = 0; this.open = false; this.head = 0; this.tail = 0;
    this.queries = this.ext ? Array.from({ length: RING }, () => this.gl.createQuery()) : [];
  }
  get available() { return !!this.ext; }
  begin() { if (!this.ext || this.head - this.tail >= RING) return; this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, this.queries[this.head % RING]); this.open = true; }
  end() { if (!this.open) return; this.gl.endQuery(this.ext.TIME_ELAPSED_EXT); this.open = false; this.head++; }
  /** Returns a new measurement in milliseconds, or 0 when none is ready. */
  poll() {
    if (!this.ext || this.tail === this.head) return 0; const { gl, ext } = this, q = this.queries[this.tail % RING];
    if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) return 0; this.tail++;
    const lost = gl.getParameter(ext.GPU_DISJOINT_EXT), ns = gl.getQueryParameter(q, gl.QUERY_RESULT); if (lost || !ns) return 0; return (this.ms = ns / 1e6);
  }
}
