/* app.js — search, filters, live location, NOK pricing, detail sheets */

/* ── state ──────────────────────────────────────────────────────── */
const saved = (() => { try { return JSON.parse(localStorage.getItem('italy:saved') || '[]'); } catch { return []; } })();
const prefs = (() => { try { return JSON.parse(localStorage.getItem('italy:prefs') || '{}'); } catch { return {}; } })();

const S = {
  q: '',
  city: 'all',
  cats: new Set(),
  diets: new Set(),
  maxPP: 700,          // max NOK per person; 700 = no limit
  sort: 'smart',
  view: 'explore',     // explore | saved
  saved: new Set(saved),
  adults: prefs.adults ?? TRIP.party.adults,
  kids: prefs.kids ?? TRIP.party.kids,
  rate: prefs.rate ?? TRIP.rate,
  pos: null,           // {lat, lng, acc}
  posState: 'off',     // off | asking | on | denied | error
};

const persist = () => {
  try {
    localStorage.setItem('italy:saved', JSON.stringify([...S.saved]));
    localStorage.setItem('italy:prefs', JSON.stringify({ adults: S.adults, kids: S.kids, rate: S.rate }));
  } catch {}
};

const $ = sel => document.querySelector(sel);
const partySize = () => S.adults + S.kids;

/* ── money ──────────────────────────────────────────────────────── */
const nok = eur => eur * S.rate;
const kr = n => n <= 0 ? '0 kr'
  : n < 1000 ? Math.round(n) + ' kr'
  : Math.round(n).toLocaleString('nb-NO') + ' kr';

/* total cost in NOK for the whole party */
function familyTotal(item) {
  if (item.unit === 'free') return 0;
  if (item.unit === 'group') {
    const units = Math.max(1, Math.ceil(partySize() / (item.capacity || partySize())));
    return nok(item.groupPrice * units);
  }
  return nok((item.priceAdult || 0) * S.adults + (item.priceChild ?? item.priceAdult ?? 0) * S.kids);
}
const perPerson = item => familyTotal(item) / Math.max(1, partySize());

/* price bands — red means "really cheap", as requested */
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

function fmtDist(km) {
  if (km == null) return '';
  return km < 1 ? Math.round(km * 1000) + ' m' : km < 10 ? km.toFixed(1) + ' km' : Math.round(km) + ' km';
}
function fmtEta(km) {
  if (km == null) return '';
  if (km <= 5) {                                    // walkable
    const min = Math.round(km / 4.8 * 60);
    return min < 1 ? 'right here' : `🚶 ${min} min`;
  }
  if (km <= 60) return `🚇 ~${Math.round(km / 22 * 60)} min`;   // urban transit / short train
  return `🚆 ~${(km / 70).toFixed(1)} t`;                        // intercity
}

/* nearest city to the current position (used for "recommended where you are") */
function nearestCity() {
  if (!S.pos) return null;
  let best = null;
  for (const c of CITIES) {
    const d = haversine(S.pos, c);
    if (!best || d < best.d) best = { city: c, d };
  }
  return best;
}

/* ── search & filtering ─────────────────────────────────────────── */
const cityName = id => (CITIES.find(c => c.id === id) || {}).name || id;
const catLabel = id => (CATEGORIES.find(c => c.id === id) || {}).label || id;

function haystack(item) {
  if (item._hay) return item._hay;
  item._hay = [
    item.name, item.area, item.desc, item.long, item.cuisine,
    cityName(item.city), catLabel(item.cat),
    (item.tags || []).join(' '),
    (item.diet || []).map(d => d === 'halal' ? 'halal muslim' : 'vegetarian veggie veg vegetar').join(' '),
    item.unit === 'free' ? 'free gratis 0 kr no cost' : '',
    item.cat === 'food' ? 'food eat restaurant dinner lunch mat' : '',
    item.cat === 'swim' ? 'swim swimming beach sea water bade strand' : '',
    item.cat === 'rental' ? 'rent rental hire leie' : '',
  ].filter(Boolean).join(' ').toLowerCase();
  return item._hay;
}

