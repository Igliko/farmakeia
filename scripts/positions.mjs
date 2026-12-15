// Φαρμακεία που έχουν ακόμα θέση «κατά προσέγγιση» (κέντρο ταχυδρομικού κώδικα) ή καθόλου θέση:
// 1) σελίδα χάρτη του vrisko (ακριβής θέση), 2) αναζήτηση διεύθυνσης στο OpenStreetMap (Nominatim) κοντά στην πόλη.
// Γράφει data/geo-gr.json και διορθώνει αμέσως το data/greece.json. Τρέχει μέσα από το loop.yml μετά το greece.mjs.
import { readFile, writeFile } from 'node:fs/promises';
import { get, sleep } from './net.mjs';
import { parseCoords } from './parse.mjs';
import { loadAll, exactPos, phoneIndex } from './fixpos.mjs';
import { areaCenters, odd } from './sanity.mjs';

const f = (p) => new URL('../data/' + p, import.meta.url);
const readJson = async (p, d) => { try { return JSON.parse(await readFile(f(p), 'utf8')); } catch { return d; } };
const km = (a, b) => Math.hypot((a[0] - b[0]) * 111.32, (a[1] - b[1]) * 111.32 * Math.cos(a[0] * Math.PI / 180));
const MAX_VRISKO = +process.env.MAX_VRISKO || 40, MAX_OSM = +process.env.MAX_OSM || 120;

const g = await readJson('greece.json', { pharmacies: [] });
const geo = await readJson('geo-gr.json', {});
const tried = await readJson('geo-tried.json', {}); // για να μη ρωτάμε τα ίδια κάθε φορά
const today = new Date().toISOString().slice(0, 10);
const recent = (k) => tried[k] && Date.parse(today) - Date.parse(tried[k]) < 14 * 864e5;
const C = areaCenters(Object.values(await readJson('roster.json', {})));
const todo = g.pharmacies.filter((p) => p.lat == null || p.ap || odd(p, C));
console.log('Χωρίς ακριβή θέση:', todo.length, '(αμφίβολες:', todo.filter((p) => odd(p, C)).length + ')');

const items = await loadAll(), byPhone = phoneIndex(items);
let vr = 0, vrOk = 0, misses = 0, os = 0, osOk = 0, mt = 0;
const UA = 'farmakeia/1.0 (https://github.com/Igliko/farmakeia)';
async function nominatim(q) {
  const u = 'https://nominatim.openstreetmap.org/search?' + new URLSearchParams({ format: 'jsonv2', limit: '3', countrycodes: 'gr', 'accept-language': 'el', q });
  const r = await fetch(u, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(15000) });
  if (r.status === 429 || r.status === 403) throw new Error('nominatim ' + r.status);
  return r.ok ? r.json() : [];
}
for (const p of todo) {
  const o = odd(p, C), approx = o ? C[p.r].c : p.lat != null ? [p.lat, p.lng] : null, R = o ? C[p.r].max : 15; // αμφίβολες: μόνο θέση μέσα στην πόλη
  let c = o ? null : exactPos(p, items, byPhone);
  if (c) mt++;
  // 1) vrisko: η σελίδα χάρτη του φαρμακείου (όχι για τις αμφίβολες: αυτές τις ψάχνουμε μόνο στο OpenStreetMap, για να μη ρωτάμε το vrisko ξανά τα ίδια)
  if (!c && !o && !recent('v' + p.id) && vr < MAX_VRISKO && misses < 8) {
    vr++; tried['v' + p.id] = today;
    try { const h = await get('https://www.vrisko.gr/details/map/' + p.id, 1); const x = h ? parseCoords(h) : null; if (x && (!approx || km(approx, x) < 25)) { c = x; vrOk++; misses = 0; } else misses++; } catch { misses++; }
    await sleep(1500);
  }
  // 2) OpenStreetMap: «οδός αριθμός, πόλη»
  if (!c && !recent('o' + p.id) && os < MAX_OSM) {
    os++; tried['o' + p.id] = today;
    const street = (p.address || '').split(/[,&]/)[0].trim();
    try {
      for (const q of [street + ', ' + (p.town || p.area || ''), street + ', ' + (p.zip || '')]) {
        const r = await nominatim(q); await sleep(1100);
        const hit = r.find((x) => ['house', 'building', 'amenity', 'shop', 'place'].includes(x.category) || x.type === 'house' || x.addresstype === 'building' || x.class === 'shop' || x.class === 'amenity')
          || r.find((x) => x.addresstype === 'road' || x.class === 'highway');
        if (hit) { const x = [+(+hit.lat).toFixed(6), +(+hit.lon).toFixed(6)]; if (!approx || km(approx, x) < R) { c = x; osOk++; break; } }
      }
    } catch (e) { console.warn(e.message); if (/429|403/.test(e.message)) os = MAX_OSM; }
  }
  if (c) { geo[p.id] = c; p.lat = c[0]; p.lng = c[1]; delete p.ap; delete p.mapUrl; }
}
await writeFile(f('geo-gr.json'), JSON.stringify(geo) + '\n');
await writeFile(f('geo-tried.json'), JSON.stringify(tried) + '\n');
await writeFile(f('greece.json'), JSON.stringify(g) + '\n');
console.log(`Θέσεις: λίστα ${mt}, vrisko ${vrOk}/${vr}, OpenStreetMap ${osOk}/${os}. Μένουν: ${g.pharmacies.filter((p) => p.lat == null || p.ap).length}`);

// Ελαφρύ αρχείο για την αρχική σελίδα
try { const { writeLite } = await import('./lite.mjs'); await writeLite(); } catch (e) { console.warn('lite.json:', e.message); }
