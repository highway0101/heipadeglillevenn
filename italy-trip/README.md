# 🇮🇹 Italia 2026 — family trip site

A personal trip planner for **Milan · Florence · Rome · Naples**, built for a family of **six**.
Everything is priced as the **real total for the whole party, in NOK**.

Open `italy-trip/index.html` in any browser. No build step, no server, no dependencies.

---

## What it does

**Search** — one bar, searches names, descriptions, tags, neighbourhoods, cuisines and cities at
once. Every word has to match, so `naples halal` narrows properly. Quick-suggest chips under the
bar for the common ones. Press `/` anywhere to jump into the search box.

**Filters** — city, category (activities, museums, swim & beach, rentals, experiences, food),
`Halal only`, `Vegetarian only`, a max-price-per-person slider, and four sort modes
(recommended, cheapest, best rated, closest to me).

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

**Deals & what's on** — free-entry days (first Sunday of the month at every state museum, last
Sunday at the Vatican), the Uffizi afternoon discount, and the recurring summer festivals, each
linking to the official live programme.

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
    ├── data.js       76 places, 12 events — prices, coordinates, diet tags, tips
    ├── images.js     SVG illustration engine + lazy Wikipedia photo loader
    └── app.js        search, filters, geolocation, NOK pricing, detail sheets
```

To add a place, drop an object into `ITEMS` in `data.js`. `unit` is `'pp'` (per person,
`priceAdult`/`priceChild`), `'group'` (`groupPrice` + `capacity`, for boats and cars) or `'free'`.
`scene` picks the illustration, `wiki` picks the photo.

---

## Before you go

Italian ticket prices, opening days and festival dates move every season. The prices here are the
published 2026 figures and every card links to the official site — check the ones you're building
a day around, especially Pompeii and the Uffizi, which need timed slots booked in advance.
