// Έλεγχος θέσεων των φαρμακείων του προγράμματος (data/roster.json): ποιες είναι λάθος ή αβέβαιες, και διόρθωση όπου γίνεται.
// Μια λάθος θέση στέλνει κάποιον σε άλλο φαρμακείο τη νύχτα. Τι είχαμε βρει:
//  · ίδια ονόματα τόπων: «Γράμμου 85, Ηράκλειο» (Κρήτης) έβγαινε στο Ηράκλειο Αττικής
//  · δανεική θέση: το φαρμακείο στη «Λεωφόρο Σπάτων 56» (Γέρακας) είχε τη θέση ενός άλλου στη «Λεωφόρο Κηφισίας 56»
//  · μόνο ο δρόμος, όχι ο αριθμός: «Βραυρώνος 74» και «Βραυρώνος 350» στο ίδιο σημείο
// Κανόνες, με τη σειρά:
//  1) ίδιο τηλέφωνο στο OpenStreetMap -> εκείνη η θέση (την έχει βάλει άνθρωπος: στις 35 από τις 36 διαφωνίες είχε δίκιο)
//  2) ίδιο τηλέφωνο στο Overture, αλλά πάνω από 500 μ. μακριά -> κερδίζει όποια θέση είναι πιο μέσα στην πόλη (σε 23 διαφωνίες όπου το OpenStreetMap
//     ήξερε την αλήθεια, αυτό έπεφτε μέσα στις 19)· αν είναι η δική μας και απέχουν πάνω από 1,5 χλμ., τη λέμε «κατά προσέγγιση».
//     Χωρίς αριθμό στη διεύθυνση (χωριά) κερδίζει το Overture.
//  3) αβέβαιη θέση (δανεική, κοινή με άλλη διεύθυνση, έξω από την πόλη) -> ψάχνουμε ίδιο τηλέφωνο, ίδια οδό και αριθμό ή ίδιο επώνυμο·
//     αν δεν βρεθεί, μένει «κατά προσέγγιση» και το positions.mjs ψάχνει μετά την ακριβή
// Στο geo-gr.json: [lat, lng] ακριβής · [lat, lng, 1] κατά προσέγγιση · [lat, lng, 2] το Overture τη λέει αλλού · [lat, lng, 0] την έδωσε το positions.mjs, δεν την ξανακρίνουμε
// Διορθώνει roster.json, geo-gr.json, greece.json και towns.json. Τρέχει μέσα από το greece.mjs.
import { readFile, writeFile } from 'node:fs/promises';
import { digits, km, plain, sameAddr, sameOwner, inName, roadGap, hasNumber } from './match.mjs';
import { loadAll, phoneIndex, exactPos } from './fixpos.mjs';

const f = (p) => new URL('../data/' + p, import.meta.url);
const rj = async (p, d) => { try { return JSON.parse(await readFile(f(p), 'utf8')); } catch { return d; } };
const mid = (v) => { const s = [...v].sort((x, y) => x - y); return s[Math.floor((s.length - 1) / 2)]; };
const median = (v) => [mid(v.map((x) => x[0])), mid(v.map((x) => x[1]))];
const q75 = (c, v) => { const d = v.map((x) => km(c, x)).sort((a, b) => a - b); return d[Math.floor((d.length - 1) * 0.75)]; };
const FAR = 25; // χλμ: τόσο μακριά από το κέντρο της περιοχής του δεν είναι κανένα
const CELL = 0.0002, cell = (lat, lng) => Math.round(lat / CELL) + ':' + Math.round(lng / CELL); // ~20 μ.

// Κέντρο κάθε περιοχής (διάμεσος των φαρμακείων της, αντέχει λίγα λάθη) και ως πού απλώνεται συνήθως
export function areaCenters(list) {
  const by = {};
  for (const p of list) if (p.lat != null) (by[p.r] ||= []).push([p.lat, p.lng]);
  return Object.fromEntries(Object.entries(by).map(([r, v]) => { const c = median(v); const q = q75(c, v); return [r, { c, n: v.length, q: Math.max(0.4, q), max: Math.max(4, 3 * q) }]; }));
}

