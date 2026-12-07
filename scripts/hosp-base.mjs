// Φτιάχνει το data/hospitals-base.json: τα νοσοκομεία όλων των νομών (στιγμιότυπο από το xo.gr) με το καθημερινό τους πρόγραμμα.
// Έξω από Αθήνα, Θεσσαλονίκη, Πάτρα, Ηράκλειο, Λάρισα, Ιωάννινα και Αργολίδα (που αλλάζουν κάθε μέρα και τα παίρνουμε από το vrisko),
// κάθε νοσοκομείο εφημερεύει κάθε μέρα για τις κλινικές του.
//   node scripts/hosp-base.mjs <φάκελος με nomos-*.html>
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { parseXo, NOMOS } from './hospitals.mjs';
import { tidyKit } from './names.mjs';
const dir = process.argv[2];
const SKIP = new Set(['attikis', 'thessalonikis', 'argolidas']);
const BIG = { achaias: 'πατρα', irakleiou: 'ηρακλειο', larisas: 'λαρισα', ioanninon: 'ιωαννινα' }; // η πόλη αυτή είναι στο vrisko
const strip = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const t = await tidyKit();
const out = [];
for (const f of readdirSync(dir).filter((f) => f.endsWith('.html')).sort()) {
  const n = f.replace('.html', '');
  if (SKIP.has(n)) continue;
  const city = 'nomos-' + n;
  for (const h of parseXo(readFileSync(dir + '/' + f, 'utf8'), city)) {
    if (BIG[n] && (strip(h.town).startsWith(BIG[n]) || strip(h.name).includes(BIG[n].slice(0, 4)))) continue;
    if (BIG[n]) h.city = { achaias: 'patra', irakleiou: 'hrakleio', larisas: 'larisa', ioanninon: 'iwannina' }[n];
    const pattern = h.slots.map((s) => ({ from: s.from.slice(11), to: s.to.slice(11), next: s.to.slice(0, 10) > s.from.slice(0, 10) ? 1 : 0, clinics: s.clinics }));
    out.push({ name: t.name(h.name), address: t.street(h.address), town: h.town, city: h.city, phone: h.phone, lat: h.lat, lng: h.lng, pattern });
  }
}
// Με το χέρι: νοσοκομεία που δεν ήταν στη λίστα του xo.gr (θέσεις/τηλέφωνα από OpenStreetMap)
const D = [{ from: '08:00', to: '08:00', next: 1, clinics: ['Γενική εφημερία'] }];
const E = [{ from: '00:00', to: '00:00', next: 1, clinics: ['Επείγοντα (24ωρο)'] }];
const PART = 'Επείγοντα όλο το 24ωρο. Οι κλινικές εφημερεύουν μόνο κάποιες μέρες: πάρε τηλέφωνο πριν πας.';
out.push(
  { name: 'Γενικό Νοσοκομείο Χίου «Σκυλίτσειο»', address: 'Έλενας Βενιζέλου 2', town: 'Χίος', city: 'nomos-chiou', phone: '2271350100', lat: 38.38406, lng: 26.13766, pattern: D },
  { name: 'Γενικό Νοσοκομείο Αιγίου', address: 'Άνω Βουλωμένο', town: 'Αίγιο', city: 'patra', phone: '2691022222', lat: 38.24205, lng: 22.07282, pattern: D },
  { name: 'Γενικό Νοσοκομείο - Κέντρο Υγείας Ιεράπετρας', address: 'Καλημεράκη 6', town: 'Ιεράπετρα', city: 'nomos-lasithiou', phone: '2842340222', lat: 35.01332, lng: 25.742, pattern: E, note: PART },
  { name: 'Γενικό Νοσοκομείο - Κέντρο Υγείας Σητείας', address: 'Φαιστού', town: 'Σητεία', city: 'nomos-lasithiou', phone: '2843340100', lat: 35.20445, lng: 26.0962, pattern: E, note: PART },
  { name: 'ΤΕΠ - Κέντρο Υγείας Ηγουμενίτσας', address: 'Πλατεία Τιτάνης', town: 'Ηγουμενίτσα', city: 'nomos-thesprotias', phone: '', lat: 39.51227, lng: 20.25879, pattern: E, note: 'Τμήμα Επειγόντων όλο το 24ωρο (του Νοσοκομείου Φιλιατών). Για νοσηλεία μεταφέρεσαι στο νοσοκομείο.' },
);
writeFileSync(new URL('../data/hospitals-base.json', import.meta.url), JSON.stringify({ note: 'Στιγμιότυπο από xo.gr (Χρυσός Οδηγός). Νοσοκομεία που εφημερεύουν καθημερινά.', made: new Date().toISOString().slice(0, 10), hospitals: out }) + '\n');
console.log(out.length, 'νοσοκομεία σε', new Set(out.map((h) => h.city)).size, 'νομούς');
for (const h of out.filter((h) => /Τηλεφ|Ραντ|\d/.test(h.name + h.town) || h.city.length < 12)) console.log(h.city.padEnd(22), h.town.padEnd(16), h.name, '|', h.pattern.map((p) => p.from + '-' + p.to).join(' '));
