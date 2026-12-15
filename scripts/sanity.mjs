// Έλεγχος θέσεων: ένα φαρμακείο δεν μπορεί να είναι 300 χλμ μακριά από την πόλη του.
// Η αναζήτηση διεύθυνσης μπερδεύει ίδια ονόματα: «Γράμμου 85, Ηράκλειο» (Κρήτης) έβγαινε στο Ηράκλειο Αττικής, και κάποιος στην Αθήνα
// έβλεπε «κοντά του» φαρμακείο της Κρήτης. Εδώ κοιτάμε κάθε φαρμακείο του προγράμματος (data/roster.json):
//  0) το OpenStreetMap έχει το ίδιο τηλέφωνο -> εκείνη η θέση (την έχει βάλει άνθρωπος: στις 35 από τις 36 διαφωνίες είχε δίκιο)
//  0β) ακριβώς το ίδιο σημείο με άλλο φαρμακείο: βρήκαμε μόνο τον δρόμο, όχι τον αριθμό («Εγνατίας 102» και «Εγνατίας 136» στο ίδιο σημείο)
//     -> η θέση του Overture με το ίδιο τηλέφωνο (σε σύγκριση με το OpenStreetMap ήταν πιο κοντά 13 φορές, η δική μας καμία), ή ίδια οδός και αριθμός κοντά
//  1) πολύ έξω από την περιοχή του, αλλά το ίδιο τηλέφωνο υπάρχει μέσα στην περιοχή (OpenStreetMap/Overture) -> παίρνει εκείνη τη θέση
//  2) πάνω από 25 χλμ μακριά και δεν ξέρουμε πού είναι -> κέντρο της περιοχής, «κατά προσέγγιση» (το positions.mjs ψάχνει μετά την ακριβή)
// Διορθώνει roster.json, geo-gr.json και greece.json. Τρέχει μέσα από το greece.mjs.
import { readFile, writeFile } from 'node:fs/promises';
import { sameAddr } from './merge.mjs';

const f = (p) => new URL('../data/' + p, import.meta.url);
const rj = async (p, d) => { try { return JSON.parse(await readFile(f(p), 'utf8')); } catch { return d; } };
const km = (a, b) => Math.hypot((a[0] - b[0]) * 111.32, (a[1] - b[1]) * 111.32 * Math.cos(a[0] * Math.PI / 180));
const mid = (v) => { const s = [...v].sort((x, y) => x - y); return s[Math.floor((s.length - 1) / 2)]; };
const median = (v) => [mid(v.map((x) => x[0])), mid(v.map((x) => x[1]))];
const q75 = (c, v) => { const d = v.map((x) => km(c, x)).sort((a, b) => a - b); return d[Math.floor((d.length - 1) * 0.75)]; };
const digits = (s) => (s || '').replace(/\D/g, '').slice(-10);
const FAR = 25; // χλμ: τόσο μακριά από το κέντρο της περιοχής του δεν είναι κανένα

// Κέντρο κάθε περιοχής (διάμεσος των φαρμακείων της, αντέχει λίγα λάθη) και ως πού απλώνεται συνήθως
export function areaCenters(list) {
  const by = {};
  for (const p of list) if (p.lat != null) (by[p.r] ||= []).push([p.lat, p.lng]);
  return Object.fromEntries(Object.entries(by).map(([r, v]) => { const c = median(v); return [r, { c, n: v.length, max: Math.max(4, 3 * q75(c, v)) }]; }));
}