/* every word in the query must appear somewhere */
function matchesQuery(item, q) {
  if (!q) return true;
  const hay = haystack(item);
  return q.toLowerCase().split(/\s+/).filter(Boolean).every(w => hay.includes(w));
}

function visibleItems() {
  let list = ITEMS.filter(it => {
    if (S.view === 'saved' && !S.saved.has(it.id)) return false;
    if (S.city !== 'all' && it.city !== S.city) return false;
    if (S.cats.size && !S.cats.has(it.cat)) return false;
    if (S.diets.size && !(it.diet || []).some(d => S.diets.has(d))) return false;
    if (S.maxPP < 700 && perPerson(it) > S.maxPP) return false;
    return matchesQuery(it, S.q);
  });

  const score = it => {
    const pp = perPerson(it);
    let s = (it.rating || 4) * 12;                       // quality
    s += Math.max(0, 60 - pp / 6);                       // cheapness
    if (it.unit === 'free') s += 22;
    const d = distOf(it);
    if (d != null) s += Math.max(0, 45 - d * 2.2);       // proximity
    if (S.saved.has(it.id)) s += 15;
    return s;
  };

  const cmp = {
    smart:    (a, b) => score(b) - score(a),
    price:    (a, b) => perPerson(a) - perPerson(b),
    rating:   (a, b) => (b.rating || 0) - (a.rating || 0),
    distance: (a, b) => (distOf(a) ?? 1e9) - (distOf(b) ?? 1e9),
  }[S.sort];

  return list.sort(cmp);
}

/* ── rendering ──────────────────────────────────────────────────── */
const esc = s => String(s ?? '').replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

function badges(item) {
  const out = [];
  const diet = item.diet || [];
  if (diet.includes('halal')) out.push('<span class="tag t-halal">☪︎ Halal</span>');
  if (diet.includes('veg')) out.push('<span class="tag t-veg">🌱 Vegetarian</span>');
  if ((item.tags || []).includes('free-under-18')) out.push('<span class="tag t-kid">Under-18s free</span>');
  if ((item.tags || []).includes('best-for-6')) out.push('<span class="tag t-six">Great for 6</span>');
  if ((item.tags || []).includes('must-do')) out.push('<span class="tag t-must">★ Must-do</span>');
  return out.join('');
}

function cardHTML(item) {
  const b = band(item), pl = priceLine(item), d = distOf(item);
  return `
  <article class="card" data-id="${item.id}" tabindex="0" role="button" aria-label="${esc(item.name)}">
    <div class="thumb" data-scene="${item.scene}" data-wikititle="${esc(item.wiki || '')}" data-alt="${esc(item.name)}">
      <span class="pill pill-cat">${(CATEGORIES.find(c => c.id === item.cat) || {}).emoji || '📍'} ${esc(catLabel(item.cat))}</span>
      <span class="pill pill-price ${b.cls}">${b.label}</span>
      <button class="heart ${S.saved.has(item.id) ? 'on' : ''}" data-fav="${item.id}"
              aria-label="Lagre ${esc(item.name)}" title="Lagre">♥</button>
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
        <div class="price ${b.cls}">
          <strong>${pl.main}</strong>
          <small>${esc(pl.sub)}</small>
        </div>
        <div class="dist">${d != null ? `<span class="km">${fmtDist(d)}</span><small>${fmtEta(d)}</small>` : (item.duration ? `<span class="km">${esc(item.duration)}</span><small>plan for</small>` : '')}</div>
      </div>
    </div>
  </article>`;
}

