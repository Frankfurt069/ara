// Gas solver and six-way renderer for the picture sheet of the frag explosion. No outside source.
//   gcc -O3 -march=native -ffast-math -fopenmp blast.c -o blast -lm
//   blast sim <ground|air|puff> <seed> <grid> <frames> <seconds> <dir> <limit s>   simulates, writes one volume per frame; stops at the limit, call again to go on
//   blast draw <dir> <first> <last> [turn 0..3] [edge]                                   volume -> f_NNNN_<turn>.raw (512 square, 11 floats: +X +Y +Z -X -Y -Z cover heat u v soot)
// Metres and seconds; x right, y up, z towards the viewer. Staggered velocities, MacCormack advection, red-black SOR.
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include <omp.h>
#define F(i) for (int i = 0; i < n; i++)
#define PAR _Pragma("omp parallel for schedule(dynamic, 4)")
typedef float f32;
static int n; static size_t N; static f32 h, L, ox, oy, oz;
static inline size_t id(int x, int y, int z) { return x + (size_t)n * (y + (size_t)n * z); }
static inline int cl(int a, int lo, int hi) { return a < lo ? lo : a > hi ? hi : a; }
static f32 *field(void) { f32 *p = calloc(N, 4); if (!p) exit(3); return p; }
static inline f32 tri(const f32 *a, f32 x, f32 y, f32 z) {
  const f32 m = n - 1.001f; x = x < 0 ? 0 : x > m ? m : x; y = y < 0 ? 0 : y > m ? m : y; z = z < 0 ? 0 : z > m ? m : z;
  int i = x, j = y, k = z; f32 u = x - i, v = y - j, w = z - k; const f32 *p = a + id(i, j, k), *q = p + (size_t)n * n;
  f32 c = (p[0] * (1 - u) + p[1] * u) * (1 - v) + (p[n] * (1 - u) + p[n + 1] * u) * v, d = (q[0] * (1 - u) + q[1] * u) * (1 - v) + (q[n] * (1 - u) + q[n + 1] * u) * v; return c * (1 - w) + d * w;
}
static inline void bounds(const f32 *a, f32 x, f32 y, f32 z, f32 *lo, f32 *hi) {
  int i = cl(x, 0, n - 2), j = cl(y, 0, n - 2), k = cl(z, 0, n - 2); f32 l = 1e9, m = -1e9; const f32 *p = a + id(i, j, k);
  for (int c = 0; c < 8; c++) { f32 v = p[(c & 1) + (c >> 1 & 1) * n + (size_t)(c >> 2) * n * n]; if (v < l) l = v; if (v > m) m = v; } *lo = l; *hi = m;
}
static inline unsigned hs(int x, int y, int z) { unsigned a = x * 374761393u + y * 668265263u + z * 2147483647u * 3u + 1274126177u * (unsigned)(z ^ y); a = (a ^ (a >> 13)) * 1274126177u; a ^= a >> 16; a *= 2246822519u; return a ^ (a >> 13); }
static inline f32 vn(f32 x, f32 y, f32 z) { // value noise 0..1
  int i = floorf(x), j = floorf(y), k = floorf(z); f32 u = x - i, v = y - j, w = z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w); f32 r = 0;
  for (int c = 0; c < 8; c++) { int a = c & 1, b = c >> 1 & 1, d = c >> 2; r += (hs(i + a, j + b, k + d) & 0xffff) / 65535.f * (a ? u : 1 - u) * (b ? v : 1 - v) * (d ? w : 1 - w); } return r;
}
static f32 fbm(f32 x, f32 y, f32 z, int o) { f32 s = 0, a = .5, t = 0; while (o--) { s += a * vn(x, y, z); t += a; a *= .5; x = x * 2.03f + 17.3f; y = y * 2.03f + 5.1f; z = z * 2.03f + 9.7f; } return s / t; }
static double now(void) { struct timespec t; clock_gettime(CLOCK_MONOTONIC, &t); return t.tv_sec + t.tv_nsec * 1e-9; }
static unsigned rs; static f32 rf(void) { rs ^= rs << 13; rs ^= rs >> 17; rs ^= rs << 5; return rs / 4294967296.f; }

