// The scroll film. One canvas follows the page: leaf, mill, water, whisk, pour, serve.
const sec = document.querySelector('#pour'), stage = sec.querySelector('.stage'), cv = stage.querySelector('canvas'), c = cv.getContext('2d', { alpha: false }), base = new URL('media/', import.meta.url).href;
const words = [...stage.querySelectorAll('.part')], num = stage.querySelector('.num'), rail = [...stage.querySelectorAll('.rail button')], calm = matchMedia('(prefers-reduced-motion: reduce)').matches, narrow = () => innerWidth <= 820;
const N = 6, HOLD = [.5, .5, .5, .5, .5, .9], CLIP = [1.7, 1.5, 1.5, 1.6, 1.5]; // how many screens of scrolling each rest and each clip takes
const AT = [], FROM = []; let sum = 0; for (let i = 0; i < N; i++) { AT[i] = sum; sum += HOLD[i]; if (i < N - 1) { FROM[i] = sum; sum += CLIP[i]; } } sec.style.height = `calc(${sum * 100}svh + 100svh)`;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);

const still = []; const load = i => { return fetch(`${base}k${i + 1}${narrow() ? '-s' : ''}.webp`).then(r => r.blob()).then(createImageBitmap).then(m => { still[i] = m; kick(); }, () => { }); };
/** Frames arrive coarse to fine, so scrolling works before everything is in. */
class Film {
  constructor(i) { this.i = i; this.blobs = new Map(); this.live = new Map(); this.busy = new Set(); this.n = 0; }
  async load(part) {
    const rd = (await fetch(`${base}clip${this.i + 1}-${part}.bin`)).body.getReader(); let buf = new Uint8Array(0);
    const need = async n => { while (buf.length < n) { const { done, value } = await rd.read(); if (done) return false; const b = new Uint8Array(buf.length + value.length); b.set(buf); b.set(value, buf.length); buf = b; } return true; };
    if (!await need(8)) return; let v = new DataView(buf.buffer); const count = v.getUint32(0, true), total = v.getUint32(4, true); if (!await need(8 + count * 8)) return;
    v = new DataView(buf.buffer); const head = Array.from({ length: count }, (_, i) => [v.getUint32(8 + i * 8, true), v.getUint32(12 + i * 8, true)]); buf = buf.slice(8 + count * 8); this.n = total;
    for (const [k, [at, size]] of head.entries()) { if (!await need(size)) return; this.blobs.set(at, new Blob([buf.slice(0, size)], { type: 'image/webp' })); buf = buf.slice(size); if (!(k % 5)) kick(); } kick();
  }
  near(i, map) { let best = -1, d = 1e9; for (const k of map.keys()) { const e = Math.abs(k - i); if (e < d) { d = e; best = k; } } return best; }
  get(i, dir) {
    const list = []; for (let k = -3; k <= 9; k++) { const j = this.near(clamp(Math.round(i + k * (dir < 0 ? -1 : 1)), 0, this.n - 1), this.blobs); if (j >= 0 && !list.includes(j)) list.push(j); }
    for (const j of list) if (!this.live.has(j) && !this.busy.has(j)) { this.busy.add(j); createImageBitmap(this.blobs.get(j)).then(b => { this.live.set(j, b); this.busy.delete(j); kick(); }, () => this.busy.delete(j)); }
    if (this.live.size > 28) for (const k of [...this.live.keys()].sort((a, b) => Math.abs(b - i) - Math.abs(a - i)).slice(0, this.live.size - 24)) { this.live.get(k).close(); this.live.delete(k); }
    const j = this.near(i, this.live); return j < 0 ? null : this.live.get(j);
  }
  drop() { for (const b of this.live.values()) b.close(); this.live.clear(); }
}
const films = Array.from({ length: N - 1 }, (_, i) => new Film(i));

