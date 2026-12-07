// Ονόματα φαρμακείων: «ΣΥΣΤΕΓΑΣΜΕΝΑ ΦΑΡΜΑΚΕΙΑ ΠΑΠΑΔΟΠΟΥΛΟΣ ΓΕΩΡΓΙΟΣ ΟΕ» -> «Συστεγασμένα φαρμακεία Παπαδόπουλος Γεώργιος ΟΕ»
// και διευθύνσεις με λατινικά («Korinthou 421») -> «Κορίνθου 421» όταν ξέρουμε τον δρόμο στα ελληνικά.
// Οι τόνοι μπαίνουν από ένα λεξικό λέξεων που υπάρχουν ήδη με πεζά και τόνους στα δεδομένα.
const strip = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/ς/g, 'σ');
const LEGAL = new Set(['οε', 'εε', 'ικε', 'επε', 'αε', 'μικε', 'ιυα']);
const SMALL = { και: 'και', σια: 'Σία', φαρμακεια: 'φαρμακεία', φαρμακειο: 'Φαρμακείο', συστεγασμενα: 'Συστεγασμένα', συστεγαζομενα: 'Συστεγαζόμενα', μονοπροσωπη: 'μονοπρόσωπη', του: 'του', της: 'της' };

const acc = (w) => (w.normalize('NFD') !== w ? 1 : 0); // με τόνο πρώτα
export function buildDict(...lists) {
  const cnt = new Map();
  for (const list of lists) for (const s of list) {
    if (!s || s === s.toUpperCase()) continue; // μόνο κείμενα με πεζά (έχουν σωστούς τόνους)
    for (const w of s.split(/[^\p{L}]+/u)) {
      if (w.length < 2 || !/[Ͱ-Ͽἀ-῿]/.test(w) || w[0] !== w[0].toUpperCase()) continue;
      const k = strip(w), m = cnt.get(k) || new Map();
      m.set(w, (m.get(w) || 0) + 1); cnt.set(k, m);
    }
  }
  const dict = new Map();
  for (const [k, m] of cnt) dict.set(k, [...m].sort((a, b) => acc(b[0]) - acc(a[0]) || b[1] - a[1])[0][0]);
  return dict;
}

const cap = (w) => w.charAt(0) + w.slice(1).toLowerCase().replace(/σ(?![\p{L}])/gu, 'ς');
function word(w, dict, first) {
  const k = strip(w);
  if (LEGAL.has(k)) return w.toUpperCase();
  if (SMALL[k]) return first ? SMALL[k].charAt(0).toUpperCase() + SMALL[k].slice(1) : SMALL[k];
  if (w.length === 1) return w; // αρχικό: «Α»
  if (!/[Α-Ω]/.test(w)) return w; // λατινικά (π.χ. PHARMACY4U.GR): όπως είναι
  return dict.get(k) || cap(w);
}

export function prettyName(name, dict) {
  if (!name) return name;
  // λατινικά γράμματα μέσα σε ελληνικές λέξεις («ΤΣAΛΤA» με λατινικό A) -> ελληνικά
  const LK = { A: 'Α', B: 'Β', E: 'Ε', H: 'Η', I: 'Ι', K: 'Κ', M: 'Μ', N: 'Ν', O: 'Ο', P: 'Ρ', T: 'Τ', X: 'Χ', Y: 'Υ', Z: 'Ζ' };
  let n = name.trim().replace(/\s+/g, ' ').replace(/[\p{L}]+/gu, (w) => (/[\u0370-\u03ff]/.test(w) && /[A-Z]/.test(w) && /^[A-ZΑ-Ω]+$/.test(w) ? w.replace(/[A-Z]/g, (c) => LK[c] || c) : w));
  // «GREEN PHARMACY LAB ΜΟΝΟΠΡΟΣΩΠΗ ΕΠΕ (Σύρος Γεώργιος )» -> «Σύρος Γεώργιος (GREEN PHARMACY LAB ΜΟΝΟΠΡΟΣΩΠΗ ΕΠΕ)»
  const m = n.match(/^(.*?)\s*\(([^()]+)\)\s*$/);
  if (m && m[2].trim() !== m[2].trim().toUpperCase() && m[1] === m[1].toUpperCase()) n = `${m[2].trim()} (${m[1].trim()})`;
  const [main, rest] = n.includes('(') ? [n.slice(0, n.indexOf('(')), n.slice(n.indexOf('('))] : [n, ''];
  const letters = main.replace(/[^\p{L}]/gu, '');
  if (!letters || letters !== letters.toUpperCase() || !/[Α-Ω]/.test(letters)) return n; // ήδη με πεζά
  let first = true;
  const out = main.replace(/[\p{L}]+/gu, (w) => { const r = word(w, dict, first); first = false; return r; });
  return (out.trim() + (rest ? ' ' + rest : '')).replace(/\s+/g, ' ');
}

