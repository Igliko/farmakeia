// Ενώνει τα φαρμακεία από τρεις πηγές -> data/all.json, το καθένα μία φορά:
//  1) πρόγραμμα εφημεριών (data/roster.json, Φαρμακευτικοί Σύλλογοι): σίγουρα υπαρκτά, με επίσημο όνομα, διεύθυνση και τηλέφωνο
//  2) OpenStreetMap (data/osm.json): καλή θέση, ωράρια   3) Overture Maps (data/overture.json)
// Ίδιο φαρμακείο = ίδιο τηλέφωνο, ή ίδιο σημείο (< 35 μ.), ή κοντά και: παρόμοιο όνομα (< 150 μ.), ίδια οδός και αριθμός (< 300 μ.),
// ή το ένα από τα δύο δεν έχει όνομα (< 100 μ.). Ό,τι λείπει από το ένα (τηλέφωνο, οδός, ωράριο) το συμπληρώνει το άλλο.
import { readFile, writeFile } from 'node:fs/promises';

const D = new URL('../data/', import.meta.url);
const read = async f => { try { return JSON.parse(await readFile(new URL(f, D), 'utf8')); } catch { return null; } };

function m(a, b) { const dy = (a[0] - b[0]) * 111320, dx = (a[1] - b[1]) * 111320 * Math.cos(a[0] * Math.PI / 180); return Math.hypot(dx, dy); }
const norm = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/φαρμακει[οα]|pharmacy|farmakeio|φαρμακοποιος|\bοε\b|\bεε\b|\bικε\b|[^a-zα-ω0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 2);
function sameName(a, b) { const A = norm(a), B = new Set(norm(b)); if (!A.length || !B.size) return false; return A.some(w => B.has(w)); }

const plain = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/ς/g, 'σ').trim();
export const noName = s => !plain(s) || /^(το )?(φαρμακει[οα]|φαρμακιο|pharmacy|farmakeio|farmakio|drug ?store)$/.test(plain(s));
// Δεν είναι φαρμακεία για τον κόσμο: κτηνιατρικά, φαρμακαποθήκες, ΕΟΠΥΥ (μόνο φάρμακα υψηλού κόστους), κοινωνικά ιατρεία, σύλλογοι, ορθοπεδικά κ.ά.
const NOT = /κτηνιατρ|veterinar|pet ?shop|pet area|φαρμακαποθηκ|εοπυυ|κοινωνικο (φαρμακει|ιατρει)|αγροτικο ιατρειο|φαρμακευτικοσ συλλογοσ|συνεταιρισμοσ|agropharmacy|φυτωρι|φυτοφαρμακ|νοσοκομειακο φαρμακει|alliance healthcare|adelco|οδοντοπρομηθ|οδοντολογοσ/;
const isPharmacy = it => { const n = plain(it[2]); return !NOT.test(n) && !(/ορθοπ(αι|ε)δικα/.test(n) && !/φαρμακ/.test(n)); };
const digits = s => { const d = (s || '').replace(/\D/g, '').slice(-10); return d.length === 10 ? d : ''; };
// «Καποδιστρίου 14» και «Ι. Καποδιστρίου 14, Άργος» -> ίδια οδός και αριθμός
export function sameAddr(a, b) {
  const A = plain((a || '').split(',')[0]), B = plain((b || '').split(',')[0]), x = A.match(/\d+/), y = B.match(/\d+/);
  if (!x || !y || x[0] !== y[0]) return false;
  const w = new Set(B.split(/[^a-zα-ω]+/).filter(t => t.length > 3)); return A.split(/[^a-zα-ω]+/).some(t => t.length > 3 && w.has(t));
}

export async function merge() {
  const osm = await read('osm.json'), ov = await read('overture.json');
  if (!osm && !ov) return;
  const out = [], grid = new Map(), phones = new Map(), approx = new Set(), K = 1 / 300; // κελιά ~300 μ.
  const key = (lat, lng) => Math.floor(lat / K) + ':' + Math.floor(lng / K);
  const near = it => { const a = Math.floor(it[0] / K), b = Math.floor(it[1] / K); const r = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const x of grid.get((a + i) + ':' + (b + j)) || []) r.push(x); return r; };
  const put = it => { const k = key(it[0], it[1]); (grid.get(k) || grid.set(k, []).get(k)).push(it); };
  const add = it => { out.push(it); put(it); const d = digits(it[5]); if (d && !phones.has(d)) phones.set(d, it); };
  const same = (o, it) => { const d = m(o, it);
    return d < 35 || (d < 150 && sameName(o[2], it[2])) || (d < 300 && sameAddr(o[3], it[3])) || (d < 100 && (noName(o[2]) || noName(it[2])) && !(digits(o[5]) && digits(it[5]))); };
  // το ήδη γραμμένο κρατάει τα δικά του στοιχεία και παίρνει από το διπλό μόνο ό,τι του λείπει
  const fill = (o, it) => {
    if (noName(o[2]) && !noName(it[2])) o[2] = it[2];
    for (const i of [3, 4, 6]) if (!o[i] && it[i]) o[i] = it[i];
    if (!digits(o[5]) && digits(it[5])) { o[5] = it[5]; if (!phones.has(digits(it[5]))) phones.set(digits(it[5]), o); }
    if (approx.has(o) && m(o, it) < 25000) { const g = grid.get(key(o[0], o[1])); g.splice(g.indexOf(o), 1); o[0] = it[0]; o[1] = it[1]; approx.delete(o); put(o); }
  };
  let dup = 0, not = 0;
  const roster = await read('roster.json') || {}, geo = { ...(await read('geo.json')), ...(await read('geo-gr.json')) };
  for (const [id, o] of Object.entries(roster)) {
    if (o.lat == null || o.lng == null) continue;
    const it = [o.lat, o.lng, o.n, o.a.replace(/,\s*[^,]*$/, (t) => (o.ar && t.includes(o.ar) ? '' : t)), o.ar || '', (o.ph || '').replace(/\D/g, ''), ''];
    const twin = phones.get(digits(it[5]));
    if (twin && sameAddr(twin[3], it[3])) { fill(twin, it); dup++; continue; } // το vrisko έχει μερικά δύο φορές
    add(it); if (geo[id]?.[2]) approx.add(it);
  }
  const rAdd = out.length;
  for (const src of [osm, ov]) for (const it of src?.items || []) {
    if (!isPharmacy(it)) { not++; continue; }
    const o = phones.get(digits(it[5])) || near(it).filter(o => same(o, it)).sort((a, b) => m(a, it) - m(b, it))[0];
    if (o) { fill(o, it); dup++; } else add([...it]);
  }
  out.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const src = ['OpenStreetMap', ov ? 'Overture Maps' : '', rAdd ? 'Φαρμακευτικοί Σύλλογοι' : ''].filter(Boolean).join(' + ');
  const prev = await read('all.json');
  const unchanged = prev && prev.source === src && JSON.stringify(prev.items) === JSON.stringify(out);
  if (!unchanged) await writeFile(new URL('all.json', D), JSON.stringify({ updated: new Date().toISOString(), source: src, items: out }) + '\n');
  console.log(`Σύνολο: ${out.length} φαρμακεία (OSM ${osm?.items?.length || 0}, Overture ${ov?.items?.length || 0}, από εφημερίες ${rAdd}, διπλά ${dup}, δεν είναι φαρμακεία ${not})${unchanged ? ' — καμία αλλαγή' : ''}.`);
}

if (import.meta.url === `file://${process.argv[1]}`) await merge();
