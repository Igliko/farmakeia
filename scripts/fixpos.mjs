// Φαρμακεία με θέση «κατά προσέγγιση» (στο κέντρο της πόλης) ή χωρίς θέση:
// τα βρίσκουμε στο OpenStreetMap και στο Overture με το τηλέφωνο, τη διεύθυνση ή το επώνυμο, και παίρνουμε την ακριβή τους θέση.
// Έτσι δεν πέφτουν όλα μαζί σε μία κουκίδα στο κέντρο. Οι κανόνες για το «ίδιο φαρμακείο» είναι στο match.mjs.
import { readFile } from 'node:fs/promises';
import { digits, km, sameAddr, sameOwner, ownerScore, commonWords, hasNumber, otherRoad, roadGap } from './match.mjs';

const read = async (f) => { try { return JSON.parse(await readFile(new URL('../data/' + f, import.meta.url), 'utf8')); } catch { return null; } };

// Όχι το data/all.json: εκεί μέσα είναι και οι δικές μας θέσεις, και μια λάθος θέση θα επιβεβαίωνε τον εαυτό της
export async function loadAll() {
  const items = [...((await read('osm.json'))?.items || []), ...((await read('overture.json'))?.items || [])];
  items.official = Object.values((await read('roster.json')) || {});
  items.common = commonWords([...items.official.map((p) => p.n), ...items.map((x) => x[2])]);
  return items;
}

export function phoneIndex(items) {
  const m = new Map();
  for (const it of items) { const d = digits(it[5]); if (d) (m.get(d) || m.set(d, []).get(d)).push(it); }
  return m;
}

// strong: μόνο με ίδια οδό και αριθμό ή με δύο κοινά ονόματα (για θέσεις που δεν είναι ύποπτες, μόνο ανεπιβεβαίωτες)
// p: { name, address, phone, lat, lng } (lat/lng = η προσεγγιστική θέση ή null), ok(θέση) = είναι μέσα στην πόλη και στη γειτονιά του; -> [lat, lng] ή null
export function exactPos(p, items, byPhone, R = 4, ok = () => true, strong = false) {
  const at = p.lat == null ? null : [p.lat, p.lng], dist = (it) => (at ? km(at, it) : 0), near = (a, b) => dist(a) - dist(b);
  const d = digits(p.phone), tel = d && (byPhone.get(d) || []).filter((it) => dist(it) < (strong ? R : 25) && ok(it)).sort(near)[0];
  if (tel) return [tel[0], tel[1]];
  if (!at) return null;
  const c = items.filter((it) => Math.abs(it[0] - at[0]) < 0.07 && dist(it) < R && ok(it));
  // 1) ίδια οδός και αριθμός  2) ίδιο σπάνιο επώνυμο, αν υπάρχει σε ένα μόνο σημείο και δεν έχει άλλο τηλέφωνο ή άλλη οδό
  const a = c.filter((it) => sameAddr(p.address, it[3])).sort(near)[0];
  if (a) return [a[0], a[1]];
  // δύο φαρμακεία με το ίδιο σπάνιο επώνυμο στην ίδια πόλη (π.χ. συγγενείς): δεν ξέρουμε ποιο είναι
  if ((items.official || []).some((q) => q.lat != null && digits(q.ph) !== d && km(at, [q.lat, q.lng]) < 10 && sameOwner(p.name, q.n, items.common))) return null;
  const n = c.filter((it) => !(d && digits(it[5]) && digits(it[5]) !== d) && !(hasNumber(p.address) && otherRoad(p.address, it[3])) && (strong ? ownerScore(p.name, it[2], items.common) > 1 : sameOwner(p.name, it[2], items.common, roadGap(p.address, it[3]) === null))).sort(near);
  return n.length && n.every((x) => km(x, n[0]) < 0.15) ? [n[0][0], n[0][1]] : null;
}