function eventHTML(ev) {
  return `
  <article class="ev" data-ev="${ev.id}">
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
}

/* mount SVG posters + lazy photos for anything newly rendered */
function hydrateThumbs(root) {
  root.querySelectorAll('.thumb, .ev-thumb').forEach(node => {
    if (node.dataset.mounted) return;
    node.dataset.mounted = '1';
    mountThumb(node, { scene: node.dataset.scene, wiki: node.dataset.wikititle, alt: node.dataset.alt });
  });
}

function render() {
  const list = visibleItems();

  /* results */
  const grid = $('#grid');
  grid.innerHTML = list.length
    ? list.map(cardHTML).join('')
    : `<div class="empty">
         <div class="empty-ico">🔎</div>
         <h3>Nothing matches “${esc(S.q)}”</h3>
         <p>Try “halal”, “free”, “beach”, “museum”, “boat”, “pizza”, “bike” — or clear the filters.</p>
         <button class="btn" data-act="reset">Reset everything</button>
       </div>`;
  hydrateThumbs(grid);

  /* counts */
  $('#count').textContent = list.length;
  if (!list.length) {
    $('#count-sub').textContent = 'adjust your search';
  } else {
    const cheap = list.filter(i => perPerson(i) <= 60).length;
    $('#count-sub').textContent = cheap
      ? `${cheap} of them ${cheap === 1 ? 'is' : 'are'} free or super cheap`
      : `cheapest works out at ${kr(Math.min(...list.map(perPerson)))} per person`;
  }

  /* saved tally */
  const savedItems = ITEMS.filter(i => S.saved.has(i.id));
  $('#saved-n').textContent = savedItems.length;
  $('#plan-total').textContent = kr(savedItems.reduce((s, it) => s + familyTotal(it), 0));

  renderNearby();
  syncControls();
}

/* "Recommended for you, right where you are" */
function renderNearby() {
  const wrap = $('#nearby');
  const strip = $('#nearby-strip');

  if (!S.pos) {
    wrap.hidden = true;
    return;
  }
  const near = nearestCity();
  const pool = ITEMS
    .map(it => ({ it, d: distOf(it) }))
    .filter(x => x.d != null)
    .sort((a, b) => (a.d - b.d) - ((b.it.rating - a.it.rating) * 0.6))
    .slice(0, 12);

  $('#nearby-title').textContent = near && near.d < 60
    ? `You're in ${near.city.name} — closest to you right now`
    : 'Closest to you right now';
  $('#nearby-sub').textContent = near
    ? `${fmtDist(near.d)} from the centre of ${near.city.name} · updates as you move`
    : '';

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
    (typeof MAP_QUERIES !== 'undefined' && MAP_QUERIES[item.id]) || `${item.name}, ${cityName(item.city)}, Italy`
  );
  const maps = S.pos
    ? `https://www.google.com/maps/dir/?api=1&origin=${S.pos.lat},${S.pos.lng}&destination=${target}`
    : `https://www.google.com/maps/search/?api=1&query=${target}`;

  const rows = [
    ['Price for the family', `${pl.main} <small>${esc(pl.sub)}</small>`],
    item.duration ? ['Time to set aside', esc(item.duration)] : null,
    item.cuisine ? ['Cuisine', esc(item.cuisine)] : null,
    item.rating ? ['Rating', `★ ${item.rating.toFixed(1)} <small>${(item.reviews || 0).toLocaleString('en-GB')} reviews</small>`] : null,
    d != null ? ['Distance from you', `${fmtDist(d)} <small>${fmtEta(d)}</small>`] : null,
  ].filter(Boolean);

  $('#sheet-inner').innerHTML = `
    <div class="sheet-hero thumb" data-scene="${item.scene}" data-wikititle="${esc(item.wiki || '')}" data-alt="${esc(item.name)}">
      <span class="pill pill-price ${b.cls} big">${item.unit === 'free' ? 'FREE for all 6' : b.label + ' · ' + kr(familyTotal(item))}</span>
    </div>
    <div class="sheet-body">
      ${item.cat === 'food' ? '<p class="photo-note">Picture shows the cuisine, not the venue itself.</p>' : ''}
      <div class="meta"><span class="city">${esc(cityName(item.city))}${item.area ? ' · ' + esc(item.area) : ''}</span></div>
      <h2>${esc(item.name)}</h2>
      <div class="tags">${badges(item)}</div>
      <p class="lead">${esc(item.desc)}</p>
      <p class="long">${esc(item.long || '')}</p>
      ${item.tips ? `<div class="tipbox"><strong>💡 Tips</strong><span>${esc(item.tips)}</span></div>` : ''}
      <dl class="facts">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
      <div class="chipline">${(item.tags || []).map(t => `<button class="chip ghost" data-tagsearch="${esc(t)}">#${esc(t)}</button>`).join('')}</div>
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
  if (watchId != null) {                      // turn off
    navigator.geolocation.clearWatch(watchId);
    watchId = null; S.pos = null; S.posState = 'off';
    if (S.sort === 'distance') S.sort = 'smart';
    render(); return;
  }
  if (!navigator.geolocation) { S.posState = 'error'; syncControls(); return; }

  S.posState = 'asking'; syncControls();
  watchId = navigator.geolocation.watchPosition(
    pos => {
      S.pos = { lat: pos.coords.latitude, lng: pos.coords.longitude, acc: pos.coords.accuracy };
      S.posState = 'on';
      render();
    },
    err => {
      S.posState = err.code === err.PERMISSION_DENIED ? 'denied' : 'error';
      watchId = null; S.pos = null;
      render();
    },
    { enableHighAccuracy: true, maximumAge: 20000, timeout: 15000 }
  );
}