let W = 0, H = 0, D = 1, p = 0, goal = 0, dir = 1, running = false, last = 0;
function measure() { W = stage.clientWidth; H = stage.clientHeight; D = Math.min(devicePixelRatio || 1, W > 2000 ? 1.25 : 2); cv.width = Math.round(W * D); cv.height = Math.round(H * D); }
// On a phone the picture hangs from the top of the screen and each part has its own zoom, so the subject always fits.
const TALL = [.5, .6, .6, .6, .62, .62], MID = [.5, .5, .51, .5, .455, .5];
function place(q) { // q: 0 to 5, whole numbers are the rests
  if (!narrow()) { const s = Math.max(W / 16, H / 9); return { x: (W - 16 * s) / 2, y: (H - 9 * s) * .5, w: 16 * s, h: 9 * s }; }
  const i = Math.min(N - 2, Math.floor(q)), e = ease(clamp((q - i - .1) / .8)), h = H * mix(TALL[i], TALL[i + 1], e), w = h * 16 / 9, m = mix(MID[i], MID[i + 1], e); return { x: W / 2 - w * m, y: H * .055, w, h };
}
const strip = document.createElement('canvas'); strip.width = 12; strip.height = 1; const sc = strip.getContext('2d'); sc.imageSmoothingQuality = 'medium';
/** The plain background carries on above and below the picture, evened out so it shows no streaks. */
function carry(im, y, h, x, top, w, tall) { sc.drawImage(im, 0, y, im.width, h, 0, 0, 12, 1); c.drawImage(strip, 0, 0, 12, 1, x, top, w, tall); }
function put(im, b, a = 1) { if (!im || a <= 0) return; c.globalAlpha = a; c.drawImage(im, b.x, b.y, b.w, b.h); if (b.y > 0) carry(im, 0, 8, b.x, 0, b.w, b.y + 1); const low = b.y + b.h; if (low < H) carry(im, im.height - 9, 8, b.x, low - 1, b.w, H - low + 1); c.globalAlpha = 1; }
function draw() {
  let i = N - 1; while (i > 0 && p < AT[i]) i--; const rest = i === N - 1 || p < FROM[i], t = rest ? 0 : clamp((p - FROM[i]) / CLIP[i]), q = i + t; c.setTransform(D, 0, 0, D, 0, 0); c.imageSmoothingQuality = 'low'; const b = place(q); // 'high' is far too slow on a large sharp screen, and looks the same here
  if (rest || calm) put(still[calm && t > .5 ? i + 1 : i] ?? still[0], b); else { const f = films[i], im = f.n ? f.get(t * (f.n - 1), dir) : null; if (!im) { put(still[i], b); put(still[i + 1], b, ease(t)); } else { put(im, b); if (t < .05) put(still[i], b, 1 - t / .05); if (t > .93) put(still[i + 1], b, ease((t - .93) / .07)); } }
  films.forEach((f, k) => { if (Math.abs(k - q) > 1.6 && f.live.size) f.drop(); });
  words.forEach((w, k) => { const o = k === i && rest ? 1 : k === i ? 1 - clamp(t / .16) : k === i + 1 ? clamp((t - .82) / .16) : 0; w.style.opacity = o; w.style.visibility = o > .01 ? 'visible' : 'hidden'; w.style.setProperty('--go', calm ? 0 : k === i && !rest ? -clamp(t / .16) : k === i + 1 ? 1 - clamp((t - .82) / .16) : 0); w.classList.toggle('live', o > .6); });
  stage.classList.toggle('moved', p > .15); const now = t > .55 ? i + 1 : i; if (num.dataset.n !== String(now)) { num.dataset.n = now; num.textContent = '0' + (now + 1); rail.forEach((r, k) => k === now ? r.setAttribute('aria-current', 'step') : r.removeAttribute('aria-current')); }
}
function step(t) { const dt = Math.min(.1, (t - last) / 1000), was = p; last = t; p = calm ? goal : p + (goal - p) * (1 - Math.exp(-dt * 8)); if (Math.abs(goal - p) < .0008) p = goal; if (p !== was) dir = p - was; draw(); if (p !== goal) requestAnimationFrame(step); else running = false; }
function kick() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(step); } }
const read = () => { goal = clamp((scrollY - sec.offsetTop) / innerHeight, 0, sum); if (scrollY < sec.offsetHeight + innerHeight || running) kick(); };
addEventListener('scroll', read, { passive: true }); let was = 0; addEventListener('resize', () => { if (narrow() && was === innerWidth && Math.abs(H - stage.clientHeight) < 2) return; was = innerWidth; measure(); read(); kick(); });
rail.forEach((r, i) => r.addEventListener('click', () => scrollTo({ top: sec.offsetTop + (AT[i] + HOLD[i] * .4) * innerHeight, behavior: calm ? 'auto' : 'smooth' })));
globalThis.pour = { at: () => p, films, still, AT, FROM, sum, rest: i => sec.offsetTop + (AT[i] + HOLD[i] * .4) * innerHeight };
(async () => {
  measure(); was = innerWidth; read(); p = goal; await load(0); draw(); stage.classList.add('ready'); for (let i = 1; i < N; i++) load(i); if (calm) return;
  const first = clamp(Math.floor(FROM.findIndex(f => f > p - 1.5)), 0, 4), order = films.map((_, i) => (i + first) % films.length); for (const i of order) await films[i].load(1).catch(() => { }); if (!narrow()) for (const i of order) await films[i].load(2).catch(() => { });
})();
