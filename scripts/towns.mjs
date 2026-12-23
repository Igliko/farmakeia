// Λίστα πόλεων για την αναζήτηση (σάιτ + Telegram bot) -> data/towns.json
// 1) Οι περιοχές του vrisko που έχουν εφημερίες, με κέντρο τον μέσο όρο των φαρμακείων τους.
// 2) Ονόματα πόλεων/χωριών από όλα τα φαρμακεία (OpenStreetMap + Overture) που δεν υπάρχουν ήδη, π.χ. «Ρίο».
import { readFile, writeFile } from 'node:fs/promises';

const f = (p) => new URL('../data/' + p, import.meta.url);
const readJson = async (p, d) => { try { return JSON.parse(await readFile(f(p), 'utf8')); } catch { return d; } };
export const norm = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

// Νομοί με μία περιοχή: το vrisko δίνει μόνο το όνομα του νομού (π.χ. «Φθιωτιδας») -> το όνομα της πόλης
export const CITY = { lamia: 'Λαμία', komotini: 'Κομοτηνή', ksanthi: 'Ξάνθη', drama: 'Δράμα', grebena: 'Γρεβενά', zakynthos: 'Ζάκυνθος', leykada: 'Λευκάδα', florina: 'Φλώρινα' };

const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

export async function buildTowns(areas, pharmacies) {
  const towns = [], seen = new Set();
  const add = (t) => { const k = norm(t.n); if (!k || seen.has(k)) return; seen.add(k); towns.push(t); };

  // 1) περιοχές vrisko
  const sums = {};
  for (const p of pharmacies) if (p.lat) { const s = (sums[p.r] ||= [[], []]); s[0].push(p.lat); s[1].push(p.lng); }
  for (const a of areas) if (sums[a.slug]) add({ n: CITY[a.slug] || a.name, p: a.pref, c: [+median(sums[a.slug][0]).toFixed(4), +median(sums[a.slug][1]).toFixed(4)] });
  add({ n: 'Πάτρα', p: 'ΑΧΑΪΑΣ', c: [38.2466, 21.7346] });
  // Νησιά με το όνομα που ψάχνει ο κόσμος (η περιοχή του vrisko έχει το όνομα της πρωτεύουσας)
  const ISL = { thira: 'Σαντορίνη', ermoypoli: 'Σύρος', argostoli: 'Κεφαλονιά', 'bathy-samoy': 'Σάμος', myrina: 'Λήμνος', mytilini: 'Λέσβος' };
  for (const a of areas) if (ISL[a.slug] && sums[a.slug]) add({ n: ISL[a.slug], p: a.pref, c: [+median(sums[a.slug][0]).toFixed(4), +median(sums[a.slug][1]).toFixed(4)] });
  // Πόλεις από προηγούμενες φορές (π.χ. περιοχές χωρίς εφημερίες τώρα): μένουν, για να βρίσκονται στην αναζήτηση.
  // Πετάμε μόνο τα λάθος ονόματα νομών σε γενική (π.χ. «Φθιωτιδας», «Ρεθυμνου»).
  const isPrefName = (t) => t.p && norm(t.n) === norm(t.p) && /(ου|ων|ας|ης)$/.test(norm(t.n));
  for (const t of await readJson('towns.json', [])) if (t.p && !isPrefName(t)) add(t);

  // 2) πόλεις/χωριά από όλα τα φαρμακεία (μόνο ελληνικά ονόματα, με τουλάχιστον 2 φαρμακεία)
  const all = await readJson('all.json', { items: [] });
  const byTown = new Map();
  for (const [lat, lng, , , town] of all.items) {
    const n = (town || '').replace(/\s+/g, ' ').trim();
    if (!/[α-ωά-ώ]/.test(n) || n.length < 3 || n.length > 30 || /\d/.test(n)) continue;
    const k = norm(n); if (!byTown.has(k)) byTown.set(k, { names: new Map(), lat: [], lng: [] });
    const b = byTown.get(k); b.lat.push(lat); b.lng.push(lng); b.names.set(n, (b.names.get(n) || 0) + 1);
  }
  for (const b of byTown.values()) {
    if (b.lat.length < 2) continue;
    const n = [...b.names].sort((x, y) => y[1] - x[1])[0][0]; // η πιο συχνή γραφή
    add({ n, p: '', c: [+median(b.lat).toFixed(4), +median(b.lng).toFixed(4)] });
  }
  return towns.sort((a, b) => a.n.localeCompare(b.n, 'el'));
}

// Τρέξιμο μόνο του: node scripts/towns.mjs (ξαναφτιάχνει το towns.json από τα τωρινά δεδομένα)
if (import.meta.url === `file://${process.argv[1]}`) {
  const areas = (await readJson('areas.json', { items: [] })).items;
  const g = await readJson('greece.json', { pharmacies: [] });
  const towns = await buildTowns(areas, g.pharmacies);
  await writeFile(f('towns.json'), JSON.stringify(towns) + '\n');
  console.log('Πόλεις:', towns.length);
}