// «Korinthou 421» -> «Κορίνθου 421» αν υπάρχει δρόμος με το ίδιο όνομα στα ελληνικά
const G2L = { α: 'a', β: 'v', γ: 'g', δ: 'd', ε: 'e', ζ: 'z', η: 'i', θ: 'th', ι: 'i', κ: 'k', λ: 'l', μ: 'm', ν: 'n', ξ: 'x', ο: 'o', π: 'p', ρ: 'r', σ: 's', τ: 't', υ: 'y', φ: 'f', χ: 'ch', ψ: 'ps', ω: 'o' };
const lat = (s) => strip(s).replace(/ου/g, 'ou').replace(/αι/g, 'ai').replace(/ει|οι/g, 'i').replace(/μπ/g, 'b').replace(/ντ/g, 'd').replace(/γκ/g, 'g').replace(/αυ/g, 'av').replace(/ευ/g, 'ev').split('').map((c) => G2L[c] ?? c).join('');
const key = (s) => s.toLowerCase().replace(/kh/g, 'ch').replace(/[^a-z]/g, '').replace(/(ai|e)/g, 'e').replace(/(oi|ei|i|y|h)/g, 'i').replace(/(ou|u)/g, 'u').replace(/o|w/g, 'o').replace(/(.)\1/g, '$1');
export function buildStreets(list) {
  const m = new Map();
  for (const s of list) {
    if (!s || !/[Ͱ-Ͽ]/.test(s)) continue;
    const name = s.replace(/\s*\d.*$/, '').trim();
    if (name.length < 4 || name === name.toUpperCase()) continue;
    const k = key(lat(name)); if (k.length >= 4 && !m.has(k)) m.set(k, name);
  }
  return m;
}
export function prettyStreet(s, streets) {
  if (!s || /[Ͱ-Ͽ]/.test(s) || !/[a-z]/i.test(s)) return s;
  const pre = s.match(/^(leof\.?|leoforos|plateia|pl\.)\s+/i);
  const body = pre ? s.slice(pre[0].length) : s;
  const mm = body.match(/^([A-Za-z .'-]+?)\s*(\d.*)?$/);
  if (!mm) return s;
  const g = streets.get(key(mm[1]));
  if (!g) return s;
  const gp = pre && !/^(λεωφ|πλατ)/i.test(g) ? (/^l/i.test(pre[1]) ? 'Λεωφ. ' : 'Πλ. ') : '';
  return gp + g + (mm[2] ? ' ' + mm[2] : '');
}

// Ένα βήμα για όλα: φτιάχνει λεξικό από τα δεδομένα και καθαρίζει ονόματα και διευθύνσεις
import { readFile } from 'node:fs/promises';
const rj = async (p, d) => { try { return JSON.parse(await readFile(new URL('../data/' + p, import.meta.url), 'utf8')); } catch { return d; } };
let cache = null;
export async function tidyKit() {
  if (cache) return cache;
  const all = (await rj('all.json', { items: [] })).items, g = (await rj('greece.json', { pharmacies: [] })).pharmacies, pt = (await rj('patra.json', { pharmacies: [] })).pharmacies;
  const HW = 'Γενικό Νοσοκομείο Ψυχιατρικό Πανεπιστημιακό Περιφερειακό Νομαρχιακό Κρατικό Ειδικό Αντικαρκινικό Ογκολογικό Παίδων Μαιευτήριο Κέντρο Υγείας Αποκατάστασης Ναυτικό Στρατιωτικό Αεροπορίας Θεραπευτήριο Ιατρείο Κλινική Ψυχικής Υγείας Παναρκαδικό Τρίπολης Σπάρτης Καλαμάτας Κορίνθου Ναυπλίου Πύργου Αμαλιάδας Μεσολογγίου Αγρινίου Λευκάδας Κέρκυρας Ζακύνθου Κεφαλληνίας Άρτας Πρέβεζας Ηγουμενίτσας Φιλιατών Βόλου Τρικάλων Καρδίτσας Λαμίας Άμφισσας Λιβαδειάς Θηβών Χαλκίδας Καρύστου Κύμης Κοζάνης Πτολεμαΐδας Καστοριάς Φλώρινας Γρεβενών Βέροιας Νάουσας Έδεσσας Γιαννιτσών Κατερίνης Κιλκίς Σερρών Δράμας Καβάλας Ξάνθης Κομοτηνής Αλεξανδρούπολης Διδυμοτείχου Πολυγύρου Ρόδου Κω Καλύμνου Σάμου Χίου Μυτιλήνης Λήμνου Σύρου Νάξου Θήρας Χανίων Ρεθύμνου Αγίου Νικολάου Σητείας Ιεράπετρας Νεάπολης Μολάων Κυπαρισσίας Αιγίου Καλαβρύτων Ευαγγελίστρια Άγιος Αγία Αγίου Αγίας';
  const dict = buildDict([HW], all.map((i) => i[2]), all.map((i) => i[3]), g.map((p) => p.name), pt.map((p) => p.name), g.map((p) => p.address));
  const streets = buildStreets([...all.map((i) => i[3]), ...g.map((p) => p.address), ...pt.map((p) => p.address)]);
  cache = { name: (n) => prettyName(n, dict), street: (s) => prettyStreet(s, streets) };
  return cache;
}