// Κριτής: list = φαρμακεία του προγράμματος { id, n, a, ph, r, lat, lng }, items = OpenStreetMap + Overture
export function judge(list, items, pref = {}) {
  const C = areaCenters(list), byPhone = phoneIndex(items), spot = (c) => c[0] + ',' + c[1];
  const P = {}; for (const p of list) if (p.lat != null) (P[pref[p.r]] ||= []).push([p.lat, p.lng]);
  const PM = Object.fromEntries(Object.entries(P).map(([k, v]) => { const c = median(v); return [k, { c, max: Math.max(60, 4 * q75(c, v)) }]; }));
  const at = new Map(), grid = new Map();
  for (const p of list) if (p.lat != null) (at.get(spot([p.lat, p.lng])) || at.set(spot([p.lat, p.lng]), []).get(spot([p.lat, p.lng]))).push(p);
  for (const it of items) { const k = cell(it[0], it[1]); (grid.get(k) || grid.set(k, []).get(k)).push(it); }
  const J = { C, byPhone, area: (r) => (C[r]?.n >= 3 ? C[r] : PM[pref[r]] || C[r]) }; // με 1-2 φαρμακεία κρίνουμε από όλο τον νομό
  // Μέσα στην περιοχή; Χωρίς αριθμό στη διεύθυνση είναι συχνά χωριό («Νέο Σούλι, Σέρρες»), άρα και πιο μακριά
  J.inside = (p, c) => { const a = J.area(p.r); return !a || km(a.c, c) <= (hasNumber(p.a) ? a.max : Math.max(a.max, FAR)); };
  // Μακριά από τα άλλα φαρμακεία με τον ίδιο ταχ. κώδικα ή την ίδια γειτονιά («…, Αθήνα - Κυψέλη»); Στην Αττική ο ίδιος δρόμος υπάρχει σε πολλούς δήμους:
  // «Βενιζέλου 42, Περιστέρι» και «Βενιζέλου 42, Αιγάλεω» απέχουν 3 χλμ.
  const G = new Map(), tail = (p) => plain((p.a || '').split(',').at(-1));
  for (const p of list) if (p.lat != null && !p.weak) for (const k of [p.z && 'z' + p.z, tail(p).includes(' - ') && p.r + tail(p)]) if (k) (G.get(k) || G.set(k, []).get(k)).push([p.lat, p.lng]);
  for (const [k, v] of G) { const c = median(v), d = v.map((x) => km(c, x)).sort((a, b) => a - b); G.set(k, { c, n: v.length, max: Math.max(2, 4 * d[d.length >> 1]) }); }
  J.group = (p) => [G.get('z' + p.z), G.get(p.r + tail(p))].find((g) => g?.n >= 4);
  J.away = (p, c) => { const g = J.group(p); return !!g && km(g.c, c) > g.max; };
  // Η θέση είναι ακριβώς το σημείο ενός άλλου φαρμακείου; 'road' = άλλου, αλλά στην ίδια οδό
  J.borrowed = (p, c) => {
    const x = Math.round(c[0] / CELL), y = Math.round(c[1] / CELL), its = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const it of grid.get((x + i) + ':' + (y + j)) || []) if (km(it, c) < 0.012) its.push(it);
    const d = digits(p.ph), other = its.filter((it) => plain(it[3]) || inName(it[2], it[2])); // όσα έχουν όνομα ή διεύθυνση για να συγκρίνουμε
    if (!other.length || its.some((it) => (d && digits(it[5]) === d) || sameAddr(p.a, it[3]) || sameOwner(p.n, it[2], items.common) || (inName(p.n, it[2]) && !(d && digits(it[5]))))) return false;
    return other.some((it) => roadGap(p.a, it[3]) !== null) ? 'road' : true;
  };
  // Ίδιο σημείο με φαρμακείο σε άλλη διεύθυνση: βρέθηκε μόνο ο δρόμος (ή το κέντρο), όχι ο αριθμός
  J.shared = (p, c) => (at.get(spot(c)) || []).some((q) => q.id !== p.id && plain((q.a || '').split(',')[0]) !== plain((p.a || '').split(',')[0]) && !sameAddr(q.a, p.a));
  // Η διεύθυνση λέει οδό και αριθμό μέσα στην πόλη, αλλά το σημείο είναι αρκετά έξω από αυτήν
  J.out = (p, c) => C[p.r]?.n >= 3 && km(C[p.r].c, c) > C[p.r].max && hasNumber(p.a) && !/χλμ|Εθνική|Επαρχιακή/.test(p.a || '');
  J.tel = (p, c, r) => (byPhone.get(digits(p.ph)) || []).some((x) => km(x, c) < r);
  // Κέντρο του ταχ. κώδικα, της γειτονιάς ή της περιοχής, ή το πιο κοντινό νούμερο στην ίδια οδό
  J.guess = (p) => {
    const g = J.group(p), c = g?.c || J.area(p.r)?.c; if (!c) return null;
    const R = g ? Math.min(g.max, 2) : Math.min(C[p.r]?.n >= 3 ? C[p.r].max : 4, 4);
    const best = items.filter((it) => Math.abs(it[0] - c[0]) < 0.05 && km(it, c) < R).map((it) => [roadGap(p.a, it[3]), it]).filter((x) => x[0] !== null && x[0] < 60).sort((x, y) => x[0] - y[0])[0];
    return best ? [best[1][0], best[1][1]] : c;
  };
  return J;
}