/* demo position — lets you see distances without sharing real GPS */
function simulateCity(cityId) {
  const c = CITIES.find(x => x.id === cityId);
  if (!c) return;
  if (watchId != null) { navigator.geolocation.clearWatch(watchId); watchId = null; }
  S.pos = { lat: c.lat, lng: c.lng, acc: 0, simulated: true };
  S.posState = 'sim';
  render();
}

/* ── control sync ───────────────────────────────────────────────── */
function syncControls() {
  document.querySelectorAll('[data-city]').forEach(el =>
    el.classList.toggle('on', el.dataset.city === S.city));
  document.querySelectorAll('[data-cat]').forEach(el =>
    el.classList.toggle('on', S.cats.has(el.dataset.cat)));
  document.querySelectorAll('[data-diet]').forEach(el =>
    el.classList.toggle('on', S.diets.has(el.dataset.diet)));
  document.querySelectorAll('[data-view]').forEach(el =>
    el.classList.toggle('on', el.dataset.view === S.view));

  $('#adults').value = S.adults;
  $('#kids').value = S.kids;
  $('#rate').value = S.rate;
  $('#party-label').textContent = `${partySize()} people`;
  $('#budget').value = S.maxPP;
  $('#budget-label').textContent = S.maxPP >= 700 ? 'any price' : `≤ ${S.maxPP} kr per person`;
  $('#sort').value = S.sort;

  const gps = $('#gps');
  const state = { off: '📍 Turn on location', asking: '⏳ Finding you…', on: '🟢 Location on',
                  sim: '🧪 Simulated location', denied: '⚠️ Location blocked', error: '⚠️ Location unavailable' };
  gps.textContent = state[S.posState];
  gps.classList.toggle('on', S.posState === 'on' || S.posState === 'sim');

  $('#sort-dist').disabled = !S.pos;
}

/* ── events section ─────────────────────────────────────────────── */
function renderEvents() {
  const list = EVENTS.filter(e => S.city === 'all' || e.city === S.city || e.city === 'all');
  const wrap = $('#events');
  wrap.innerHTML = list.map(eventHTML).join('');
  hydrateThumbs(wrap);
}

/* ── wiring ─────────────────────────────────────────────────────── */
function buildStaticUI() {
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
}

