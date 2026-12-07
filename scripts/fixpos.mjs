// Φαρμακεία με θέση «κατά προσέγγιση» (στο κέντρο της πόλης) ή χωρίς θέση:
// τα βρίσκουμε στη μεγάλη λίστα (OpenStreetMap + Overture, data/all.json) με το τηλέφωνο ή το επώνυμο,
// και παίρνουμε την ακριβή τους θέση. Έτσι δεν πέφτουν όλα μαζί σε μία κουκίδα στο κέντρο.
import { readFile } from 'node:fs/promises';

const km = (a, b) => Math.hypot((a[0] - b[0]) * 111.32, (a[1] - b[1]) * 111.32 * Math.cos(a[0] * Math.PI / 180));
const norm = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/ς/g, 'σ');
const STOP = new Set(['φαρμακεια', 'φαρμακειο', 'συστεγασμενα', 'σια', 'και', 'pharmacy', 'μονοπροσωπη']);

export async function loadAll() {
  try { return JSON.parse(await readFile(new URL('../data/all.json', import.meta.url), 'utf8')).items || []; } catch { return []; }
}

// p: { name, phone, lat, lng } (lat/lng = η προσεγγιστική θέση ή null) -> [lat, lng] ή null
export function exactPos(p, items, byPhone) {
  const near = (it, r) => p.lat == null || km([p.lat, p.lng], it) < r;
  const d = (p.phone || '').replace(/\D/g, '').slice(-10);
  if (d.length === 10) {
    const c = (byPhone.get(d) || []).filter((it) => near(it, 25));
    if (c.length) return [c[0][0], c[0][1]];
  }
  if (p.lat == null) return null;
  const dist = (it) => km([p.lat, p.lng], it);
  // 1) ίδια οδός και αριθμός (π.χ. «Δελφών 153»)
  const st = norm((p.address || '').split(',')[0]), num = (st.match(/\d+/) || [])[0];
  const sw = st.split(/[^a-zα-ω]+/).filter((w) => w.length > 3)[0];
  if (sw && num) {
    const c = items.filter((it) => near(it, 10) && norm(it[3]).includes(sw) && new RegExp('(^|\\D)' + num + '(\\D|$)').test(it[3] || ''));
    if (c.length) return [c[0][0], c[0][1]];
  }
  // 2) ίδιο επώνυμο κοντά: αν είναι ένα, αυτό· αν είναι πολλά, το πιο κοντινό ως 3 χλμ
  const words = norm(p.name).split(/[^a-zα-ω]+/).filter((w) => w.length > 3 && !STOP.has(w)).slice(0, 2);
  if (!words.length) return null;
  const c = items.filter((it) => near(it, 10) && words.some((w) => norm(it[2]).includes(w))).sort((a, b) => dist(a) - dist(b));
  if (c.length === 1 || (c.length > 1 && dist(c[0]) < 3)) return [c[0][0], c[0][1]];
  return null;
}

export function phoneIndex(items) {
  const m = new Map();
  for (const it of items) { const d = (it[5] || '').replace(/\D/g, '').slice(-10); if (d.length === 10) (m.get(d) || m.set(d, []).get(d)).push(it); }
  return m;
}