export async function fixFar() {
  const roster = await rj('roster.json', {}), geo = await rj('geo-gr.json', {}), g = await rj('greece.json', { pharmacies: [] }), items = await loadAll();
  const pref = Object.fromEntries((await rj('areas.json', { items: [] })).items.map((a) => [a.slug, a.pref]));
  const zip = Object.fromEntries(g.pharmacies.map((p) => [p.id, p.zip]));
  const ps = Object.entries(roster).map(([id, o]) => ({ id, ...o, z: o.z || zip[id] })).filter((p) => p.lat != null);
  // Το geo-gr.json είναι η πηγή για τις θέσεις (το γράφει και το positions.mjs)
  let synced = 0; for (const p of ps) { const c = geo[p.id]; if (c && p.r !== 'patra' && (c[0] !== p.lat || c[1] !== p.lng)) { [p.lat, p.lng] = c; roster[p.id].lat = c[0]; roster[p.id].lng = c[1]; synced++; } }
  const moved = new Map(), why = {}, r6 = (c) => [+c[0].toFixed(6), +c[1].toFixed(6)];
  const set = (p, c, ap, w) => { if (km(c, [p.lat, p.lng]) < 0.005 && !!ap === !!geo[p.id]?.[2]) return; geo[p.id] = ap ? [...r6(c), ap] : r6(c); moved.set(p.id, geo[p.id]); [p.lat, p.lng] = r6(c); why[p.id] = w; };
  const mine = ps.filter((p) => p.r !== 'patra'); // η Πάτρα έχει ακριβείς θέσεις (update.mjs)
  // Πρώτα όσα ξέρουμε σίγουρα από το τηλέφωνο
  let J = judge(ps, items, pref);
  const osm = new Map(); for (const it of (await rj('osm.json', { items: [] })).items) { const d = digits(it[5]); if (d) osm.set(d, it); }
  for (const p of mine) {
    const here = [p.lat, p.lng], o = osm.get(digits(p.ph)), a = J.area(p.r), small = !(J.C[p.r]?.n >= 3);
    if (o && J.inside(p, o) && (!small || km(a.c, o) <= km(a.c, here) || km(o, here) < FAR)) { p.ok = 1; if (km(o, here) > 0.12 || geo[p.id]?.[2]) set(p, o, 0, 'τηλέφωνο OpenStreetMap'); continue; }
    const ap = geo[p.id]?.[2]; if (ap === 0 && !J.away(p, here)) { p.ok = 1; continue; }
    const x = (J.byPhone.get(digits(p.ph)) || []).filter((x) => J.inside(p, x)).sort((x, y) => km(x, here) - km(y, here))[0]; if (!x) continue;
    const d = km(x, here), bad = J.shared(p, here) || J.borrowed(p, here) || J.out(p, here); p.ok = 1;
    if (!bad && !ap && d <= 0.5) continue;
    if (bad || ap === 1 || d > FAR || (!small && (!hasNumber(p.a) || km(a.c, x) <= km(a.c, here) * 1.1))) set(p, x, 0, 'τηλέφωνο Overture');
    else if (d > 1.5) set(p, here, 2, 'κατά προσέγγιση: το Overture διαφωνεί');
  }
  // Μετά οι αβέβαιες
  J = judge(ps, items, pref);
  const tried = await rj('geo-tried.json', {}), seen = (id) => tried['v' + id] && !tried['o' + id]; // ακριβής θέση από τη σελίδα του vrisko
  for (const p of mine) if (!p.ok) {
    const c = [p.lat, p.lng], b = J.borrowed(p, c);
    p.weak = geo[p.id]?.[2] ? 'ap' : J.out(p, c) ? 'έξω από την πόλη' : b === true ? 'δανεική' : geo[p.id]?.[2] === 0 && J.away(p, c) ? 'άλλος δήμος' : b || J.shared(p, c) ? 'μόνο η οδός' : !hasNumber(p.a) && !seen(p.id) ? 'χωρίς αριθμό' : hasNumber(p.a) && J.away(p, c) ? 'μακριά από τον ταχ. κώδικα' : '';
  }
  J = judge(ps, items, pref);
  for (const p of mine) if (p.weak) {
    const here = [p.lat, p.lng], road = /^(μόνο|χωρίς)/.test(p.weak) || (/^μακριά/.test(p.weak) && km(J.group(p)?.c || here, here) < 8) || (p.weak === 'ap' && J.inside(p, here) && !J.out(p, here) && !(J.away(p, here) && km(J.group(p).c, here) > 8)), from = road ? here : J.guess(p) || here;
    const e = exactPos({ name: p.n, address: p.a, phone: p.ph, lat: from[0], lng: from[1] }, items, J.byPhone, hasNumber(p.a) ? (road ? 2 : 4) : 7, (c) => J.inside(p, c) && !J.away(p, c));
    if (e) set(p, e, 0, 'διεύθυνση ή επώνυμο');
    else set(p, from, 1, 'κατά προσέγγιση: ' + p.weak);
  }
  // Όχι ύποπτες, αλλά ανεπιβεβαίωτες: αν το ίδιο φαρμακείο (οδός και αριθμός, ή επώνυμο και μικρό όνομα) υπάρχει στο OpenStreetMap/Overture ως 2 χλμ. πιο πέρα, εκεί είναι
  for (const p of mine) if (!p.ok && !p.weak && !geo[p.id]?.[2]) {
    const here = [p.lat, p.lng], e = exactPos({ name: p.n, address: p.a, phone: p.ph, lat: here[0], lng: here[1] }, items, J.byPhone, 2, (c) => J.inside(p, c) && !J.away(p, c), true);
    if (e && km(e, here) > 0.05) set(p, e, 0, 'ίδιο φαρμακείο λίγο πιο πέρα');
  }
  // Χωρίς αριθμό στη διεύθυνση (χωριά) και πολύ μακριά
  J = judge(ps, items, pref);
  for (const p of mine) if (!p.ok && !moved.has(p.id) && J.C[p.r].n >= 3 && km(J.C[p.r].c, [p.lat, p.lng]) > FAR && !J.tel(p, [p.lat, p.lng], 3)) set(p, J.C[p.r].c, 1, 'πολύ μακριά');
  for (const [id, c] of moved) {
    roster[id].lat = c[0]; roster[id].lng = c[1];
    for (const p of g.pharmacies) if (p.id === id) { p.lat = c[0]; p.lng = c[1]; if (c[2]) p.ap = 1; else delete p.ap; }
  }
  if (moved.size) {
    // Η λίστα πόλεων (αναζήτηση) παίρνει τα κέντρα από τα ίδια φαρμακεία: διορθώνουμε κι εκεί όποιο έπεσε αλλού
    const towns = await rj('towns.json', []), C2 = areaCenters(Object.values(roster)); let t2 = 0;
    for (const a of (await rj('areas.json', { items: [] })).items) { const t = C2[a.slug] && towns.find((x) => x.n === a.name && x.p === a.pref); if (t && km(t.c, C2[a.slug].c) > 15) { t.c = C2[a.slug].c.map((x) => +x.toFixed(4)); t2++; } }
    if (t2) await writeFile(f('towns.json'), JSON.stringify(towns) + '\n');
    await writeFile(f('geo-gr.json'), JSON.stringify(geo) + '\n'); await writeFile(f('greece.json'), JSON.stringify(g) + '\n');
  }
  if (moved.size || synced) await writeFile(f('roster.json'), JSON.stringify(roster) + '\n');
  const res = [...moved].map(([id, c]) => ({ id, n: roster[id].n, a: roster[id].a, r: roster[id].r, c, why: why[id] })); return res;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const m = await fixFar(), n = {}; for (const x of m) n[x.why] = (n[x.why] || 0) + 1;
  if (process.env.SHOW) for (const x of m) console.log([x.id, x.why, x.r, x.n, x.a, x.c.join(',')].join(' | '));
  console.log('Διορθώθηκαν θέσεις:', m.length, JSON.stringify(n));
}