function bind() {
  /* search */
  const box = $('#q');
  box.addEventListener('input', () => { S.q = box.value.trim(); render(); });
  box.addEventListener('keydown', e => { if (e.key === 'Escape') { box.value = ''; S.q = ''; render(); } });
  $('#q-clear').addEventListener('click', () => { box.value = ''; S.q = ''; box.focus(); render(); });

  /* quick suggestions */
  document.querySelectorAll('[data-suggest]').forEach(el =>
    el.addEventListener('click', () => { box.value = el.dataset.suggest; S.q = el.dataset.suggest; render(); window.scrollTo({ top: $('#results').offsetTop - 120, behavior: 'smooth' }); }));

  /* one delegated click handler for everything else */
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-city],[data-cat],[data-diet],[data-view],[data-fav],[data-id],[data-sim],[data-act],[data-tagsearch]');
    if (!t) return;

    if (t.dataset.fav) {                                  // save / unsave
      e.stopPropagation();
      const id = t.dataset.fav;
      S.saved.has(id) ? S.saved.delete(id) : S.saved.add(id);
      persist();
      if ($('#sheet').classList.contains('open')) openDetail(id);
      render(); return;
    }
    if (t.dataset.city)  { S.city = t.dataset.city; renderEvents(); render();
                           if (t.classList.contains('citycard')) window.scrollTo({ top: $('#results').offsetTop - 120, behavior: 'smooth' }); return; }
    if (t.dataset.cat)   { S.cats.has(t.dataset.cat) ? S.cats.delete(t.dataset.cat) : S.cats.add(t.dataset.cat); render(); return; }
    if (t.dataset.diet)  { S.diets.has(t.dataset.diet) ? S.diets.delete(t.dataset.diet) : S.diets.add(t.dataset.diet); render(); return; }
    if (t.dataset.view)  { S.view = t.dataset.view; render(); window.scrollTo({ top: $('#results').offsetTop - 120, behavior: 'smooth' }); return; }
    if (t.dataset.sim)   { simulateCity(t.dataset.sim); return; }
    if (t.dataset.tagsearch) { closeDetail(); box.value = t.dataset.tagsearch; S.q = t.dataset.tagsearch; render(); return; }
    if (t.dataset.act === 'reset') {
      S.q = ''; box.value = ''; S.city = 'all'; S.cats.clear(); S.diets.clear();
      S.maxPP = 700; S.view = 'explore'; renderEvents(); render(); return;
    }
    if (t.dataset.id)    { openDetail(t.dataset.id); return; }
  });

  /* keyboard open on cards */
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeDetail();
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('card')) {
      e.preventDefault(); openDetail(e.target.dataset.id);
    }
    if (e.key === '/' && document.activeElement !== box) { e.preventDefault(); box.focus(); }
  });

  /* sheet */
  $('#sheet-close').addEventListener('click', closeDetail);
  $('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeDetail(); });

  /* location */
  $('#gps').addEventListener('click', toggleLocation);

  /* party / rate / budget / sort */
  $('#adults').addEventListener('input', e => { S.adults = Math.max(0, +e.target.value || 0); persist(); render(); });
  $('#kids').addEventListener('input',   e => { S.kids   = Math.max(0, +e.target.value || 0); persist(); render(); });
  $('#rate').addEventListener('input',   e => { S.rate   = Math.max(1, +e.target.value || TRIP.rate); persist(); render(); });
  $('#budget').addEventListener('input', e => { S.maxPP = +e.target.value; render(); });
  $('#sort').addEventListener('change',  e => { S.sort = e.target.value; render(); });

  $('#settings-toggle').addEventListener('click', () => {
    const panel = $('#settings');
    panel.hidden = !panel.hidden;
    $('#settings-toggle').setAttribute('aria-expanded', String(!panel.hidden));
  });
}

/* ── go ─────────────────────────────────────────────────────────── */
buildStaticUI();
bind();
renderEvents();
render();
