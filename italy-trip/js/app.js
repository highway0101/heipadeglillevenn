/* app.js — experience picker, search with autocomplete, filters,
   live location, NOK pricing, detail sheets */

/* ── state ──────────────────────────────────────────────────────── */
const savedIds = (() => { try { return JSON.parse(localStorage.getItem('italy:saved') || '[]'); } catch { return []; } })();
const prefs    = (() => { try { return JSON.parse(localStorage.getItem('italy:prefs') || '{}'); } catch { return {}; } })();

const S = {
  q: '',
  city: 'all',
  mood: null,          // id from MOODS — "what do you feel like?"
  cats: new Set(),
  diets: new Set(),
  maxPP: 700,          // max NOK per person; 700 = no limit
  sort: 'smart',
  view: 'explore',     // explore | saved
  filtersOpen: false,
  saved: new Set(savedIds),
  adults: prefs.adults ?? TRIP.party.adults,
  kids:   prefs.kids   ?? TRIP.party.kids,
  rate:   prefs.rate   ?? TRIP.rate,
  pos: null,
  posState: 'off',     // off | asking | on | sim | denied | error
};

const persist = () => {
  try {
    localStorage.setItem('italy:saved', JSON.stringify([...S.saved]));
    localStorage.setItem('italy:prefs', JSON.stringify({ adults: S.adults, kids: S.kids, rate: S.rate }));
  } catch {}
};

const $  = sel => document.querySelector(sel);
const $$ = sel => [...document.querySelectorAll(sel)];
const partySize = () => S.adults + S.kids;

/* ── money ──────────────────────────────────────────────────────── */
const nok = eur => eur * S.rate;
const kr = n => n <= 0 ? '0 kr'
  : n < 1000 ? Math.round(n) + ' kr'
  : Math.round(n).toLocaleString('nb-NO') + ' kr';

function familyTotal(item) {
  if (item.unit === 'free') return 0;
  if (item.unit === 'group') {
    const units = Math.max(1, Math.ceil(partySize() / (item.capacity || partySize())));
    return nok(item.groupPrice * units);
  }
  return nok((item.priceAdult || 0) * S.adults + (item.priceChild ?? item.priceAdult ?? 0) * S.kids);
}
const perPerson = item => familyTotal(item) / Math.max(1, partySize());

/* price bands — red means "really cheap" */
function band(item) {
  const pp = perPerson(item);
  if (pp <= 0)   return { key: 'free',  label: 'FREE',        cls: 'b-free'  };
  if (pp <= 60)  return { key: 'steal', label: 'SUPER CHEAP', cls: 'b-steal' };
  if (pp <= 130) return { key: 'cheap', label: 'Cheap',       cls: 'b-cheap' };
  if (pp <= 300) return { key: 'mid',   label: 'Mid-range',   cls: 'b-mid'   };
  return               { key: 'high',  label: 'Splurge',     cls: 'b-high'  };
}

function priceLine(item) {
  if (item.unit === 'free') return { main: 'Free', sub: 'for the whole family' };
  if (item.unit === 'group') {
    return { main: kr(familyTotal(item)), sub: `whole group · up to ${item.capacity || partySize()} people` };
  }
  const a = kr(nok(item.priceAdult));
  const kidTxt = (item.priceChild ?? item.priceAdult) === 0 ? 'kids free' : `kids ${kr(nok(item.priceChild ?? item.priceAdult))}`;
  return { main: kr(familyTotal(item)), sub: `${partySize()} people · adult ${a} · ${kidTxt}` };
}

