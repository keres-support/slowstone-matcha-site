// Shared by every page: phone menu, bag, drink choices, the mill counter, opening hours.
import goods from './goods.js?v=8069120a';
const $ = (s, el = document) => el.querySelector(s), all = (s, el = document) => [...el.querySelectorAll(s)], root = document.documentElement, base = new URL('media/', import.meta.url).href;
const usd = n => '$' + (n % 1 ? n.toFixed(2) : n), ITEMS = new Map([...goods.drinks, ...goods.food, ...goods.tins].map(x => [x.id, x])), LISTS = [goods.MILK, goods.SWEET, goods.TEA], NAMES = ['Milk', 'Sweetness', 'Strength'];

const menu = $('#menu'); menu.addEventListener('click', () => { const on = root.classList.toggle('open'); menu.setAttribute('aria-expanded', on); menu.textContent = on ? 'Close' : 'Menu'; });
addEventListener('keydown', e => { if (e.key === 'Escape' && root.classList.contains('open')) menu.click(); });

/* ---------- bag: kept in this browser only ---------- */
let bag = []; try { bag = JSON.parse(localStorage.getItem('slowstone-bag') || '[]').filter(l => ITEMS.has(l.id) && l.n > 0); } catch { }
const cost = (id, o) => ITEMS.get(id).price + (o ? o.reduce((s, k, i) => s + (k == null ? 0 : LISTS[i][k][1]), 0) : 0), save = () => { try { localStorage.setItem('slowstone-bag', JSON.stringify(bag)); } catch { } };
const words = o => o ? o.map((k, i) => k == null ? '' : LISTS[i][k][0]).filter(Boolean).map((t, i) => i ? t[0].toLowerCase() + t.slice(1) : t).join(', ') : '', box = $('#bag'), say = $('#say'); let quiet = 0;
function paint() {
  const n = bag.reduce((s, l) => s + l.n, 0), b = $('#bagb b'); b.textContent = n; $('#bagb').setAttribute('aria-label', `Bag, ${n} ${n === 1 ? 'thing' : 'things'}`);
  $('ul', box).innerHTML = bag.map((l, i) => `<li><img src="${base}${l.id}.webp" width="96" height="120" alt=""><div><b>${ITEMS.get(l.id).name}</b>${l.o ? `<small>${words(l.o)}</small>` : ''}<span class="qty"><button type="button" data-i="${i}" data-d="-1" aria-label="One fewer ${ITEMS.get(l.id).name}">&minus;</button><i>${l.n}</i><button type="button" data-i="${i}" data-d="1" aria-label="One more ${ITEMS.get(l.id).name}">+</button></span></div><em>${usd(cost(l.id, l.o) * l.n)}</em></li>`).join('');
  $('.sum', box).innerHTML = n ? `<p><span>Total</span><b>${usd(bag.reduce((s, l) => s + cost(l.id, l.o) * l.n, 0))}</b></p><button type="button" class="btn" id="pay">Check out</button><p class="demo">This is a demo. Slowstone is not a real place and nothing is sold here.</p>` : `<p class="none">Nothing in it yet.</p><a class="btn" href="${new URL('menu/', import.meta.url).href}">Look at the menu</a>`;
}
function put(id, o) { const k = words(o), l = bag.find(x => x.id === id && words(x.o) === k); if (l) l.n++; else bag.push({ id, o, n: 1 }); save(); paint(); say.textContent = `${ITEMS.get(id).name} is in your bag`; say.classList.add('on'); clearTimeout(quiet); quiet = setTimeout(() => say.classList.remove('on'), 2600); const b = $('#bagb'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
$('#bagb').addEventListener('click', () => { if (root.classList.contains('open')) menu.click(); box.showModal(); });
box.addEventListener('click', e => {
  const t = e.target; if (t === box || t.closest('.x')) return box.close(); const q = t.closest('[data-d]');
  if (q) { const i = +q.dataset.i, d = q.dataset.d, l = bag[i]; l.n += +d; if (l.n < 1) bag.splice(i, 1); save(); paint(); ($(`[data-i="${i}"][data-d="${d}"]`, box) ?? $('.x', box)).focus(); }
  if (t.id === 'pay') t.outerHTML = '<p class="done" role="status" tabindex="-1">On a real site the payment page opens here.</p>';
});
document.addEventListener('click', e => { const a = e.target.closest('[data-add]'), m = e.target.closest('[data-mix]'); if (a) put(a.dataset.add); if (m) mix(m.dataset.mix); });

/* ---------- choosing a drink ---------- */
const box2 = $('#mix');
function mix(id) {
  const d = ITEMS.get(id), o = [d.milk ? 0 : null, 0, id === 'hojicha' ? null : 0];
  box2.innerHTML = `<img src="${base}${id}.webp" width="960" height="1200" alt="${d.alt}"><form method="dialog"><button type="button" class="x" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button><h2>${d.name}</h2><p>${d.text}</p>${o.map((v, i) => v == null ? '' : `<fieldset><legend>${NAMES[i]}</legend><div>${LISTS[i].map(([t, c], k) => `<label><input type="radio" name="o${i}" value="${k}"${k ? '' : ' checked'}><span>${t}${c ? ` <small>+${usd(c)}</small>` : ''}</span></label>`).join('')}</div></fieldset>`).join('')}<button type="submit" class="btn">Add to bag, <span>${usd(d.price)}</span></button></form>`;
  const f = $('form', box2); f.addEventListener('change', e => { o[+e.target.name[1]] = +e.target.value; $('.btn span', f).textContent = usd(cost(id, o)); }); f.addEventListener('submit', () => put(id, o)); box2.showModal(); box2.scrollTop = 0;
}
box2.addEventListener('click', e => { if (e.target === box2 || e.target.closest('.x')) box2.close(); });

/* ---------- the last part of the film: three cards ---------- */
const picks = all('[data-pick]'), mine = [0, 0, 0]; picks.forEach((b, i) => b.addEventListener('click', () => { mine[i] = (mine[i] + 1) % LISTS[i].length; $('b', b).textContent = LISTS[i][mine[i]][0]; all('u', b).forEach((u, k) => u.classList.toggle('on', k === mine[i])); $('#add-iced span').textContent = usd(cost('iced', mine)); }));
$('#add-iced')?.addEventListener('click', () => put('iced', [...mine]));

/* ---------- the mill: 40 grams an hour, two grams a cup ---------- */
const out = $('#ground'); if (out) { const t0 = performance.timeOrigin, bar = $('.cup u'), note = $('#cupsay'); const tick = () => { const g = (Date.now() - t0) / 3600000 * 40, cups = Math.floor(g / 2); out.textContent = `${g.toFixed(2)} grams`; bar.style.width = `${g % 2 / 2 * 100}%`; note.textContent = cups ? `Enough for ${cups} ${cups === 1 ? 'cup' : 'cups'} so far.` : 'Your first cup is on its way.'; }; let id = 0; new IntersectionObserver(([e]) => { clearInterval(id); if (e.isIntersecting) { tick(); id = setInterval(tick, 250); } }).observe(out); }
const open = $('#open'); if (open) { const n = new Date(), H = JSON.parse(open.dataset.hours), [a, b] = H[n.getDay()], m = n.getHours() * 60 + n.getMinutes(), at = x => `${Math.floor(x / 60) % 12 || 12}${x % 60 ? ':' + String(x % 60).padStart(2, '0') : ''}`; open.textContent += m < a ? `. Opens today at ${at(a)}.` : m < b ? `. Open now, until ${at(b)}.` : `. Closed for today. Opens tomorrow at ${at(H[(n.getDay() + 1) % 7][0])}.`; }
/* The bar at the top is clear over the film and solid after it. */
const film = $('#pour'), head = $('#top'); if (film) { const f = () => head.classList.toggle('solid', scrollY > film.offsetTop + film.offsetHeight - 70); addEventListener('scroll', f, { passive: true }); f(); }
addEventListener('storage', e => { if (e.key === 'slowstone-bag') { try { bag = JSON.parse(e.newValue || '[]'); } catch { } paint(); } }); paint(); globalThis.shop = { bag: () => bag, put };
