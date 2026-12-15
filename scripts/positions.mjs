// Φαρμακεία του προγράμματος που έχουν θέση «κατά προσέγγιση» (δες sanity.mjs) ή καθόλου θέση:
// 1) OpenStreetMap/Overture (fixpos.mjs), 2) σελίδα χάρτη του vrisko, 3) αναζήτηση διεύθυνσης στο OpenStreetMap (Nominatim).
// Γράφει data/geo-gr.json και διορθώνει αμέσως το data/greece.json. Τρέχει μέσα από το loop.yml μετά το greece.mjs.
import { readFile, writeFile } from 'node:fs/promises';
import { get, sleep } from './net.mjs';
import { parseCoords } from './parse.mjs';
import { km } from './match.mjs';
import { loadAll, exactPos, phoneIndex } from './fixpos.mjs';
import { judge } from './sanity.mjs';

const f = (p) => new URL('../data/' + p, import.meta.url);
const readJson = async (p, d) => { try { return JSON.parse(await readFile(f(p), 'utf8')); } catch { return d; } };
const MAX_VRISKO = +process.env.MAX_VRISKO || 40, MAX_OSM = +process.env.MAX_OSM || 120;
const STOP = Date.now() + (+process.env.POS_MINUTES || 6) * 60000; // μετά δεν ρωτάμε άλλα, συνεχίζει την επόμενη φορά (τα αρχεία γράφονται στο τέλος)

const g = await readJson('greece.json', { pharmacies: [] });
const geo = await readJson('geo-gr.json', {});
const tried = await readJson('geo-tried.json', {}); // για να μη ρωτάμε τα ίδια κάθε φορά
const today = new Date().toISOString().slice(0, 10);
const recent = (k) => tried[k] && Date.parse(today) - Date.parse(tried[k]) < 14 * 864e5;
const todo = g.pharmacies.filter((p) => p.lat == null || p.ap);
console.log('Χωρίς ακριβή θέση:', todo.length);

const items = await loadAll(), byPhone = phoneIndex(items);
const pref = Object.fromEntries((await readJson('areas.json', { items: [] })).items.map((a) => [a.slug, a.pref]));
const zip = Object.fromEntries(g.pharmacies.map((p) => [p.id, p.zip]));
const roster = await readJson('roster.json', {});
const J = judge(Object.entries(roster).map(([id, o]) => ({ id, ...o, z: o.z || zip[id], weak: geo[id]?.[2] })), items, pref);
// Τι αξίζει μια θέση που βρήκαμε: 0 = ακριβής (δεν την ξανακρίνουμε), 1 = πάλι «κατά προσέγγιση» (π.χ. μόνο ο δρόμος), null = άλλη πόλη
const value = (p, c) => { const q = { id: p.id, n: p.name, a: p.address, ph: p.phone, z: p.zip, r: p.r }; return !J.inside(q, c) || J.out(q, c) || J.away(q, c) ? null : J.borrowed(q, c) || J.shared(q, c) ? 1 : 0; };
let vr = 0, vrOk = 0, misses = 0, os = 0, osOk = 0, osNear = 0, mt = 0;
const UA = 'farmakeia/1.0 (https://github.com/Igliko/farmakeia)';
async function nominatim(q) {
  const u = 'https://nominatim.openstreetmap.org/search?' + new URLSearchParams({ format: 'jsonv2', limit: '3', countrycodes: 'gr', 'accept-language': 'el', addressdetails: '1', q });
  const r = await fetch(u, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(15000) });
  if (r.status === 429 || r.status === 403) throw new Error('nominatim ' + r.status);
  return r.ok ? r.json() : [];
}
for (const p of todo) {
  let c = p.lat == null || geo[p.id]?.[2] === 1 ? exactPos(p, items, byPhone, 3, (x) => value(p, x) !== null) : null;
  if (c) mt++;
  // η σελίδα χάρτη του φαρμακείου στο vrisko
  if (!c && !recent('v' + p.id) && vr < MAX_VRISKO && misses < 8 && Date.now() < STOP) {
    vr++; tried['v' + p.id] = today;
    try { const h = await get('https://www.vrisko.gr/details/map/' + p.id, 1), x = h ? parseCoords(h) : null, v = x ? value(p, x) : null; if (v !== null) { c = [...x, v]; misses = 0; if (!v) vrOk++; } else misses++; } catch { misses++; }
    await sleep(1500);
  }
  // OpenStreetMap: «οδός αριθμός, πόλη»
  if (!(c && !c[2]) && !recent('o' + p.id) && os < MAX_OSM && Date.now() < STOP) {
    os++; tried['o' + p.id] = today;
    const street = (p.address || '').split(/[,&]/)[0].trim(), num = (street.match(/(\d+)\D*$/) || [])[1];
    const town = (p.address || '').split(',').slice(1).at(-1)?.split(' - ')[0].trim() || p.town || p.area || '';
    try {
      if (num) for (const q of [street + ', ' + town, street + ', ' + (p.zip || '')]) {
        const r = await nominatim(q); await sleep(1100);
        const hit = r.find((x) => parseInt(x.address?.house_number) === +num); // μόνο αν βρήκε και τον αριθμό
        if (hit) { const x = [+(+hit.lat).toFixed(6), +(+hit.lon).toFixed(6)]; if (value(p, x) !== null) { c = [...x, 0]; osOk++; break; } }
      }
      else { // χωριό ή πλατεία («Νέο Σούλι, Σέρρες»): το κέντρο του χωριού, πάλι «κατά προσέγγιση» αλλά όχι στην πόλη
        const r = await nominatim(street === town ? town + ', ' + (p.zip || '') : street + ', ' + town); await sleep(1100);
        const hit = r.find((x) => ['place', 'boundary', 'leisure', 'highway'].includes(x.category) && value(p, [+x.lat, +x.lon]) !== null);
        if (hit && !c) { c = [+(+hit.lat).toFixed(6), +(+hit.lon).toFixed(6), 1]; osNear++; }
      }
    } catch (e) { console.warn(e.message); if (/429|403/.test(e.message)) os = MAX_OSM; }
  }
  if (c && !(c[2] && p.ap && p.lat != null && km(c, [p.lat, p.lng]) < 0.02)) { geo[p.id] = c; p.lat = c[0]; p.lng = c[1]; if (c[2]) p.ap = 1; else delete p.ap; delete p.mapUrl; if (roster[p.id]) { roster[p.id].lat = c[0]; roster[p.id].lng = c[1]; } }
}
await writeFile(f('geo-gr.json'), JSON.stringify(geo) + '\n');
await writeFile(f('geo-tried.json'), JSON.stringify(tried) + '\n');
await writeFile(f('roster.json'), JSON.stringify(roster) + '\n');
await writeFile(f('greece.json'), JSON.stringify(g) + '\n');
console.log(`Θέσεις: λίστα ${mt}, vrisko ${vrOk}/${vr}, OpenStreetMap ${osOk}/${os} (και ${osNear} στο σωστό χωριό). Μένουν: ${g.pharmacies.filter((p) => p.lat == null || p.ap).length}`);

// Ελαφρύ αρχείο για την αρχική σελίδα
try { const { writeLite } = await import('./lite.mjs'); await writeLite(); } catch (e) { console.warn('lite.json:', e.message); }