/* ── distance & travel time ─────────────────────────────────────── */
function haversine(a, b) {
  const R = 6371, rad = d => d * Math.PI / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const distOf = item => S.pos ? haversine(S.pos, item) : null;

const fmtDist = km => km == null ? ''
  : km < 1 ? Math.round(km * 1000) + ' m'
  : km < 10 ? km.toFixed(1) + ' km' : Math.round(km) + ' km';

function fmtEta(km) {
  if (km == null) return '';
  if (km <= 5)  { const min = Math.round(km / 4.8 * 60); return min < 1 ? 'right here' : `🚶 ${min} min`; }
  if (km <= 60) return `🚇 ~${Math.round(km / 22 * 60)} min`;
  return `🚆 ~${(km / 70).toFixed(1)} h`;
}

function nearestCity() {
  if (!S.pos) return null;
  let best = null;
  for (const c of CITIES) {
    const d = haversine(S.pos, c);
    if (!best || d < best.d) best = { city: c, d };
  }
  return best;
}

/* ── the experience picker ──────────────────────────────────────── */
const hasTag = (i, ...t) => (i.tags || []).some(x => t.includes(x));

const MOODS = [
  { id:'free-beautiful', emoji:'🌅', label:'Free & beautiful', sub:'Costs nothing, looks incredible',
    test: i => i.unit === 'free' && hasTag(i,'beautiful','view','sunset','photo-spot','iconic','garden','park',
      'church','mosaics','architecture','street-art','sculpture','riverside','waterside','square','hidden-gem','seafront') },
  { id:'water',      emoji:'⛵', label:'Boats & water',   sub:'Rent one, ride one, paddle one', test: i => i.cat === 'boat' },
  { id:'swim',       emoji:'🏖️', label:'Swimming',        sub:'Sea, lakes and pools',           test: i => i.cat === 'swim' },
  { id:'halal',      emoji:'☪︎', label:'Halal food',      sub:'Where to eat halal',             test: i => (i.diet||[]).includes('halal') },
  { id:'veg',        emoji:'🌱', label:'Vegetarian food', sub:'Real menus, not side salads',    test: i => (i.diet||[]).includes('veg') },
  { id:'cheap-eats', emoji:'🍕', label:'Cheap eats',      sub:'Under ~90 kr a head',            test: i => i.cat === 'food' && perPerson(i) <= 90 },
  { id:'art',        emoji:'🎨', label:'Art & museums',   sub:'The great collections',          test: i => i.cat === 'museum' },
  { id:'ancient',    emoji:'🏺', label:'Ancient & ruins', sub:'Pompeii, Rome, everything old',  test: i => hasTag(i,'ancient','roman','ruins','medieval','history') },
  { id:'wheels',     emoji:'🚲', label:'Bikes & wheels',  sub:'Bikes, scooters, cars',          test: i => i.cat === 'rental' },
  { id:'kids',       emoji:'🧒', label:'With the kids',   sub:'Playgrounds and short visits',   test: i => hasTag(i,'kids','playground','shallow','short-visit') },
  { id:'rainy',      emoji:'🌧️', label:'Rainy or too hot',sub:'Indoors and air-conditioned',    test: i => hasTag(i,'rainy-day','indoor','aircon','underground') },
  { id:'sunset',     emoji:'🌇', label:'Sunset & evening',sub:'Golden hour and after dark',     test: i => hasTag(i,'sunset','evening','late') },
  { id:'daytrip',    emoji:'🚆', label:'Day trips',       sub:'Out of the city for a day',      test: i => hasTag(i,'day-trip','island','full-day') },
  { id:'market',     emoji:'🛍️', label:'Markets & street',sub:'Browsing and street food',       test: i => hasTag(i,'market','shopping','chic','street-food','street-life') },
  { id:'free',       emoji:'🆓', label:'Everything free', sub:'Zero kroner, all of it',         test: i => i.unit === 'free' },
  { id:'must',       emoji:'★',  label:'Must-do',         sub:'If you do nothing else',         test: i => hasTag(i,'must-do') },
];
const moodById = id => MOODS.find(m => m.id === id);

/* ── search ─────────────────────────────────────────────────────── */
const cityName = id => (CITIES.find(c => c.id === id) || {}).name || id;
const catLabel = id => (CATEGORIES.find(c => c.id === id) || {}).label || id;

function haystack(item) {
  if (item._hay) return item._hay;
  item._hay = [
    item.name, item.area, item.desc, item.long, item.cuisine,
    cityName(item.city), (CITIES.find(c => c.id === item.city) || {}).it, catLabel(item.cat),
    (item.tags || []).join(' '),
    (item.diet || []).map(d => d === 'halal' ? 'halal muslim' : 'vegetarian veggie veg vegetar').join(' '),
    item.unit === 'free' ? 'free gratis no cost zero' : '',
    item.cat === 'food'   ? 'food eat restaurant dinner lunch mat spise' : '',
    item.cat === 'swim'   ? 'swim swimming beach sea water bade strand pool' : '',
    item.cat === 'rental' ? 'rent rental hire leie' : '',
    item.cat === 'boat'   ? 'boat boats sail sailing water rent hire båt' : '',
    item.cat === 'museum' ? 'museum gallery art' : '',
    MOODS.filter(m => { try { return m.test(item); } catch { return false; } }).map(m => m.label).join(' '),
  ].filter(Boolean).join(' ').toLowerCase();
  return item._hay;
}

const matchesQuery = (item, q) => !q ||
  q.toLowerCase().split(/\s+/).filter(Boolean).every(w => haystack(item).includes(w));

/* autocomplete index: places, experiences, cities, categories, themes */
const THEME_TAGS = ['beautiful','view','sunset','hidden-gem','free','picnic','park','garden','church','ancient',
  'street-art','market','island','lake','snorkel','kayak','playground','uncrowded','photo-spot','famous',
  'no-licence','best-for-6','free-under-18','vegan','value','architecture'];

let SUGGEST_INDEX = null;
function suggestIndex() {
  if (SUGGEST_INDEX) return SUGGEST_INDEX;
  const out = [], seen = new Set();
  /* moods win over categories when they share a name — no duplicate rows */
  const add = s => { const k = s.label.toLowerCase(); if (seen.has(k)) return; seen.add(k); out.push(s); };

  for (const m of MOODS)      add({ kind:'mood',  id:m.id, label:m.label, sub:m.sub, emoji:m.emoji });
  for (const c of CITIES)     add({ kind:'city',  id:c.id, label:c.name,  sub:`${ITEMS.filter(i=>i.city===c.id).length} things to do`, emoji:c.emoji });
  for (const c of CATEGORIES) add({ kind:'cat',   id:c.id, label:c.label, sub:`${ITEMS.filter(i=>i.cat===c.id).length} places`, emoji:c.emoji });
  for (const t of THEME_TAGS) {
    const n = ITEMS.filter(i => (i.tags||[]).includes(t)).length;
    if (n >= 3) add({ kind:'tag', id:t, label:t.replace(/-/g,' '), sub:`${n} places`, emoji:'#' });
  }
  for (const i of ITEMS)      add({ kind:'place', id:i.id, label:i.name, sub:`${cityName(i.city)}${i.area ? ' · ' + i.area : ''}`, emoji:(CATEGORIES.find(c=>c.id===i.cat)||{}).emoji || '📍' });
  SUGGEST_INDEX = out;
  return out;
}

function suggestionsFor(q) {
  const term = q.trim().toLowerCase();
  if (term.length < 1) return [];
  const rank = s => {
    const l = s.label.toLowerCase();
    if (l === term) return 0;
    if (l.startsWith(term)) return 1;
    if (l.includes(term)) return 2;
    if (s.kind === 'place' && haystack(ITEMS.find(i => i.id === s.id)).includes(term)) return 4;
    return 99;
  };
  const kindBonus = { mood: -0.6, city: -0.5, cat: -0.4, tag: -0.3, place: 0 };
  return suggestIndex()
    .map(s => ({ s, r: rank(s) + (kindBonus[s.kind] || 0) }))
    .filter(x => x.r < 90)
    .sort((a, b) => a.r - b.r)
    .slice(0, 8)
    .map(x => x.s);
}

/* ── filtering ──────────────────────────────────────────────────── */
function visibleItems() {
  const mood = moodById(S.mood);
  const list = ITEMS.filter(it => {
    if (S.view === 'saved' && !S.saved.has(it.id)) return false;
    if (S.city !== 'all' && it.city !== S.city) return false;
    if (mood && !mood.test(it)) return false;
    if (S.cats.size && !S.cats.has(it.cat)) return false;
    if (S.diets.size && !(it.diet || []).some(d => S.diets.has(d))) return false;
    if (S.maxPP < 700 && perPerson(it) > S.maxPP) return false;
    return matchesQuery(it, S.q);
  });

  const score = it => {
    let s = (it.rating || 4) * 12;
    s += Math.max(0, 60 - perPerson(it) / 6);
    if (it.unit === 'free') s += 22;
    const d = distOf(it);
    if (d != null) s += Math.max(0, 45 - d * 2.2);
    if (S.saved.has(it.id)) s += 15;
    return s;
  };

  return list.sort({
    smart:    (a, b) => score(b) - score(a),
    price:    (a, b) => perPerson(a) - perPerson(b),
    rating:   (a, b) => (b.rating || 0) - (a.rating || 0),
    distance: (a, b) => (distOf(a) ?? 1e9) - (distOf(b) ?? 1e9),
  }[S.sort]);
}

const activeFilterCount = () =>
  (S.city !== 'all' ? 1 : 0) + (S.mood ? 1 : 0) + S.cats.size + S.diets.size +
  (S.maxPP < 700 ? 1 : 0) + (S.q ? 1 : 0);

/* ── rendering ──────────────────────────────────────────────────── */
const esc = s => String(s ?? '').replace(/[&<>"]/g, ch => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;' }[ch]));

function badges(item) {
  const out = [], diet = item.diet || [];
  if (diet.includes('halal')) out.push('<span class="tag t-halal">☪︎ Halal</span>');
  if (diet.includes('veg'))   out.push('<span class="tag t-veg">🌱 Vegetarian</span>');
  if (hasTag(item,'free-under-18')) out.push('<span class="tag t-kid">Under-18s free</span>');
  if (hasTag(item,'best-for-6'))    out.push('<span class="tag t-six">Great for 6</span>');
  if (hasTag(item,'must-do'))       out.push('<span class="tag t-must">★ Must-do</span>');
  if (hasTag(item,'hidden-gem'))    out.push('<span class="tag t-gem">💎 Hidden gem</span>');
  return out.join('');
}

function cardHTML(item) {
  const b = band(item), pl = priceLine(item), d = distOf(item);
  return `
  <article class="card" data-id="${item.id}" tabindex="0" role="button" aria-label="${esc(item.name)}">
    <div class="thumb" data-scene="${item.scene}" data-wikititle="${esc(item.wiki || '')}" data-alt="${esc(item.name)}">
      <span class="pill pill-cat">${(CATEGORIES.find(c => c.id === item.cat)||{}).emoji || '📍'} ${esc(catLabel(item.cat))}</span>
      <span class="pill pill-price ${b.cls}">${b.label}</span>
      <button class="heart ${S.saved.has(item.id) ? 'on' : ''}" data-fav="${item.id}"
              aria-label="Save ${esc(item.name)}" title="Save">♥</button>
    </div>
    <div class="body">
      <div class="meta">
        <span class="city">${esc(cityName(item.city))}${item.area ? ' · ' + esc(item.area) : ''}</span>
        ${item.rating ? `<span class="rate">★ ${item.rating.toFixed(1)}</span>` : ''}
      </div>
      <h3>${esc(item.name)}</h3>
      <p class="desc">${esc(item.desc)}</p>
      <div class="tags">${badges(item)}</div>
      <div class="foot">
        <div class="price ${b.cls}"><strong>${pl.main}</strong><small>${esc(pl.sub)}</small></div>
        <div class="dist">${d != null
          ? `<span class="km">${fmtDist(d)}</span><small>${fmtEta(d)}</small>`
          : (item.duration ? `<span class="km">${esc(item.duration)}</span><small>plan for</small>` : '')}</div>
      </div>
    </div>
  </article>`;
}

const eventHTML = ev => `
  <article class="ev">
    <div class="ev-thumb" data-scene="${ev.scene}" data-alt="${esc(ev.name)}"></div>
    <div class="ev-body">
      <div class="ev-top"><span class="kind">${esc(ev.kind)}</span><span class="when">${esc(ev.when)}</span></div>
      <h4>${esc(ev.name)}</h4>
      <p>${esc(ev.desc)}</p>
      <div class="ev-foot">
        <span class="value">${esc(ev.value)}</span>
        <a class="btn-mini" href="${esc(ev.link)}" target="_blank" rel="noopener">Open live programme ↗</a>
      </div>
    </div>
  </article>`;

function hydrateThumbs(root) {
  root.querySelectorAll('.thumb, .ev-thumb').forEach(node => {
    if (node.dataset.mounted) return;
    node.dataset.mounted = '1';
    mountThumb(node, { scene: node.dataset.scene, wiki: node.dataset.wikititle, alt: node.dataset.alt });
  });
}

/* active filters shown as removable chips */
function renderActiveChips() {
  const chips = [];
  if (S.q)             chips.push(`<button class="fchip" data-clear="q">“${esc(S.q)}” <i>✕</i></button>`);
  if (S.mood)          chips.push(`<button class="fchip fchip-mood" data-clear="mood">${moodById(S.mood).emoji} ${esc(moodById(S.mood).label)} <i>✕</i></button>`);
  if (S.city !== 'all')chips.push(`<button class="fchip" data-clear="city">${esc(cityName(S.city))} <i>✕</i></button>`);
  for (const c of S.cats)  chips.push(`<button class="fchip" data-clear="cat:${c}">${esc(catLabel(c))} <i>✕</i></button>`);
  for (const d of S.diets) chips.push(`<button class="fchip" data-clear="diet:${d}">${d === 'halal' ? '☪︎ Halal' : '🌱 Vegetarian'} <i>✕</i></button>`);
  if (S.maxPP < 700)   chips.push(`<button class="fchip" data-clear="budget">≤ ${S.maxPP} kr/person <i>✕</i></button>`);

  const bar = $('#active-filters');
  bar.innerHTML = chips.length
    ? chips.join('') + `<button class="fchip clear-all" data-clear="all">Clear all</button>`
    : '';
  bar.hidden = !chips.length;
}

function render() {
  const list = visibleItems();

  const grid = $('#grid');
  grid.innerHTML = list.length
    ? list.map(cardHTML).join('')
    : `<div class="empty">
         <div class="empty-ico">🔎</div>
         <h3>Nothing matches that${S.q ? ` — “${esc(S.q)}”` : ''}</h3>
         <p>Try a different word, pick another experience above, or clear the filters.</p>
         <button class="btn btn-primary" data-clear="all">Clear all filters</button>
       </div>`;
  hydrateThumbs(grid);

  $('#count').textContent = list.length;
  if (!list.length) {
    $('#count-sub').textContent = 'nothing matches — try clearing a filter';
  } else {
    const cheap = list.filter(i => perPerson(i) <= 60).length;
    $('#count-sub').textContent = cheap
      ? `${cheap} of them ${cheap === 1 ? 'is' : 'are'} free or super cheap`
      : `cheapest works out at ${kr(Math.min(...list.map(perPerson)))} per person`;
  }

  const savedItems = ITEMS.filter(i => S.saved.has(i.id));
  $('#saved-n').textContent = savedItems.length;
  $('#plan-total').textContent = kr(savedItems.reduce((s, it) => s + familyTotal(it), 0));

  renderActiveChips();
  renderNearby();
  syncControls();
}

function renderNearby() {
  const wrap = $('#nearby');
  if (!S.pos) { wrap.hidden = true; return; }

  const near = nearestCity();
  const pool = ITEMS.map(it => ({ it, d: distOf(it) }))
    .sort((a, b) => (a.d - b.d) - ((b.it.rating - a.it.rating) * 0.6))
    .slice(0, 14);

  $('#nearby-title').textContent = near && near.d < 60
    ? `You're in ${near.city.name} — closest to you right now`
    : 'Closest to you right now';
  $('#nearby-sub').textContent = near
    ? `${fmtDist(near.d)} from the centre of ${near.city.name} · updates as you move`
    : '';

  const strip = $('#nearby-strip');
  strip.innerHTML = pool.map(({ it, d }) => {
    const b = band(it);
    return `<button class="near" data-id="${it.id}">
      <span class="near-thumb thumb" data-scene="${it.scene}" data-wikititle="${esc(it.wiki || '')}" data-alt="${esc(it.name)}"></span>
      <span class="near-name">${esc(it.name)}</span>
      <span class="near-meta"><b>${fmtDist(d)}</b> · ${fmtEta(d)}</span>
      <span class="near-price ${b.cls}">${it.unit === 'free' ? 'Free' : kr(familyTotal(it))}</span>
    </button>`;
  }).join('');
  hydrateThumbs(strip);
  wrap.hidden = false;
}

/* ── detail sheet ───────────────────────────────────────────────── */
function openDetail(id) {
  const item = ITEMS.find(i => i.id === id);
  if (!item) return;
  const b = band(item), pl = priceLine(item), d = distOf(item);
  const target = encodeURIComponent(
    (typeof MAP_QUERIES !== 'undefined' && MAP_QUERIES[item.id]) || `${item.name}, ${cityName(item.city)}, Italy`);
  const maps = S.pos
    ? `https://www.google.com/maps/dir/?api=1&origin=${S.pos.lat},${S.pos.lng}&destination=${target}`
    : `https://www.google.com/maps/search/?api=1&query=${target}`;

  const rows = [
    ['Price for the family', `${pl.main} <small>${esc(pl.sub)}</small>`],
    item.duration ? ['Time to set aside', esc(item.duration)] : null,
    item.cuisine  ? ['Cuisine', esc(item.cuisine)] : null,
    item.rating   ? ['Rating', `★ ${item.rating.toFixed(1)} <small>${(item.reviews||0).toLocaleString('en-GB')} reviews</small>`] : null,
    d != null     ? ['Distance from you', `${fmtDist(d)} <small>${fmtEta(d)}</small>`] : null,
  ].filter(Boolean);

  $('#sheet-inner').innerHTML = `
    <div class="sheet-hero thumb" data-scene="${item.scene}" data-wikititle="${esc(item.wiki || '')}" data-alt="${esc(item.name)}">
      <span class="pill pill-price ${b.cls} big">${item.unit === 'free' ? 'FREE for all ' + partySize() : b.label + ' · ' + kr(familyTotal(item))}</span>
    </div>
    <div class="sheet-body">
      ${item.cat === 'food' ? '<p class="photo-note">Picture shows the cuisine, not the venue itself.</p>' : ''}
      <div class="meta"><span class="city">${esc(cityName(item.city))}${item.area ? ' · ' + esc(item.area) : ''}</span></div>
      <h2>${esc(item.name)}</h2>
      <div class="tags">${badges(item)}</div>
      <p class="lead">${esc(item.desc)}</p>
      <p class="long">${esc(item.long || '')}</p>
      ${item.tips ? `<div class="tipbox"><strong>💡 Tip</strong><span>${esc(item.tips)}</span></div>` : ''}
      <dl class="facts">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
      <div class="chipline">${(item.tags || []).map(t => `<button class="chip ghost sm" data-tagsearch="${esc(t)}">#${esc(t)}</button>`).join('')}</div>
      <div class="sheet-actions">
        <button class="btn ${S.saved.has(item.id) ? 'btn-on' : ''}" data-fav="${item.id}">♥ ${S.saved.has(item.id) ? 'Saved' : 'Save'}</button>
        <a class="btn btn-primary" href="${esc(maps)}" target="_blank" rel="noopener">🧭 ${S.pos ? 'Directions from where I am' : 'Open in Maps'}</a>
        ${item.link ? `<a class="btn" href="${esc(item.link)}" target="_blank" rel="noopener">🔗 Official site</a>` : ''}
      </div>
    </div>`;
  hydrateThumbs($('#sheet-inner'));
  $('#sheet').classList.add('open');
  $('#sheet').setAttribute('aria-hidden', 'false');
  document.body.classList.add('locked');
  $('#sheet-close').focus();
}

function closeDetail() {
  $('#sheet').classList.remove('open');
  $('#sheet').setAttribute('aria-hidden', 'true');
  document.body.classList.remove('locked');
}

/* ── location ───────────────────────────────────────────────────── */
let watchId = null;
function toggleLocation() {
  if (watchId != null || S.posState === 'sim') {
    if (watchId != null) navigator.geolocation.clearWatch(watchId);
    watchId = null; S.pos = null; S.posState = 'off';
    if (S.sort === 'distance') S.sort = 'smart';
    render(); return;
  }
  if (!navigator.geolocation) { S.posState = 'error'; syncControls(); return; }

  S.posState = 'asking'; syncControls();
  watchId = navigator.geolocation.watchPosition(
    pos => { S.pos = { lat: pos.coords.latitude, lng: pos.coords.longitude }; S.posState = 'on'; render(); },
    err => { S.posState = err.code === err.PERMISSION_DENIED ? 'denied' : 'error'; watchId = null; S.pos = null; render(); },
    { enableHighAccuracy: true, maximumAge: 20000, timeout: 15000 }
  );
}

function simulateCity(cityId) {
  const c = CITIES.find(x => x.id === cityId);
  if (!c) return;
  if (watchId != null) { navigator.geolocation.clearWatch(watchId); watchId = null; }
  S.pos = { lat: c.lat, lng: c.lng, simulated: true };
  S.posState = 'sim';
  render();
}

/* ── control sync ───────────────────────────────────────────────── */
function syncControls() {
  $$('[data-city]').forEach(el => el.classList.toggle('on', el.dataset.city === S.city));
  $$('[data-cat]').forEach(el  => el.classList.toggle('on', S.cats.has(el.dataset.cat)));
  $$('[data-diet]').forEach(el => el.classList.toggle('on', S.diets.has(el.dataset.diet)));
  $$('[data-view]').forEach(el => el.classList.toggle('on', el.dataset.view === S.view));
  $$('[data-mood]').forEach(el => el.classList.toggle('on', el.dataset.mood === S.mood));

  $('#adults').value = S.adults;
  $('#kids').value   = S.kids;
  $('#rate').value   = S.rate;
  $('#party-label').textContent = `${partySize()} people`;
  $('#budget').value = S.maxPP;
  $('#budget-label').textContent = S.maxPP >= 700 ? 'any price' : `≤ ${S.maxPP} kr per person`;
  $('#sort').value = S.sort;

  const n = activeFilterCount();
  $('#filters-toggle').innerHTML = `⚙️ Filters${n ? ` <b class="fcount">${n}</b>` : ''}`;
  $('#filters-toggle').setAttribute('aria-expanded', String(S.filtersOpen));
  $('#filter-panel').hidden = !S.filtersOpen;

  const gps = $('#gps');
  gps.textContent = { off:'📍 Turn on location', asking:'⏳ Finding you…', on:'🟢 Location on',
                      sim:'🧪 Simulated location', denied:'⚠️ Location blocked', error:'⚠️ Location unavailable' }[S.posState];
  gps.classList.toggle('on', S.posState === 'on' || S.posState === 'sim');
  $('#sort-dist').disabled = !S.pos;
}

/* ── static UI ──────────────────────────────────────────────────── */
function buildStaticUI() {
  $('#mood-grid').innerHTML = MOODS.map(m => `
    <button class="mood" data-mood="${m.id}">
      <span class="mood-emoji">${m.emoji}</span>
      <span class="mood-label">${esc(m.label)}</span>
      <span class="mood-sub">${esc(m.sub)}</span>
      <span class="mood-n">${ITEMS.filter(i => { try { return m.test(i); } catch { return false; } }).length}</span>
    </button>`).join('');

  $('#city-chips').innerHTML =
    `<button class="chip" data-city="all">🌍 All cities</button>` +
    CITIES.map(c => `<button class="chip" data-city="${c.id}">${c.emoji} ${c.name}</button>`).join('');

  $('#cat-chips').innerHTML =
    CATEGORIES.map(c => `<button class="chip" data-cat="${c.id}">${c.emoji} ${c.label}</button>`).join('');

  $('#sim-chips').innerHTML =
    CITIES.map(c => `<button class="chip ghost sm" data-sim="${c.id}">${c.emoji} ${c.name}</button>`).join('');

  $('#city-cards').innerHTML = CITIES.map(c => `
    <button class="citycard" data-city="${c.id}">
      <span class="cc-emoji">${c.emoji}</span>
      <span class="cc-name">${c.name}<small>${c.it}</small></span>
      <span class="cc-blurb">${esc(c.blurb)}</span>
      <span class="cc-n">${ITEMS.filter(i => i.city === c.id).length} things to do</span>
    </button>`).join('');

  $('#events').innerHTML = EVENTS.map(eventHTML).join('');
  hydrateThumbs($('#events'));
}

/* ── autocomplete ───────────────────────────────────────────────── */
let sugList = [], sugActive = -1;

function renderSuggest() {
  const box = $('#suggest');
  sugList = suggestionsFor(S.qRaw ?? $('#q').value);
  if (!sugList.length) { box.hidden = true; box.innerHTML = ''; return; }
  const kindName = { mood:'Experience', city:'City', cat:'Category', tag:'Theme', place:'Place' };
  box.innerHTML = sugList.map((s, i) => `
    <button class="sug ${i === sugActive ? 'on' : ''}" data-sug="${i}" role="option">
      <span class="sug-emoji">${s.emoji}</span>
      <span class="sug-main"><b>${esc(s.label)}</b><small>${esc(s.sub)}</small></span>
      <span class="sug-kind">${kindName[s.kind]}</span>
    </button>`).join('');
  box.hidden = false;
}
const hideSuggest = () => { $('#suggest').hidden = true; sugActive = -1; };

function applySuggestion(s) {
  hideSuggest();
  const input = $('#q');
  if (s.kind === 'place') { openDetail(s.id); return; }
  if (s.kind === 'mood')  { S.mood = s.id; input.value = ''; S.q = ''; }
  if (s.kind === 'city')  { S.city = s.id; input.value = ''; S.q = ''; }
  if (s.kind === 'cat')   { S.cats.clear(); S.cats.add(s.id); input.value = ''; S.q = ''; }
  if (s.kind === 'tag')   { input.value = s.id; S.q = s.id; }
  render();
  scrollToResults();
}

const scrollToResults = () =>
  window.scrollTo({ top: $('#results').offsetTop - 70, behavior: 'smooth' });

/* ── wiring ─────────────────────────────────────────────────────── */
function bind() {
  const input = $('#q');

  input.addEventListener('input', () => {
    S.q = input.value.trim();
    sugActive = -1;
    renderSuggest();
    render();
  });

  input.addEventListener('keydown', e => {
    if (e.key === 'Escape') { input.value = ''; S.q = ''; hideSuggest(); render(); return; }
    if (!sugList.length || $('#suggest').hidden) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); sugActive = (sugActive + 1) % sugList.length; renderSuggest(); }
    if (e.key === 'ArrowUp')   { e.preventDefault(); sugActive = (sugActive - 1 + sugList.length) % sugList.length; renderSuggest(); }
    if (e.key === 'Enter' && sugActive >= 0) { e.preventDefault(); applySuggestion(sugList[sugActive]); }
  });

  input.addEventListener('focus', () => { if (input.value) renderSuggest(); });
  document.addEventListener('click', e => {
    if (!e.target.closest('.searchwrap')) hideSuggest();
  });

  $('#q-clear').addEventListener('click', () => {
    input.value = ''; S.q = ''; hideSuggest(); input.focus(); render();
  });

  /* one delegated handler for the rest */
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-sug],[data-mood],[data-city],[data-cat],[data-diet],[data-view],[data-fav],[data-id],[data-sim],[data-clear],[data-tagsearch]');
    if (!t) return;

    if (t.dataset.sug !== undefined) { applySuggestion(sugList[+t.dataset.sug]); return; }

    if (t.dataset.fav) {
      e.stopPropagation();
      const id = t.dataset.fav;
      S.saved.has(id) ? S.saved.delete(id) : S.saved.add(id);
      persist();
      if ($('#sheet').classList.contains('open')) openDetail(id);
      render(); return;
    }

    if (t.dataset.clear) {
      const c = t.dataset.clear;
      if (c === 'all') { S.q = ''; input.value = ''; S.city = 'all'; S.mood = null; S.cats.clear(); S.diets.clear(); S.maxPP = 700; S.view = 'explore'; }
      else if (c === 'q')      { S.q = ''; input.value = ''; }
      else if (c === 'mood')   S.mood = null;
      else if (c === 'city')   S.city = 'all';
      else if (c === 'budget') S.maxPP = 700;
      else if (c.startsWith('cat:'))  S.cats.delete(c.slice(4));
      else if (c.startsWith('diet:')) S.diets.delete(c.slice(5));
      render(); return;
    }

    if (t.dataset.mood) { S.mood = S.mood === t.dataset.mood ? null : t.dataset.mood; render(); scrollToResults(); return; }
    if (t.dataset.city) {
      S.city = t.dataset.city; render();
      if (t.classList.contains('citycard')) scrollToResults();
      return;
    }
    if (t.dataset.cat)  { S.cats.has(t.dataset.cat) ? S.cats.delete(t.dataset.cat) : S.cats.add(t.dataset.cat); render(); return; }
    if (t.dataset.diet) { S.diets.has(t.dataset.diet) ? S.diets.delete(t.dataset.diet) : S.diets.add(t.dataset.diet); render(); return; }
    if (t.dataset.view) { S.view = t.dataset.view; render(); scrollToResults(); return; }
    if (t.dataset.sim)  { simulateCity(t.dataset.sim); return; }
    if (t.dataset.tagsearch) { closeDetail(); input.value = t.dataset.tagsearch; S.q = t.dataset.tagsearch; S.mood = null; render(); scrollToResults(); return; }
    if (t.dataset.id)   { openDetail(t.dataset.id); return; }
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeDetail();
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList?.contains('card')) {
      e.preventDefault(); openDetail(e.target.dataset.id);
    }
    if (e.key === '/' && document.activeElement !== input) { e.preventDefault(); input.focus(); }
  });

  $('#sheet-close').addEventListener('click', closeDetail);
  $('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeDetail(); });

  $('#gps').addEventListener('click', toggleLocation);
  $('#filters-toggle').addEventListener('click', () => { S.filtersOpen = !S.filtersOpen; syncControls(); });
  $('#settings-toggle').addEventListener('click', () => {
    const panel = $('#settings');
    panel.hidden = !panel.hidden;
    $('#settings-toggle').setAttribute('aria-expanded', String(!panel.hidden));
  });

  $('#adults').addEventListener('input', e => { S.adults = Math.max(0, +e.target.value || 0); persist(); render(); });
  $('#kids').addEventListener('input',   e => { S.kids   = Math.max(0, +e.target.value || 0); persist(); render(); });
  $('#rate').addEventListener('input',   e => { S.rate   = Math.max(1, +e.target.value || TRIP.rate); persist(); render(); });
  $('#budget').addEventListener('input', e => { S.maxPP = +e.target.value; render(); });
  $('#sort').addEventListener('change',  e => { S.sort = e.target.value; render(); });

  /* back to top */
  const top = $('#to-top');
  addEventListener('scroll', () => { top.classList.toggle('show', scrollY > 900); }, { passive: true });
  top.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
}

/* ── go ─────────────────────────────────────────────────────────── */
buildStaticUI();
bind();
render();
