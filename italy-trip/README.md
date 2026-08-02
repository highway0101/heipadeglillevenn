# 🇮🇹 Italia 2026 — family trip site

A personal trip planner for **Milan · Florence · Rome · Naples**, built for a family of **six**.
Everything is priced as the **real total for the whole party, in NOK**.

Open `italy-trip/index.html` in any browser. No build step, no server, no dependencies.

---

## What it does

**Search with autocomplete** — start typing and a dropdown offers four kinds of result:
an **experience** (“Boats & water”), a **city**, a **theme** (`hidden gem`, `no-licence`), or a
specific **place**. Picking a place opens it straight away; picking anything else applies it as a
filter. Arrow keys and Enter work, and `/` anywhere jumps into the box. Free-text search still
matches names, descriptions, tags, neighbourhoods and cuisines — every word has to match, so
`naples halal` narrows properly.

**Experience picker** — sixteen tiles under the search bar for when you know the *kind* of thing
you want rather than the name: Free & beautiful, Boats & water, Swimming, Halal food, Vegetarian
food, Cheap eats, Art & museums, Ancient & ruins, Bikes & wheels, With the kids, Rainy or too hot,
Sunset & evening, Day trips, Markets & street, Everything free, Must-do. Each shows its count. Tap
to apply, tap again to clear.

**Filters** — city chips in a sticky toolbar, plus a collapsible panel for type (sights, museums,
boats, swim, wheels, day trips, food), `Halal only`, `Vegetarian only` and a max-price-per-person
slider. Everything active shows as a removable chip with a **Clear all**, so you can always see
why the list looks the way it does. Four sort modes: recommended, cheapest, best rated, closest.

**Prices in NOK, for six** — every card shows what the whole family actually pays, worked out from
adult and child prices. Change the party split (adults/children) and the €→NOK rate in
**⚙️ Party & currency** and every price on the page updates. Under-18s are free at Italian state
museums, which is already built into the numbers.

**Red = really cheap.** Price bands, per person:

| Band | Per person | Colour |
|---|---|---|
| `FREE` | 0 kr | bright red |
| `SUPER CHEAP` | ≤ 60 kr | red |
| `Cheap` | ≤ 130 kr | orange |
| `Mid-range` | ≤ 300 kr | amber |
| `Splurge` | > 300 kr | blue |

**Location tracking** — tap *Turn on location* and the site watches your position live. Every card
then shows how far away it is and roughly how long it takes (walking under 5 km, transit up to
60 km, train beyond that). A **“You're in Rome — closest to you right now”** strip appears at the
top, re-sorting as you move, and the detail view gives you turn-by-turn directions from wherever
you're standing. Position is computed on the device and never sent anywhere. No GPS? The settings
panel has simulate-a-city buttons so you can preview distances from each city centre.

**Saved plan** — heart anything; the `♥ Saved` tab keeps them with a running total of what the
saved list would cost the six of you. Stored in the browser, survives refreshes.

**Deals & what's on** — 18 entries: free-entry days (first Sunday of the month at every state
museum, last Sunday at the Vatican, €1 museum night in May), the Uffizi afternoon discount, and
recurring festivals from Calcio Storico to Napoli Pizza Village, each linking to the official
live programme.

---

## The food

Every restaurant is tagged `Halal`, `Vegetarian`, or both, with a rating and the price for six.
Halal coverage is strongest in Milan (Porta Venezia) and Rome (the Termini/Esquilino block); it is
genuinely thin in Naples, so the few reliable places there are called out as such. Vegetarians are
covered everywhere — in Naples the famous pizzerias serve a marinara and margherita menu with no
meat on it at all.

Halal certification varies venue to venue and changes. Look for the certificate in the window and
ask *“è halal?”* — the cards say so where it matters.

---

## Pictures

Each card carries a hand-built SVG illustration matched to what it is — a duomo, a volcano, a
boat, a plate of falafel. These are drawn in code, so they always render: offline, on a plane, with
a blocked network. When you are online, a matching photograph is fetched from Wikipedia's public
API and cross-fades over the illustration, then cached for 30 days.

On restaurant cards the photo shows the **cuisine**, not the venue.

---

## Files

```
italy-trip/
├── index.html        page shell
├── css/styles.css    all styling, responsive + reduced-motion
└── js/
    ├── data.js       157 places, 18 events — prices, coordinates, diet tags, tips
    ├── images.js     56 SVG illustrations + lazy Wikipedia photo loader
    └── app.js        experience picker, autocomplete, filters, geolocation, pricing
```

To add a place, drop an object into `ITEMS` in `data.js`. `unit` is `'pp'` (per person,
`priceAdult`/`priceChild`), `'group'` (`groupPrice` + `capacity`, for boats and cars) or `'free'`.
`scene` picks the illustration, `wiki` picks the photo. The experience tiles are the `MOODS`
array in `app.js` — each is just a predicate over an item, so a new one is three lines.

**What's in it:** 157 places — Milan 38, Florence 34, Rome 39, Naples 46. **46 of them are free**,
14 are boats and water (no-licence hire on Como, Bracciano, Capri, Procida and Sorrento, kayaking
in three cities, ferries and a skippered gozzo), 13 are swimming, 38 are food.

---

## Before you go

Italian ticket prices, opening days and festival dates move every season. The prices here are the
published 2026 figures and every card links to the official site — check the ones you're building
a day around, especially Pompeii and the Uffizi, which need timed slots booked in advance.
