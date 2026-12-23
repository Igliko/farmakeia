// Όλη η Ελλάδα: διαβάζει τις περιοχές του vrisko.gr και γράφει το data/greece.json.
// Τρέχει κάθε ~2 ώρες (μέσα από το loop.yml) και κάθε φορά διαβάζει ένα κομμάτι των περιοχών.
// Η Πάτρα ενημερώνεται χωριστά κάθε 15' (update.mjs).
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { get, sleep, athensNow } from './net.mjs';
import { parseList, parseCoords, merge, clean } from './parse.mjs';
import { geocode } from './geocode.mjs';
import { buildTowns, CITY } from './towns.mjs';
import { addToRoster } from './roster.mjs';
import { loadAll, exactPos, phoneIndex } from './fixpos.mjs';
import { tidyKit } from './names.mjs';
import { hoods, moreAreas } from './hoods.mjs';
import { fixFar } from './sanity.mjs';

const BASE = 'https://www.vrisko.gr';
const f = (p) => new URL('../data/' + p, import.meta.url);
const readJson = async (p, d) => { try { return JSON.parse(await readFile(f(p), 'utf8')); } catch { return d; } };
const save = (p, d) => writeFile(f(p), JSON.stringify(d) + '\n');
const START = Date.now();
const BUDGET = (+process.env.TIME_BUDGET_MIN || 300) * 60000; // πόσο το πολύ να τρέξει
const timeLeft = () => BUDGET - (Date.now() - START);
const SKIP = new Set(['patra']); // η Πάτρα έχει δικό της αρχείο

await mkdir(f(''), { recursive: true });