enum { U, V, W, P, SOOT, DUST, HEAT, CX, CY, CZ, NF };
static f32 *f[NF], *t1, *t2, *t3; static int ground, puff, seed;
typedef struct { f32 x, y, z, u, v, w, r, m; } Clump; static Clump cp[128]; static int nc;
typedef struct { double t; int frame, step; unsigned rs; int nc; Clump cp[128]; } State; static State st;

static inline void vel(f32 x, f32 y, f32 z, f32 *o) { o[0] = tri(f[U], x + .5f, y, z); o[1] = tri(f[V], x, y + .5f, z); o[2] = tri(f[W], x, y, z + .5f); } // cell index space
// off: where the values of this field sit inside the cell
static void advect(const f32 *a, f32 *out, f32 dt, f32 dx, f32 dy, f32 dz, int exact) {
  const f32 s = dt / h;
  if (!exact) { PAR F(z) F(y) F(x) { f32 v[3], m[3], X = x + dx, Y = y + dy, Z = z + dz; vel(X, Y, Z, v); vel(X - .5f * s * v[0], Y - .5f * s * v[1], Z - .5f * s * v[2], m); out[id(x, y, z)] = tri(a, x - s * m[0], y - s * m[1], z - s * m[2]); } return; }
  PAR F(z) F(y) F(x) { f32 v[3], m[3], X = x + dx, Y = y + dy, Z = z + dz; vel(X, Y, Z, v); vel(X - .5f * s * v[0], Y - .5f * s * v[1], Z - .5f * s * v[2], m); t3[id(x, y, z)] = tri(a, x - s * m[0], y - s * m[1], z - s * m[2]); }
  PAR F(z) F(y) F(x) {
    f32 v[3], m[3], b[3], X = x + dx, Y = y + dy, Z = z + dz, lo, hi; vel(X, Y, Z, v); vel(X - .5f * s * v[0], Y - .5f * s * v[1], Z - .5f * s * v[2], m); vel(X + .5f * s * v[0], Y + .5f * s * v[1], Z + .5f * s * v[2], b);
    size_t i = id(x, y, z); if (v[0] * v[0] + v[1] * v[1] + v[2] * v[2] < .16f && f[SOOT][i] + f[DUST][i] < 1e-4f) { out[i] = t3[i]; continue; } f32 back = tri(t3, x + s * b[0], y + s * b[1], z + s * b[2]), r = t3[i] + .5f * (a[i] - back), px = x - s * m[0], py = y - s * m[1], pz = z - s * m[2]; bounds(a, px, py, pz, &lo, &hi); out[i] = r < lo || r > hi ? t3[i] : r;
  }
}
static void carry(f32 **a, f32 **out, f32 dt) { // soot, dust, heat (sharp) and the three coordinates along one common path
  const f32 s = dt / h; static f32 *q[3]; if (!q[0]) for (int k = 0; k < 3; k++) q[k] = field();
  PAR F(z) F(y) F(x) { f32 v[3], m[3]; size_t i = id(x, y, z); vel(x, y, z, v); vel(x - .5f * s * v[0], y - .5f * s * v[1], z - .5f * s * v[2], m); f32 X = x - s * m[0], Y = y - s * m[1], Z = z - s * m[2]; for (int k = 0; k < 3; k++) { q[k][i] = tri(a[k], X, Y, Z); out[k + 3][i] = tri(a[k + 3], X, Y, Z); } }
  PAR F(z) F(y) F(x) { size_t i = id(x, y, z); if (q[0][i] + q[1][i] + q[2][i] + a[0][i] + a[1][i] < 1e-5f) { for (int k = 0; k < 3; k++) out[k][i] = q[k][i]; continue; }
    f32 v[3], m[3], b[3]; vel(x, y, z, v); vel(x - .5f * s * v[0], y - .5f * s * v[1], z - .5f * s * v[2], m); vel(x + .5f * s * v[0], y + .5f * s * v[1], z + .5f * s * v[2], b);
    for (int k = 0; k < 3; k++) { f32 lo, hi, r = q[k][i] + .5f * (a[k][i] - tri(q[k], x + s * b[0], y + s * b[1], z + s * b[2])); bounds(a[k], x - s * m[0], y - s * m[1], z - s * m[2], &lo, &hi); out[k][i] = r < lo || r > hi ? q[k][i] : r; } }
}
static void swap(int a, f32 **b) { f32 *c = f[a]; f[a] = *b; *b = c; }
static void project(f32 dt, f32 *div) {
  const f32 w = 1.88f; f32 *p = f[P]; (void)dt;
  for (int it = 0; it < 44; it++) for (int c = 0; c < 2; c++) PAR for (int z = 1; z < n - 1; z++) for (int y = 0; y < n - 1; y++) for (int x = 1 + ((1 + y + z + c) & 1); x < n - 1; x += 2) {
    size_t i = id(x, y, z); f32 s = p[i - 1] + p[i + 1] + p[i + n] + p[i - (size_t)n * n] + p[i + (size_t)n * n], k = 6; if (y) s += p[i - n]; else if (ground) k = 5; p[i] += w * ((s - div[i]) / k - p[i]);
  }
  PAR for (int z = 1; z < n; z++) for (int y = 0; y < n; y++) for (int x = 1; x < n; x++) { size_t i = id(x, y, z); f[U][i] -= (p[i] - p[i - 1]) / h; f[W][i] -= (p[i] - p[i - (size_t)n * n]) / h; if (y) f[V][i] -= (p[i] - p[i - n]) / h; else if (ground) f[V][i] = 0; }
}
static void confine(f32 eps, f32 dt) { // keeps small swirls alive that the grid would swallow
  f32 *a = t1, *b = t2, *c = t3; size_t S = (size_t)n * n; f32 k = .5f / h;
  PAR for (int z = 1; z < n - 1; z++) for (int y = 1; y < n - 1; y++) for (int x = 1; x < n - 1; x++) { size_t i = id(x, y, z); a[i] = k * (f[W][i + n] - f[W][i - n] - f[V][i + S] + f[V][i - S]); b[i] = k * (f[U][i + S] - f[U][i - S] - f[W][i + 1] + f[W][i - 1]); c[i] = k * (f[V][i + 1] - f[V][i - 1] - f[U][i + n] + f[U][i - n]); }
#define MAG(i) sqrtf(a[i] * a[i] + b[i] * b[i] + c[i] * c[i])
  PAR for (int z = 2; z < n - 2; z++) for (int y = 2; y < n - 2; y++) for (int x = 2; x < n - 2; x++) { size_t i = id(x, y, z); f32 d = f[SOOT][i] + f[DUST][i]; if (d < .004f) continue; f32 gx = MAG(i + 1) - MAG(i - 1), gy = MAG(i + n) - MAG(i - n), gz = MAG(i + S) - MAG(i - S), l = 1 / (sqrtf(gx * gx + gy * gy + gz * gz) + 1e-3f), e = eps * h * dt; if (e * MAG(i) > .8f) e = .8f / MAG(i); gx *= l; gy *= l; gz *= l; f[U][i] += e * (gy * c[i] - gz * b[i]); f[V][i] += e * (gz * a[i] - gx * c[i]); f[W][i] += e * (gx * b[i] - gy * a[i]); }
}
static void setup(void) {
  rs = 7919u * seed + 77; for (int i = 0; i < 9; i++) rf();
  F(z) F(y) F(x) { size_t i = id(x, y, z); f[CX][i] = x * h; f[CY][i] = y * h; f[CZ][i] = z * h; }
  if (puff) { f32 R = L * .19f; PAR F(z) F(y) F(x) { size_t i = id(x, y, z); f32 X = x * h - ox, Y = y * h - oy, Z = z * h - oz, r = sqrtf(X * X + Y * Y + Z * Z), k = 1.5f / R, o = seed * 31.7f, b = fbm(X * k + o, Y * k + 40, Z * k + 11, 4); f32 d = (R * (.55f + .9f * b) - r) / (R * .16f); d = d < 0 ? 0 : d > 1 ? 1 : d; f[SOOT][i] = d; f[HEAT][i] = d * b; k = 2.2f / R; f32 a = 9 * exp(-r * r / (R * R * 2.2f)); f[U][i] = a * (fbm(X * k + o, Y * k, Z * k, 3) - .5f) * 2 + X / R * 2.2f * (r < R * 1.3f); f[V][i] = a * (fbm(X * k + o, Y * k + 71, Z * k, 3) - .5f) * 2 + Y / R * 2.2f * (r < R * 1.3f); f[W][i] = a * (fbm(X * k + o, Y * k, Z * k + 53, 3) - .5f) * 2 + Z / R * 2.2f * (r < R * 1.3f); } return; }
  nc = ground ? 54 : 40;
  for (int i = 0; i < nc; i++) { f32 a = rf() * 6.2832f, e = ground ? .16f + 1.36f * powf(rf(), .85f) : asinf(rf() * 2 - 1), s = (ground ? 11 : 9) + 20 * rf() * rf() + (ground ? 9 * sinf(e) : 0); Clump *c = cp + i; c->u = cosf(a) * cosf(e) * s; c->v = sinf(e) * s; c->w = sinf(a) * cosf(e) * s; c->x = ox + c->u * .009f; c->y = oy + fabsf(c->v) * .004f * (ground ? 1 : c->v > 0 ? 1 : -1); c->z = oz + c->w * .009f; c->r = h * (1.5f + 2.6f * rf() * rf()); c->m = .35f + .65f * rf(); }
}
static void sources(f32 t, f32 dt, f32 *div) {
  memset(div, 0, N * 4); if (puff) return;
  const f32 tau = .020f, Vol = ground ? 2.0f : 2.6f, R = .30f, end = .055f; f32 Q = t < end ? Vol / tau * exp(-t / tau) : 0, k = seed * 13.1f;
  // hot gas: a lobed ball that swells
  if (t < end) { double vol = 0; _Pragma("omp parallel for reduction(+:vol)") F(z) F(y) F(x) { f32 X = x * h - ox, Y = y * h - oy, Z = z * h - oz, r2 = X * X + Y * Y + Z * Z; if (r2 > .36f) continue; f32 r = sqrtf(r2) + 1e-4f, l = fbm(X / r * 2.1f + k, Y / r * 2.1f + 7, Z / r * 2.1f, 3); if (r > R * (.35f + 1.35f * l)) continue; f32 e = l * l * l * 8 * (.4f + 1.2f * vn(X * 14 + k, Y * 14, Z * 14)); div[id(x, y, z)] = e; vol += e * h * h * h; size_t i = id(x, y, z); f[SOOT][i] = 1; f[HEAT][i] = 1; }
    _Pragma("omp parallel for schedule(dynamic, 65536)") for (size_t i = 0; i < N; i++) if (div[i] > 0) div[i] *= Q / vol; }
  // clumps of dirt thrown out, each with a trail
  for (int i = 0; i < nc; i++) { Clump *c = cp + i; if (c->m <= .02f) continue; int q = (int)ceilf(sqrtf(c->u * c->u + c->v * c->v + c->w * c->w) * dt / (h * .8f)); if (q < 1) q = 1; f32 e = dt / q;
    for (int s = 0; s < q; s++) { f32 sp = sqrtf(c->u * c->u + c->v * c->v + c->w * c->w), d = 1 / (1 + e * (.055f / c->r * .1f * sp + 1.1f)); c->u *= d; c->v = c->v * d - 9.8f * e; c->w *= d; c->x += c->u * e; c->y += c->v * e; c->z += c->w * e; if (ground && c->y < oy) { c->m = 0; break; } c->m *= exp(-e * 2.4f);
      int g = (int)ceilf(c->r / h) + 1, X = c->x / h, Y = c->y / h, Z = c->z / h; for (int z = Z - g; z <= Z + g + 1; z++) for (int y = Y - g; y <= Y + g + 1; y++) for (int x = X - g; x <= X + g + 1; x++) { if (x < 2 || y < 0 || z < 2 || x > n - 3 || y > n - 3 || z > n - 3) continue; f32 dx = x * h - c->x, dy = y * h - c->y, dz = z * h - c->z, a = 1 - sqrtf(dx * dx + dy * dy + dz * dz) / c->r; if (a <= 0) continue; a = a * (3 - 2 * a) * a * 2; if (a > 1) a = 1; size_t j = id(x, y, z); f32 D = a * c->m; if (f[DUST][j] < D) f[DUST][j] += (D - f[DUST][j]) * .6f; f32 b = .34f * a; f[U][j] += (c->u - f[U][j]) * b; f[V][j] += (c->v - f[V][j]) * b; f[W][j] += (c->w - f[W][j]) * b; if (t < .02f) f[HEAT][j] = fmaxf(f[HEAT][j], .7f * a); } } }
  // the ground jet rips dust off the floor
  if (ground) PAR F(z) for (int y = 0; y * h < .10f; y++) F(x) { size_t i = id(x, y, z); f32 q = exp(-dt * 5); f[U][i] *= q; f[W][i] *= q; } // the floor brakes
  if (ground && t < .5f) for (int y = 0; y < 3; y++) PAR F(z) F(x) { size_t i = id(x, y, z); f32 s = hypotf(f[U][i], f[W][i]); if (s < 1.6f || x < 3 || z < 3 || x > n - 4 || z > n - 4) continue; f32 X = x * h - ox, Z = z * h - oz, r = sqrtf(X * X + Z * Z) + .01f, m = fbm(X / r * 4 + k, Z / r * 4, r * 1.2f, 3); m = (m - .44f) * 4; if (m < 0) m = 0; f32 a = dt * s * 3.2f * m * (r < .35f ? 0 : 1) * exp(-t * 6); f32 D = f[DUST][i] + a; f[DUST][i] = D > .8f ? fmaxf(.8f, f[DUST][i]) : D; }
}
static f32 speed(void) { f32 m = 0; _Pragma("omp parallel for reduction(max:m)") for (size_t i = 0; i < N; i++) { f32 s = f[U][i] * f[U][i] + f[V][i] * f[V][i] + f[W][i] * f[W][i]; if (s > m) m = s; } return sqrtf(m); }
static void dump(const char *dir, const char *name, int number) { char p[512], q[520]; snprintf(p, 512, "%s/%s", dir, name); if (number >= 0) snprintf(p, 512, "%s/%s_%04d", dir, name, number); snprintf(q, 520, "%s.tmp", p); FILE *o = fopen(q, "wb"); if (number < 0) { fwrite(&st, sizeof st, 1, o); for (int i = 0; i < NF; i++) fwrite(f[i], 4, N, o); } else { int keep[] = { SOOT, DUST, HEAT, CX, CY, CZ, U, V, W }; unsigned short *b = malloc(N * 2); for (int k = 0; k < 9; k++) { f32 a = 1e9, m = -1e9; for (size_t i = 0; i < N; i++) { if (f[keep[k]][i] < a) a = f[keep[k]][i]; if (f[keep[k]][i] > m) m = f[keep[k]][i]; } f32 r = 65535 / (m - a + 1e-9f); _Pragma("omp parallel for schedule(dynamic, 65536)") for (size_t i = 0; i < N; i++) b[i] = (f[keep[k]][i] - a) * r + .5f; fwrite(&a, 4, 1, o); fwrite(&m, 4, 1, o); fwrite(b, 2, N, o); } free(b); } fclose(o); rename(q, p); }
static void setsize(void) { N = (size_t)n * n * n; L = puff ? 3.2f : ground ? 6.4f : 6.0f; h = L / n; ox = oz = L * .5f; oy = puff ? L * .47f : ground ? .06f : L * .5f; }
static int sim(char **a) {
  ground = !strcmp(a[0], "ground"); puff = !strcmp(a[0], "puff"); seed = atoi(a[1]); n = atoi(a[2]); int frames = atoi(a[3]); double T = atof(a[4]), t0 = now(), limit = atof(a[6]); const char *dir = a[5]; char p[512]; setsize();
  for (int i = 0; i < NF; i++) f[i] = field(); t1 = field(); t2 = field(); t3 = field(); f32 *div = field();
  snprintf(p, 512, "%s/meta", dir); FILE *o = fopen(p, "w"); fprintf(o, "%d %d %d %d %d %g\n", n, ground, puff, seed, frames, T); fclose(o);
  snprintf(p, 512, "%s/state", dir); if ((o = fopen(p, "rb"))) { if (fread(&st, sizeof st, 1, o) != 1) return 4; for (int i = 0; i < NF; i++) if (fread(f[i], 4, N, o) != N) return 4; fclose(o); rs = st.rs; nc = st.nc; memcpy(cp, st.cp, sizeof cp); } else setup();
  while (st.frame < frames) {
    double k = (double)st.frame / (frames - 1), due = puff ? T * k : T * k * k + .0012; // the first frames lie close together, the last ones far apart
    f32 vm = speed(), dt = fminf(.016f, 3.2f * h / (vm + .1f)); if (st.t < .03 && !puff) dt = fminf(dt, .0007f + (f32)st.t * .06f); int hit = 0; if (st.t + dt >= due - 1e-7) { dt = due - st.t; hit = 1; if (dt < 1e-6f) dt = 1e-6f; }
    sources(st.t, dt, div); confine(puff ? 4.f : 6.f * exp(-(f32)st.t * 2) + 1.5f, dt);
    _Pragma("omp parallel for schedule(dynamic, 65536)") for (size_t i = 0; i < N; i++) { f32 b = f[HEAT][i] * (puff ? 5 : 24) - f[DUST][i] * 1.6f; f[V][i] += dt * b; f[HEAT][i] *= exp(-dt * (puff ? .8f : 7.5f + 9 * (1 - f[SOOT][i]))); f[SOOT][i] *= exp(-dt * .35f); f[DUST][i] *= exp(-dt * .5f); if (f[DUST][i] < 1e-5f) f[DUST][i] = 0; }
    PAR F(z) F(y) F(x) { int e = cl(x < n - 1 - x ? x : n - 1 - x, 0, 999), g = z < n - 1 - z ? z : n - 1 - z; if (g < e) e = g; g = n - 1 - y; if (!ground && y < g) g = y; if (g < e) e = g; f32 q = (f32)e / (n * .13f); if (q >= 1) continue; q = 1 - q; size_t i = id(x, y, z); f32 a = exp(-dt * q * q * 60); f[U][i] *= a; f[V][i] *= a; f[W][i] *= a; a = exp(-dt * q * q * 25); f[SOOT][i] *= a; f[DUST][i] *= a; f[HEAT][i] *= a; }
    PAR for (int z = 0; z < n - 1; z++) F(y) for (int x = 0; x < n - 1; x++) { size_t i = id(x, y, z); f32 d = (y < n - 1 ? f[U][i + 1] - f[U][i] + f[V][i + n] - f[V][i] + f[W][i + (size_t)n * n] - f[W][i] : 0) / h; div[i] = (d - div[i]) * h * h; }
    project(dt, div);
    if (dt > 1e-6f) { f32 *a, *b, *c; a = t1; b = t2; c = div; advect(f[U], a, dt, -.5f, 0, 0, 1); advect(f[V], b, dt, 0, -.5f, 0, 1); advect(f[W], c, dt, 0, 0, -.5f, 1); /* scalars move with the field that moved the velocities */
      f32 *old[3] = { f[U], f[V], f[W] }; static f32 *to[6]; if (!to[0]) for (int q = 0; q < 6; q++) to[q] = field(); carry(f + SOOT, to, dt); for (int q = 0; q < 6; q++) swap(SOOT + q, to + q); f[U] = a; f[V] = b; f[W] = c; t1 = old[0]; t2 = old[1]; div = old[2]; }
    st.t += dt; st.step++; if (hit) { dump(dir, "v", st.frame); printf("frame %d t %.4f step %d vmax %.1f  %.0f s\n", st.frame, st.t, st.step, vm, now() - t0); fflush(stdout); st.frame++; }
    if (now() - t0 > limit) break;
  }
  st.rs = rs; st.nc = nc; memcpy(st.cp, cp, sizeof cp); dump(dir, "state", -1); printf(st.frame >= frames ? "finished\n" : "more\n"); return 0;
}
// ---- drawing: sharper than the grid, fine structure from noise in coordinates that moved with the gas
static f32 cube(const f32 *a, f32 x, f32 y, f32 z) { return tri(a, x, y, z); }
static int draw(char **a, int argc) {
  const char *dir = a[0]; int first = atoi(a[1]), last = atoi(a[2]), turn = argc > 3 ? atoi(a[3]) : 0, frames; double T; char p[512]; snprintf(p, 512, "%s/meta", dir); FILE *o = fopen(p, "r"); if (!o || fscanf(o, "%d %d %d %d %d %lf", &n, &ground, &puff, &seed, &frames, &T) != 6) return 4; fclose(o); setsize();
  f32 *g[9], *den = field(), *sum[6]; for (int i = 0; i < 9; i++) g[i] = field(); for (int i = 0; i < 6; i++) sum[i] = field(); unsigned short *b = malloc(N * 2); int m = argc > 4 ? atoi(a[4]) : 512; f32 *img = malloc((size_t)m * m * 11 * 4);
  for (int fr = first; fr <= last; fr++) {
    snprintf(p, 512, "%s/v_%04d", dir, fr); if (!(o = fopen(p, "rb"))) { printf("missing %s\n", p); return 5; } for (int k = 0; k < 9; k++) { f32 r[2]; if (fread(r, 4, 2, o) != 2 || fread(b, 2, N, o) != N) return 4; f32 s = (r[1] - r[0]) / 65535; f32 *q = g[k], a0 = r[0]; _Pragma("omp parallel for schedule(dynamic, 65536)") for (size_t i = 0; i < N; i++) q[i] = b[i] * s + a0; } fclose(o);
    const f32 sg = puff ? 7.f : 6.5f, fq = puff ? 9.f : 6.f; double k0 = (double)fr / (frames - 1), k1 = (double)(fr + 1) / (frames - 1), gap = puff ? T / (frames - 1) : T * (k1 * k1 - k0 * k0);
    // density with fine structure, on the grid, for the light sums
#define FINE(d, c0, c1, c2, oct) ({ f32 q_ = fbm((c0) * fq + 3, (c1) * fq, (c2) * fq, oct), r_ = 1 - fabsf(2 * vn((c0) * fq * 1.9f, (c1) * fq * 1.9f + 50, (c2) * fq * 1.9f) - 1), v_ = (d) - (.62f * q_ + .24f * r_ - .20f) * .85f * (1.15f - fminf(1, (d) * .75f)); v_ = v_ < 0 ? 0 : v_ * 1.7f; v_ > 1.5f ? 1.5f : v_; })
    _Pragma("omp parallel for schedule(dynamic, 65536)") for (size_t i = 0; i < N; i++) { f32 d = g[0][i] * 1.05f + g[1][i]; den[i] = d < .006f ? 0 : FINE(d, g[3][i], g[4][i], g[5][i], 3); }
    size_t S = (size_t)n * n; f32 q = sg * h;
    PAR F(z) F(y) { f32 s = 0; F(x) { size_t i = id(x, y, z); sum[3][i] = s + .5f * q * den[i]; s += q * den[i]; } s = 0; for (int x = n - 1; x >= 0; x--) { size_t i = id(x, y, z); sum[0][i] = s + .5f * q * den[i]; s += q * den[i]; } }
    PAR F(z) F(x) { f32 s = 0; F(y) { size_t i = id(x, y, z); sum[4][i] = s + .5f * q * den[i]; s += q * den[i]; } s = 0; for (int y = n - 1; y >= 0; y--) { size_t i = id(x, y, z); sum[1][i] = s + .5f * q * den[i]; s += q * den[i]; } }
    PAR F(y) F(x) { f32 s = 0; F(z) { size_t i = id(x, y, z); sum[5][i] = s + .5f * q * den[i]; s += q * den[i]; } s = 0; for (int z = n - 1; z >= 0; z--) { size_t i = id(x, y, z); sum[2][i] = s + .5f * q * den[i]; s += q * den[i]; } } (void)S;
    // turn: the viewer walks around the volume, for more pictures out of one run. right, viewer axes per turn
    static const int AX[4][4] = { { 1, 0, 0, 1 }, { 0, -1, 1, 0 }, { -1, 0, 0, -1 }, { 0, 1, -1, 0 } }; const int *A = AX[turn]; // right = (A0, A1), viewer = (A2, A3) in x,z
    static const int LI[4][6] = { { 0, 1, 2, 3, 4, 5 }, { 5, 1, 0, 2, 4, 3 }, { 3, 1, 5, 0, 4, 2 }, { 2, 1, 3, 5, 4, 0 } }; const int *I = LI[turn];
    _Pragma("omp parallel for schedule(dynamic, 4)") for (int j = 0; j < m; j++) for (int i = 0; i < m; i++) {
      f32 r = (i + .5f) / m * n - .5f - (n - 1) * .5f, y = (m - 1 - j + .5f) / m * n - .5f, Tr = 1, c[6] = { 0 }, al = 0, he = 0, mu = 0, mv = 0, so = 0, st_ = .5f, qs = sg * h * st_;
      for (int s = 0; s < 2 * n && Tr > .004f; s++) {
        f32 w = (n - 1) * .5f - s * st_, x = (n - 1) * .5f + A[0] * r + A[2] * w, z = (n - 1) * .5f + A[1] * r + A[3] * w, S0 = cube(g[0], x, y, z), D0 = cube(g[1], x, y, z), d = S0 * 1.05f + D0, H = cube(g[2], x, y, z); if (d < .01f && H < .02f) continue;
        f32 v = d < .01f ? 0 : FINE(d, cube(g[3], x, y, z), cube(g[4], x, y, z), cube(g[5], x, y, z), 5), e = expf(-qs * v), k = Tr * (1 - e); al += k; so += k * S0 / (d + 1e-5f);
        for (int l = 0; l < 6; l++) { f32 tau = cube(sum[I[l]], x, y, z); c[l] += k * (.58f * expf(-tau * .8f) + .30f * expf(-tau * .22f) + .12f * expf(-tau * .05f)); }
        he += Tr * st_ * h * H * sqrtf(H) * (1.3f - .5f * fminf(v, 1)) * 24; f32 vx = cube(g[6], x, y, z), vz = cube(g[8], x, y, z); mu += k * (vx * A[0] + vz * A[1]); mv += k * cube(g[7], x, y, z); Tr *= e;
      }
      { f32 e = fminf(fminf(i, m - 1 - i), ground ? (f32)j : fminf(j, m - 1 - j)) / (m * .06f); e = e < 1 ? e * e * (3 - 2 * e) : 1; al *= e; he *= e; for (int l = 0; l < 6; l++) c[l] *= e; mu *= e; mv *= e; so *= e; }
      f32 *px = img + ((size_t)j * m + i) * 11, ia = 1 / fmaxf(al, 1e-4f); for (int l = 0; l < 6; l++) px[l] = c[l] * ia; px[6] = al; px[7] = 1 - expf(-he); px[8] = mu * ia * gap / L; px[9] = -mv * ia * gap / L; px[10] = so * ia;
    }
    snprintf(p, 512, "%s/f_%04d_%d.raw", dir, fr, turn); o = fopen(p, "wb"); fwrite(img, 44, (size_t)m * m, o); fclose(o); printf("drew %d\n", fr); fflush(stdout);
  }
  return 0;
}
int main(int c, char **a) { if (c > 8 && !strcmp(a[1], "sim")) return sim(a + 2); if (c > 4 && !strcmp(a[1], "draw")) return draw(a + 2, c - 2); fprintf(stderr, "see the top of blast.c\n"); return 2; }