export async function fixFar() {
  const roster = await rj('roster.json', {}), geo = await rj('geo-gr.json', {}), g = await rj('greece.json', { pharmacies: [] });
  const pref = Object.fromEntries((await rj('areas.json', { items: [] })).items.map((a) => [a.slug, a.pref]));
  const byPhone = new Map(), osm = new Map(), items = [];
  for (const src of ['osm.json', 'overture.json']) for (const it of (await rj(src, { items: [] })).items) { const d = digits(it[5]); if (/\d/.test(it[3] || '')) items.push(it); if (d.length === 10) { (byPhone.get(d) || byPhone.set(d, []).get(d)).push([it[0], it[1]]); if (src === 'osm.json') osm.set(d, [it[0], it[1]]); } }
  const ps = Object.entries(roster).map(([id, o]) => ({ id, ...o })).filter((p) => p.lat != null);
  const P = {}; for (const p of ps) (P[pref[p.r]] ||= []).push([p.lat, p.lng]);
  const PM = Object.fromEntries(Object.entries(P).map(([k, v]) => { const c = median(v); return [k, { c, max: Math.max(60, 4 * q75(c, v)) }]; }));
  const moved = new Map(), sure = {};
  const at = new Map(), spot = (p) => p.lat + ',' + p.lng; for (const p of ps) at.set(spot(p), (at.get(spot(p)) || new Set()).add(p.a)); // σημείο -> διευθύνσεις
  const start = new Map(ps.map((p) => [p.id, at.get(spot(p)).size > 1]));
  let C = areaCenters(ps);
  for (const p of ps) {
    if (p.r === 'patra') continue; // η Πάτρα έχει ακριβείς θέσεις (update.mjs)
    const here = [p.lat, p.lng], cand = byPhone.get(digits(p.ph)) || [], o = osm.get(digits(p.ph));
    if (o && km(o, here) > 0.12 && C[p.r].n >= 3 && km(C[p.r].c, o) <= C[p.r].max) { moved.set(p.id, o); [p.lat, p.lng] = o; (sure[p.r] ||= []).push(o); continue; }
    if (start.get(p.id)) {
      const x = cand.filter((x) => km(x, here) < 3).sort((x, y) => km(x, here) - km(y, here))[0]
        || items.filter((it) => Math.abs(it[0] - here[0]) < 0.015 && km(it, here) < 1.5 && sameAddr(it[3], p.a)).sort((x, y) => km(x, here) - km(y, here))[0];
      if (x) { if (km(x, here) > 0.03) { moved.set(p.id, [x[0], x[1]]); [p.lat, p.lng] = x; } (sure[p.r] ||= []).push([p.lat, p.lng]); continue; }
    }
    if (cand.some((x) => km(x, here) < 3)) { (sure[p.r] ||= []).push(here); continue; } // επιβεβαιωμένη
    const a = C[p.r].n >= 3 ? C[p.r] : PM[pref[p.r]]; // με 1-2 φαρμακεία κρίνουμε από όλο τον νομό
    let hit = km(a.c, here) > a.max && cand.filter((x) => km(a.c, x) <= a.max).sort((x, y) => km(a.c, x) - km(a.c, y))[0];
    if (!hit && C[p.r].n < 3) hit = cand.find((x) => km(x, here) > FAR && km(a.c, x) < km(a.c, here)); // «Συκιά» Χαλκιδικής που βγήκε σε άλλη Συκιά
    if (hit) { moved.set(p.id, hit); p.lat = hit[0]; p.lng = hit[1]; (sure[p.r] ||= []).push(hit); }
  }
  C = areaCenters(ps);
  for (const p of ps) {
    const c = C[p.r].n >= 3 ? C[p.r].c : sure[p.r] ? median(sure[p.r]) : null;
    if (c && !moved.has(p.id) && km(c, [p.lat, p.lng]) > FAR && !(byPhone.get(digits(p.ph)) || []).some((x) => km(x, [p.lat, p.lng]) < 3)) moved.set(p.id, [+c[0].toFixed(6), +c[1].toFixed(6), 1]);
  }
  for (const [id, c] of moved) {
    geo[id] = c; roster[id].lat = c[0]; roster[id].lng = c[1];
    for (const p of g.pharmacies) if (p.id === id) { p.lat = c[0]; p.lng = c[1]; if (c[2]) p.ap = 1; else delete p.ap; }
  }
  // Η λίστα πόλεων (αναζήτηση) παίρνει τα κέντρα από τα ίδια φαρμακεία: διορθώνουμε κι εκεί όποιο έπεσε αλλού
  if (moved.size) {
    const towns = await rj('towns.json', []), C2 = areaCenters(Object.values(roster)); let t2 = 0;
    for (const a of (await rj('areas.json', { items: [] })).items) { const t = C2[a.slug] && towns.find((x) => x.n === a.name && x.p === a.pref); if (t && km(t.c, C2[a.slug].c) > 15) { t.c = C2[a.slug].c.map((x) => +x.toFixed(4)); t2++; } }
    if (t2) await writeFile(f('towns.json'), JSON.stringify(towns) + '\n');
  }
  if (moved.size) { await writeFile(f('roster.json'), JSON.stringify(roster) + '\n'); await writeFile(f('geo-gr.json'), JSON.stringify(geo) + '\n'); await writeFile(f('greece.json'), JSON.stringify(g) + '\n'); }
  return [...moved].map(([id, c]) => ({ id, n: roster[id].n, a: roster[id].a, r: roster[id].r, c }));
}

// Αμφίβολη θέση: η διεύθυνση λέει δρόμο και αριθμό μέσα στην πόλη, αλλά το σημείο είναι αρκετά έξω από αυτήν. Το positions.mjs την ξαναψάχνει.
export const odd = (p, C) => p.lat != null && !p.ap && C[p.r]?.n >= 3 && km(C[p.r].c, [p.lat, p.lng]) > C[p.r].max && /\d/.test((p.address ?? p.a ?? '').split(/[,&]/)[0]) && !/χλμ|Εθνική|Επαρχιακή/.test(p.address ?? p.a ?? '');

if (import.meta.url === `file://${process.argv[1]}`) { const m = await fixFar(); for (const x of m) console.log(x.r, '|', x.n, '|', x.a, '|', x.c.join(',')); console.log('Διορθώθηκαν θέσεις:', m.length); }