// 1) Λίστα περιοχών (ξαναχτίζεται μία φορά την εβδομάδα)
let areas = await readJson('areas.json', null);
if (!areas || !areas.items?.length || Date.now() - new Date(areas.built).getTime() > 7 * 864e5) {
  const home = await get(BASE + '/efimeries-farmakeion/');
  const prefs = [...new Set([...home.matchAll(/href=["']?([^"'\s>]*SelectedPrefecture=[^"'\s>]+)/g)].map((m) => m[1].replace(/&amp;/g, '&')))]
    .map((u) => (u.startsWith('http') ? u : BASE + u));
  const items = [];
  for (const u of prefs) {
    const pref = decodeURIComponent(u.split('SelectedPrefecture=')[1]).replace(/\+/g, ' ');
    const h = await get(u);
    for (const m of (h || '').matchAll(/class="RegionDescription">\s*<a href=["']?(?:https:\/\/www\.vrisko\.gr)?\/efimeries-farmakeion\/([^"'\/\s>]+)\/?["']?>([\s\S]*?)<\/a>/g)) {
      if (!items.some((x) => x.slug === m[1])) items.push({ slug: m[1], name: clean(m[2]), pref });
    }
    await sleep(800);
  }
  // Νομοί με μία μόνο περιοχή: το vrisko δίνει κατευθείαν link στην περιοχή (π.χ. ΙΩΑΝΝΙΝΩΝ -> /ioannina/)
  for (const m of home.matchAll(/<li><a href=["']?(?:https:\/\/www\.vrisko\.gr)?\/efimeries-farmakeion\/([a-z0-9-]+)\/?["']?>([^<]+)<\/a><\/li>/g)) {
    const pref = clean(m[2]);
    if (!items.some((x) => x.slug === m[1])) items.push({ slug: m[1], name: CITY[m[1]] || pref.charAt(0) + pref.slice(1).toLowerCase(), pref });
  }
  if (items.length < 50) throw new Error('Βρέθηκαν μόνο ' + items.length + ' περιοχές: μάλλον άλλαξε το vrisko.');
  // Περιοχές που το vrisko δεν έδειξε αυτή τη φορά (π.χ. γιατί δεν έχουν εφημερίες αυτή την εβδομάδα) δεν τις πετάμε:
  // έχουν σελίδα στο σάιτ και στη Google.
  for (const o of areas?.items || []) if (!items.some((x) => x.slug === o.slug)) items.push(o);
  areas = { built: new Date().toISOString(), items };
  await save('areas.json', areas);
  console.log('Περιοχές:', items.length, 'σε', prefs.length, 'νομούς');
}
for (const a of areas.items) if (CITY[a.slug]) a.name = CITY[a.slug]; // «Φθιωτιδας» -> «Λαμία» κ.λπ.

// 2) Συντεταγμένες ΠΡΩΤΑ, όσο το vrisko είναι «φρέσκο» (μετά από πολλές σελίδες σταματάει να τις δίνει).
//    Για φαρμακεία που ξέρουμε από την προηγούμενη φορά· τα καινούργια παίρνουν θέση στην επόμενη.
const old = await readJson('greece.json', { pharmacies: [] });
const geo = await readJson('geo-gr.json', {});
const patraGeo = await readJson('geo.json', {});
let found = 0, tries = 0, misses = 0;
const MAX_GEO = +process.env.MAX_GEO || 30;
// παλιές αποτυχίες (0) τις ξαναδοκιμάζουμε
for (const k of Object.keys(geo)) if (!geo[k]) delete geo[k];
for (const p of old.pharmacies || []) {
  if (geo[p.id] || patraGeo[p.id]) continue;
  if (!p.mapUrl) continue;
  if (tries >= MAX_GEO) break;
  tries++;
  try {
    const h = await get(p.mapUrl, 1);
    const c = h ? parseCoords(h) : null;
    if (c) { geo[p.id] = c; found++; misses = 0; }
    else if (++misses >= 8) { console.warn('Το vrisko σταμάτησε να δίνει θέσεις, συνεχίζω την επόμενη φορά.'); break; }
  } catch { if (++misses >= 8) break; }
  if (found && found % 50 === 0) await save('geo-gr.json', geo);
  await sleep(1500);
  if (tries % 25 === 0) console.log(`  vrisko θέσεις: ${found}/${tries}`);
}
await save('geo-gr.json', geo);
console.log(`Νέες θέσεις από vrisko: ${found} (από ${tries} δοκιμές)`);

// 3) Φαρμακεία ανά περιοχή
const now = athensNow();
const oldByArea = new Map();
// Μετά τα μεσάνυχτα το vrisko δείχνει μόνο το πρόγραμμα της νέας μέρας. Οι χθεσινές εφημερίες που κρατάνε ακόμα
// (π.χ. 21:00 → 08:00) χάνονταν και ως το πρωί φαίνονταν σχεδόν κανένα ανοιχτό. Κρατάμε όσες δεν έχουν λήξει (όπως το update.mjs της Πάτρας).
function keepLive(fresh, old) {
  const byId = new Map(fresh.map((p) => [p.id, p]));
  for (const o of old) {
    const live = (o.slots || []).filter((s) => s.to > now);
    if (!live.length) continue;
    const p = byId.get(o.id);
    if (!p) { byId.set(o.id, { ...o, slots: live }); continue; }
    for (const s of live) if (!p.slots.some((x) => x.from === s.from && x.to === s.to)) p.slots.push(s);
    p.slots.sort((x, y) => x.from.localeCompare(y.from));
  }
  return [...byId.values()];
}
for (const p of old.pharmacies || []) for (const r of [p.r, ...(p.rs || [])]) { if (!oldByArea.has(r)) oldByArea.set(r, []); oldByArea.get(r).push(p); }

// Το vrisko δίνει άδειες σελίδες μετά από ~150-180 αιτήματα. Γι' αυτό κάθε ενημέρωση διαβάζει
// ένα κομμάτι των περιοχών και για τις υπόλοιπες κρατά τα παλιά.
// Σειρά: πρώτα όσες δεν έχουν διαβαστεί σήμερα, με τις μεγάλες πόλεις μπροστά (πιο πολλά φαρμακεία στο πρόγραμμα), μετά αυτές που
// διαβάστηκαν πιο παλιά. Έτσι λίγο μετά τα μεσάνυχτα οι περισσότεροι βλέπουν ήδη το σημερινό πρόγραμμα, με τα ίδια αιτήματα.
// Οι γειτονιές («Αθήνα - Κυψέλη») πάνε τελευταίες: τα φαρμακεία τους τα δίνει ήδη η σελίδα της πόλης.
const PER_RUN = +process.env.AREAS_PER_RUN || 120;
const cur = await readJson('cursor.json', {});
const fail = { ...(cur.fail || {}) }; // πόσες φορές στη σειρά δεν διαβάστηκε μια περιοχή: αυτές πάνε πιο πίσω, για να μη μας κολλάνε
const areaTimes = { ...(old.areas || {}) };
const H = hoods(areas.items), size = {};
for (const o of Object.values(await readJson('roster.json', {}))) size[o.r] = (size[o.r] || 0) + 1;
const prio = (a) => ((areaTimes[a.slug] || '').slice(0, 10) === now.slice(0, 10) ? 2 : size[a.slug] && !H.some((h) => h.slug === a.slug) ? 0 : 1);
const order = areas.items.filter((a) => !SKIP.has(a.slug)).map((a, n) => ({ a, n }))
  .sort((x, y) => prio(x.a) - prio(y.a) || (fail[x.a.slug] || 0) - (fail[y.a.slug] || 0) || (prio(x.a) === 0 ? size[y.a.slug] - size[x.a.slug] : 0) || (areaTimes[x.a.slug] || '').localeCompare(areaTimes[y.a.slug] || '') || x.n - y.n)
  .map((x) => x.a);
let ok = 0, blocked = 0, i = 0;
for (; i < order.length; i++) {
  if (ok >= PER_RUN || blocked >= 3 || timeLeft() < 15 * 60000) break;
  const a = order[i];
  let good = false;
  try {
    const h = await get(`${BASE}/efimeries-farmakeion/${a.slug}/`, 2);
    if (h === null) { good = true; oldByArea.set(a.slug, []); } // η περιοχή δεν υπάρχει πια
    else if (h.includes('DutiesResults')) { good = true; oldByArea.set(a.slug, keepLive(merge(parseList(h)), oldByArea.get(a.slug) || [])); }
    if (good) areaTimes[a.slug] = athensNow(); // πότε διαβάστηκε τελευταία φορά αυτή η περιοχή
    else console.warn('Άδεια/μπλοκαρισμένη σελίδα:', a.slug);
  } catch (e) { console.warn('Δεν διαβάστηκε:', a.slug); }
  if (good) { ok++; blocked = 0; delete fail[a.slug]; } else { blocked++; fail[a.slug] = (fail[a.slug] || 0) + 1; }
  await sleep(2000);
}
await save('cursor.json', { at: now, fail }); // το «at» το κοιτάει το loop.yml
console.log(`Περιοχές: διαβάστηκαν ${ok} (πρώτη: ${order[0]?.slug}), μπλοκαρίσματα: ${blocked}`);

const all = new Map();
for (const a of areas.items) {
  if (SKIP.has(a.slug)) continue;
  for (const p of oldByArea.get(a.slug) || []) {
    if (all.has(p.id)) { const q = all.get(p.id); if (q.r !== a.slug && !q.rs.includes(a.slug)) q.rs.push(a.slug); for (const s of p.slots) if (!q.slots.some((x) => x.from === s.from && x.to === s.to)) q.slots.push(s); continue; }
    all.set(p.id, { ...p, r: a.slug, rs: [] });
  }
}

// 3β) Όσα δεν πήραν θέση από το vrisko: από τη διεύθυνση, μέσω OpenStreetMap
const townOf = Object.fromEntries(areas.items.map((a) => [a.slug, a.name]));
let osm = 0, osmTried = 0;
const MAX_OSM = +process.env.MAX_OSM || 250;
for (const p of all.values()) {
  if (geo[p.id] || patraGeo[p.id] || osmTried >= MAX_OSM || timeLeft() < 6 * 60000) continue;
  osmTried++;
  try { const c = await geocode(p, townOf[p.r]); if (c) { geo[p.id] = c; osm++; } }
  catch (e) { console.warn('OpenStreetMap:', e.message); if (/429|403/.test(e.message)) break; }
  if (osmTried % 25 === 0) console.log(`  OpenStreetMap: ${osm}/${osmTried}`);
  if (osm && osm % 50 === 0) await save('geo-gr.json', geo);
}
await save('geo-gr.json', geo);
console.log(`Θέσεις από OpenStreetMap: ${osm} από ${osmTried}`);

// 3γ) Χωρίς καθόλου θέση: από το OpenStreetMap/Overture, με το τηλέφωνο
{
  const items = await loadAll(), byPhone = phoneIndex(items);
  let fixed = 0;
  for (const p of all.values()) {
    const c = geo[p.id] || patraGeo[p.id];
    if (c) continue; // τις υπόλοιπες τις κρίνει πιο κάτω το sanity.mjs
    const e = exactPos({ phone: p.phone, lat: null, lng: null }, items, byPhone);
    if (e) { geo[p.id] = e; fixed++; }
  }
  if (fixed) await save('geo-gr.json', geo);
  console.log('Ακριβής θέση από OpenStreetMap/Overture για', fixed, 'φαρμακεία');
}

// 4) Αρχείο για το σάιτ (σύντομα ονόματα πεδίων για μικρό μέγεθος)
const names = Object.fromEntries(areas.items.map((a) => [a.slug, a.name]));
const tidy = await tidyKit(); // «ΣΥΣΤΕΓΑΣΜΕΝΑ ΦΑΡΜΑΚΕΙΑ…» -> «Συστεγασμένα φαρμακεία…»
const pharmacies = [...all.values()]
  .map((p) => {
    const c = geo[p.id] || patraGeo[p.id], rs = moreAreas(p, H);
    return { id: p.id, name: tidy.name(p.name), address: tidy.street(p.address), area: p.area !== 'Πάτρα' ? p.area : '', town: names[p.r] || '', zip: p.zip, phone: p.phone, mapUrl: c ? undefined : p.mapUrl, r: p.r, rs: rs.length ? rs : undefined,
      lat: c ? c[0] : null, lng: c ? c[1] : null, ap: c && c[2] ? 1 : undefined, slots: p.slots.filter((s) => s.to > now).sort((x, y) => x.from.localeCompare(y.from)) };
  })
  .filter((p) => p.slots.length);
await save('greece.json', { updated: now, source: BASE + '/efimeries-farmakeion/', areas: areaTimes, pharmacies });
console.log('Φαρμακεία στις εφημερίες (roster):', await addToRoster(pharmacies, now));
// Έλεγχος θέσεων: όσες είναι λάθος ή αβέβαιες
const far = await fixFar();
for (const m of far) { const p = pharmacies.find((x) => x.id === m.id); if (p) { [p.lat, p.lng] = m.c; p.ap = m.c[2] ? 1 : undefined; } }
console.log('Θέσεις που διορθώθηκαν:', far.length);

// Λίστα πόλεων για την αναζήτηση (σάιτ + bot)
const towns = await buildTowns(areas.items, pharmacies);
await save('towns.json', towns);
console.log(`OK: ${pharmacies.length} φαρμακεία, ${pharmacies.filter((p) => p.lat).length} με θέση, ${found} νέες θέσεις, ${towns.length} πόλεις.`);

// Ελαφρύ αρχείο για την αρχική σελίδα
try { const { writeLite } = await import('./lite.mjs'); await writeLite(); } catch (e) { console.warn('lite.json:', e.message); }
