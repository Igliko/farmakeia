// Ελαφρύ αρχείο για την αρχική σελίδα: data/lite.json
// Μόνο ό,τι χρειάζεται η αρχική (όνομα, διεύθυνση, τηλέφωνο, θέση, ώρες) για Πάτρα + υπόλοιπη Ελλάδα.
// Στο τέλος, ταχ. κώδικας (και 1 αν η θέση είναι «κατά προσέγγιση») όπου οι «Οδηγίες» πάνε με διεύθυνση: δες dest.mjs.
// Το γράφουν μόνα τους το update.mjs, το greece.mjs και το positions.mjs μετά από κάθε ενημέρωση.
import { readFile, writeFile } from 'node:fs/promises';
import { athensNow } from './net.mjs';
import { byText } from './dest.mjs';
const f = (p) => new URL('../data/' + p, import.meta.url);
const rj = async (p, d) => { try { return JSON.parse(await readFile(f(p), 'utf8')); } catch { return d; } };

export async function writeLite() {
  const pa = await rj('patra.json', { pharmacies: [] }), gr = await rj('greece.json', { pharmacies: [] });
  const seen = new Set(), p = [];
  // ώρες σε λεπτά από τα μεσάνυχτα της «base» μέρας (ώρα Ελλάδας): [από, έως, 1 = εφημερία / 0 = διευρυμένο]
  const all = [...(pa.pharmacies || []), ...(gr.pharmacies || [])];
  const base = all.flatMap((x) => (x.slots || []).map((s) => s.from.slice(0, 10))).sort()[0] || new Date().toISOString().slice(0, 10);
  const B = Date.parse(base + 'T00:00Z'), m = (t) => Math.round((Date.parse(t + 'Z') - B) / 60000);
  // μόνο ό,τι δεν έχει λήξει και ξεκινάει μέσα στις επόμενες 48 ώρες (η αρχική δείχνει «τώρα» και «σύντομα»)
  const now = athensNow(), lim = new Date(Date.parse(now + 'Z') + 48 * 3600e3).toISOString().slice(0, 16);
  const add = (x) => {
    if (seen.has(x.id) || x.lat == null) return; seen.add(x.id);
    x = { ...x, slots: (x.slots || []).filter((s) => s.to > now && s.from < lim) };
    if (!x.slots.length) return;
    p.push([x.name, [x.address, x.area].filter(Boolean).reduce((a, s) => (a.includes(s) ? a : a ? a + ', ' + s : s), ''), x.phone || '', +x.lat.toFixed(5), +x.lng.toFixed(5), (x.slots || []).map((s) => [m(s.from), m(s.to), s.type === 'duty' ? 1 : 0]), ...(byText({ r: 'patra', ...x }) ? [x.zip, ...(x.ap ? [1] : [])] : [])]);
  };
  all.forEach(add);
  const updated = [pa.updated, gr.updated].filter(Boolean).sort().at(-1) || '';
  await writeFile(f('lite.json'), JSON.stringify({ updated, base, p }) + '\n');
  return p.length;
}

if (import.meta.url === `file://${process.argv[1]}`) console.log('lite.json:', await writeLite(), 'φαρμακεία');
