// Εφημερεύοντα νοσοκομεία από το vrisko.gr -> data/hospitals.json
// Το vrisko έχει εφημερίες νοσοκομείων για λίγες πόλεις (Αθήνα, Θεσσαλονίκη, Πάτρα, Ηράκλειο, Λάρισα, Ιωάννινα, Αργολίδα).
// Τρέχει μέσα από το loop.yml· αν τα δεδομένα είναι φρέσκα (< 3 ώρες, ίδια μέρα) δεν κάνει τίποτα.
import { readFile, writeFile } from 'node:fs/promises';
import { get, sleep, athensNow } from './net.mjs';
import { tidyKit } from './names.mjs';

const BASE = 'https://www.vrisko.gr/efimeries-nosokomeion/';
const F = new URL('../data/hospitals.json', import.meta.url);
const clean = (s) => (s || '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
const addDay = (d, n) => { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const CITY = { athina: 'Αθήνα', thessalonikh: 'Θεσσαλονίκη', patra: 'Πάτρα', hrakleio: 'Ηράκλειο', larisa: 'Λάρισα', iwannina: 'Ιωάννινα', argolida: 'Αργολίδα' };

// Μια σελίδα «όλες οι εφημερίες» -> νοσοκομεία με τις βάρδιές τους
export function parseHospitals(html, city) {
  const out = [];
  for (const part of html.split('class="hospital-card-container"').slice(1)) {
    const name = clean((part.match(/hospital-card-name">\s*<h2>([\s\S]*?)<\/h2>/) || [])[1]);
    if (!name) continue;
    const addr = [...((part.match(/hospitald-card-address">([\s\S]*?)<\/div>/) || [])[1] || '').matchAll(/<span>([\s\S]*?)<\/span>/g)].map((m) => clean(m[1])).filter(Boolean);
    const dm = clean((part.match(/class="ClinicDay">([\s\S]*?)<\/div>\s*<\/div>/) || [])[1]).match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (!dm) continue;
    const day = `${dm[3]}-${dm[2].padStart(2, '0')}-${dm[1].padStart(2, '0')}`;
    const slots = [];
    for (const r of part.split('class="hospital-hour-range"').slice(1)) {
      const t = clean((r.match(/<span>([\s\S]*?)<\/span>/) || [])[1]).match(/(\d{2}:\d{2})\s*-\s*(\d{2}:\d{2})(.*)/);
      if (!t) continue;
      const next = /Επομ/i.test(t[3]) || t[2] <= t[1];
      const clinics = clean((r.match(/hospital-clinics-part">([\s\S]*?)<\/div>/) || [])[1]).split(/\s*,\s*/).filter(Boolean);
      slots.push({ from: `${day}T${t[1]}`, to: `${next ? addDay(day, 1) : day}T${t[2]}`, clinics });
    }
    const phone = clean((part.match(/hospital-phone-button">([\s\S]*?)<\/div>\s*(?:<a|<\/div>)/) || [])[1]).replace(/[^\d]/g, '');
    const ll = part.match(/daddr=(-?\d+\.\d+),(-?\d+\.\d+)/);
    out.push({ name, address: addr[0] || '', town: addr[1] || '', city, phone, lat: ll ? +ll[1] : null, lng: ll ? +ll[2] : null, slots });
  }
  return out;
}

// ---- xo.gr: εφημερίες νοσοκομείων σε όλους τους νομούς ----
export const XO = 'https://www.xo.gr/efimerevonta-nosokomeia/';
// νομός (κωδικός xo) -> [ονομαστική, γενική]
export const NOMOS = { aitoloakarnanias: ['Αιτωλοακαρνανία', 'Αιτωλοακαρνανίας'], argolidas: ['Αργολίδα', 'Αργολίδας'], arkadias: ['Αρκαδία', 'Αρκαδίας'], artas: ['Άρτα', 'Άρτας'], attikis: ['Αττική', 'Αττικής'], achaias: ['Αχαΐα', 'Αχαΐας'], voiotias: ['Βοιωτία', 'Βοιωτίας'], grevenon: ['Γρεβενά', 'Γρεβενών'], dramas: ['Δράμα', 'Δράμας'], dodekanisou: ['Δωδεκάνησα', 'Δωδεκανήσου'], evrou: ['Έβρος', 'Έβρου'], evvoias: ['Εύβοια', 'Εύβοιας'], evrytanias: ['Ευρυτανία', 'Ευρυτανίας'], zakynthou: ['Ζάκυνθος', 'Ζακύνθου'], ileias: ['Ηλεία', 'Ηλείας'], imathias: ['Ημαθία', 'Ημαθίας'], irakleiou: ['Ηράκλειο', 'Ηρακλείου'], thesprotias: ['Θεσπρωτία', 'Θεσπρωτίας'], thessalonikis: ['Θεσσαλονίκη', 'Θεσσαλονίκης'], ioanninon: ['Ιωάννινα', 'Ιωαννίνων'], kavalas: ['Καβάλα', 'Καβάλας'], karditsas: ['Καρδίτσα', 'Καρδίτσας'], kastorias: ['Καστοριά', 'Καστοριάς'], kerkyras: ['Κέρκυρα', 'Κέρκυρας'], kefallinias: ['Κεφαλονιά', 'Κεφαλληνίας'], kilkis: ['Κιλκίς', 'Κιλκίς'], kozanis: ['Κοζάνη', 'Κοζάνης'], korinthias: ['Κορινθία', 'Κορινθίας'], kykladon: ['Κυκλάδες', 'Κυκλάδων'], lakonias: ['Λακωνία', 'Λακωνίας'], larisas: ['Λάρισα', 'Λάρισας'], lasithiou: ['Λασίθι', 'Λασιθίου'], lesvou: ['Λέσβος', 'Λέσβου'], lefkadas: ['Λευκάδα', 'Λευκάδας'], magnisias: ['Μαγνησία', 'Μαγνησίας'], messinias: ['Μεσσηνία', 'Μεσσηνίας'], xanthis: ['Ξάνθη', 'Ξάνθης'], pellas: ['Πέλλα', 'Πέλλας'], pierias: ['Πιερία', 'Πιερίας'], prevezas: ['Πρέβεζα', 'Πρέβεζας'], rethymnis: ['Ρέθυμνο', 'Ρεθύμνου'], rodopis: ['Ροδόπη', 'Ροδόπης'], samou: ['Σάμος', 'Σάμου'], serron: ['Σέρρες', 'Σερρών'], trikalon: ['Τρίκαλα', 'Τρικάλων'], fthiotidas: ['Φθιώτιδα', 'Φθιώτιδας'], florinas: ['Φλώρινα', 'Φλώρινας'], fokidas: ['Φωκίδα', 'Φωκίδας'], chalkidikis: ['Χαλκιδική', 'Χαλκιδικής'], chanion: ['Χανιά', 'Χανίων'], chiou: ['Χίος', 'Χίου'] };
// νομοί που τους έχει ήδη το vrisko (με πιο αναλυτικές κλινικές): τα νοσοκομεία τους πάνε στην πόλη του vrisko
export const XO2V = { attikis: 'athina', thessalonikis: 'thessalonikh', achaias: 'patra', irakleiou: 'hrakleio', larisas: 'larisa', ioanninon: 'iwannina', argolidas: 'argolida' };
const MONTHS = { ιανουαριου: 1, φεβρουαριου: 2, μαρτιου: 3, απριλιου: 4, μαιου: 5, ιουνιου: 6, ιουλιου: 7, αυγουστου: 8, σεπτεμβριου: 9, οκτωβριου: 10, νοεμβριου: 11, δεκεμβριου: 12 };
const strip = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const h24 = (t) => { const m = t.match(/(\d{1,2}):(\d{2})\s*(πμ|μμ)/i); if (!m) return null; let h = +m[1] % 12; if (/μμ/i.test(m[3])) h += 12; return String(h).padStart(2, '0') + ':' + m[2]; };
// «ΤΗΛΕΦΩΝΙΚΟ ΚΕΝΤΡΟ - ΓΕΝΙΚΟ ΝΟΣΟΚΟΜΕΙΟ ...» -> «ΓΕΝΙΚΟ ΝΟΣΟΚΟΜΕΙΟ ...»
const JUNK = '(ΤΗΛΕΦΩΝΙΚΟ ΚΕΝΤΡΟ|ΓΡΑΦΕΙΟ ΚΙΝΗΣΗΣ ΑΣΘΕΝΩΝ|ΓΡΑΦΕΙΟ ΚΙΝΗΣΗΣ|ΚΕΝΤΡΙΚΟ ΤΗΛΕΦΩΝΟ|ΤΜΗΜΑ ΕΠΕΙΓΟΝΤΩΝ ΠΕΡΙΣΤΑΤΙΚΩΝ|ΤΕΠ|ΠΛΗΡΟΦΟΡΙΕΣ|ΤΗΛΕΦΩΝΑ|ΡΑΝΤΕΒΟΥ)';
const LK = { A: 'Α', B: 'Β', E: 'Ε', H: 'Η', I: 'Ι', K: 'Κ', M: 'Μ', N: 'Ν', O: 'Ο', P: 'Ρ', T: 'Τ', X: 'Χ', Y: 'Υ', Z: 'Ζ' };
const xoName = (n0) => n0.replace(/[\p{L}]+/gu, (w) => (/[\u0370-\u03ff]/.test(w) && /^[A-ZΑ-Ω]+$/.test(w) ? w.replace(/[A-Z]/g, (c) => LK[c] || c) : w)).replace(new RegExp('^(' + JUNK + '\\s*-\\s*)+', 'i'), '').replace(new RegExp('\\s*-?\\s*' + JUNK + '\\s*-?\\s*$', 'i'), '').replace(/\s*-\s*$/, '').trim();
export function parseXo(html, city) {
  const dm = (html.match(/data-date="[^",]*,\s*(\d{1,2})\s+(\S+)\s+(\d{4})"/) || []);
  const mon = dm[2] && MONTHS[strip(dm[2])];
  if (!mon) return [];
  const day = `${dm[3]}-${String(mon).padStart(2, '0')}-${dm[1].padStart(2, '0')}`;
  const out = [];
  for (const part of html.split(/<li data-cid="\d+"/).slice(1)) {
    const seg = part.split(/<li data-cid=/)[0];
    const name = clean((seg.match(/listing-card__business-name[^>]*>[\s\S]*?<span>([\s\S]*?)<\/span>/) || [])[1]);
    if (!name) continue;
    const addrSpans = [...((seg.match(/class="addressProfile"[^>]*>([\s\S]*?)<\/span>\s*<span class="adressLinkProfile"/) || [])[1] || '').matchAll(/<span>([\s\S]*?)<\/span>/g)].map((m) => clean(m[1]));
    const ll = seg.match(/destination=(-?\d+\.\d+),(-?\d+\.\d+)/);
    const phone = ((seg.match(/href="tel:\+?30?(\d{10})"/) || [])[1] || '');
    const slots = [];
    for (const it of seg.split('listing-card__schedule-list-item').slice(1)) {
      const tt = clean((it.match(/schedule-time[^>]*>([\s\S]*?)<\/span>/) || [])[1]);
      const [a, b] = tt.split(/\s*-\s*/).map(h24);
      if (!a || !b) continue;
      const next = /Επομ/i.test(tt) || b <= a;
      const clinics = clean((it.match(/listing-card__services[^>]*>\s*<span>([\s\S]*?)<\/span>/) || [])[1]).split(/\s*,\s*/).filter(Boolean);
      slots.push({ from: `${day}T${a}`, to: `${next ? addDay(day, 1) : day}T${b}`, clinics: clinics.length ? clinics : ['Γενική εφημερία'] });
    }
    if (!slots.length) continue;
    const town = addrSpans.slice(1, -1).find((x) => x && !/^\d[\d ]*$/.test(x) && !/^Τ\.?\s?Θ\./.test(x)) || '';
    out.push({ name: xoName(name), address: addrSpans[0] || '', town: town.replace(/\s*\(ή [^)]*\)/, ''), city, phone, lat: ll ? +ll[1] : null, lng: ll ? +ll[2] : null, slots, src: 'xo' });
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const now = athensNow();
  let old = { updated: '', hospitals: [] };
  try { old = JSON.parse(await readFile(F, 'utf8')); } catch {}
  const fresh = old.updated && old.updated.slice(0, 10) === now.slice(0, 10) && Date.parse(now + 'Z') - Date.parse(old.updated + 'Z') < 3 * 3600e3;
  if (fresh && !process.env.FORCE) { console.log('Νοσοκομεία: φρέσκα.'); process.exit(0); }

  // ποιες πόλεις έχει το vrisko
  const home = (await get(BASE).catch(() => '')) || '';
  const slugs = [...new Set([...home.matchAll(/efimeries-nosokomeion(?:\?selectedcity=|\/)([a-z]+)/g)].map((m) => m[1]))].filter((s) => s !== 'applyfilters');
  const found = [];
  for (const s of slugs.length ? slugs : Object.keys(CITY)) {
    let html = null;
    for (const path of ['oles-oi-efimeries-nosokomeion', 'genikh-efhmeria']) {
      try { html = await get(`${BASE}${s}/${path}/`, 2); } catch { html = null; }
      if (html && html.includes('hospital-card-container')) break;
      html = null;
      await sleep(1500);
    }
    if (!html) { console.warn('Νοσοκομεία: τίποτα για', s); continue; }
    const hs = parseHospitals(html, s);
    console.log(`Νοσοκομεία ${s}: ${hs.length}`);
    found.push(...hs);
    await sleep(2000);
  }
  // xo.gr: όλοι οι νομοί. Ό,τι έχει ήδη το vrisko (ίδιο τηλέφωνο ή ίδιο σημείο) δεν το ξαναβάζουμε.
  const xoCities = {};
  try {
    const idx = (await get(XO, 2)) || '';
    const noms = [...new Set([...idx.matchAll(/efimerevonta-nosokomeia\/nomos-([a-z]+)\//g)].map((m) => m[1]))];
    const near = (a, b) => a.lat != null && b.lat != null && Math.abs(a.lat - b.lat) < 0.004 && Math.abs(a.lng - b.lng) < 0.005;
    for (const n of (noms.length ? noms : Object.keys(NOMOS))) {
      let html = null;
      try { html = await get(`${XO}nomos-${n}/`, 2); } catch (e) { console.warn('xo', n, e.message); }
      await sleep(1500);
      if (!html) continue;
      const city = XO2V[n] || 'nomos-' + n;
      const tidy = await tidyKit();
      const hs = parseXo(html, city).map((h) => ({ ...h, name: tidy.name(h.name), address: tidy.street(h.address) })).filter((h) => !found.some((v) => (h.phone && v.phone === h.phone) || near(h, v)));
      if (!XO2V[n]) xoCities[city] = (NOMOS[n] || [n])[0];
      console.log(`xo ${n}: ${hs.length}`);
      found.push(...hs);
    }
  } catch (e) { console.warn('xo.gr:', e.message); }
  if (!found.length) console.warn('Νοσοκομεία: δεν βρέθηκε τίποτα από το vrisko/xo, κρατάω τα παλιά.');

  // Ενώνουμε με τα παλιά (π.χ. η χθεσινή βραδινή εφημερία ως τις 08:00) και πετάμε ό,τι έληξε
  const key = (h) => h.city + '|' + h.name;
  const by = new Map();
  for (const h of [...(old.hospitals || []), ...found]) {
    const k = key(h), o = by.get(k);
    if (!o) { by.set(k, { ...h, slots: [...h.slots] }); continue; }
    Object.assign(o, { ...h, slots: o.slots });
    for (const s of h.slots) if (!o.slots.some((x) => x.from === s.from && x.to === s.to)) o.slots.push(s);
    else { const x = o.slots.find((x) => x.from === s.from && x.to === s.to); x.clinics = s.clinics; }
  }
  // Νοσοκομεία με καθημερινή εφημερία (data/hospitals-base.json): μπαίνουν για χθες/σήμερα, αν δεν τα έχουμε ήδη από αλλού
  try {
    const base = JSON.parse(await readFile(new URL('../data/hospitals-base.json', import.meta.url), 'utf8')).hospitals || [];
    const have = [...by.values()].filter((h) => !h.daily);
    const near = (a, b) => a.lat != null && b.lat != null && Math.abs(a.lat - b.lat) < 0.004 && Math.abs(a.lng - b.lng) < 0.005;
    const today = now.slice(0, 10);
    for (const b of base) {
      if (have.some((v) => (b.phone && v.phone === b.phone) || near(b, v))) continue;
      const slots = [addDay(today, -1), today].flatMap((d) => b.pattern.map((p) => ({ from: `${d}T${p.from}`, to: `${p.next ? addDay(d, 1) : d}T${p.to}`, clinics: p.clinics })));
      const { pattern, ...rest } = b;
      by.set(key(b), { ...rest, slots, daily: 1 });
    }
  } catch (e) { console.warn('hospitals-base:', e.message); }
  const hospitals = [...by.values()].map((h) => ({ ...h, slots: h.slots.filter((s) => s.to > now).sort((a, b) => a.from.localeCompare(b.from)) })).filter((h) => h.slots.length)
    .sort((a, b) => a.city.localeCompare(b.city) || a.name.localeCompare(b.name, 'el'));
  // Ενιαία ονόματα κλινικών (Ορθοπεδική -> Ορθοπαιδική κ.λπ.) και τηλέφωνα: αν η πηγή κόλλησε δύο αριθμούς (20 ψηφία), κρατάμε τον πρώτο
  const { clinicName } = await import('./clinics.mjs');
  for (const h of hospitals) {
    for (const s of h.slots || []) s.clinics = [...new Set((s.clinics || []).map(clinicName))];
    const d = (h.phone || '').replace(/\D/g, '');
    if (d.length === 20) { h.phone = d.slice(0, 10); h.phone2 = d.slice(10); }
  }
  await writeFile(F, JSON.stringify({ updated: now, source: BASE + ' · ' + XO, cities: Object.fromEntries([...new Set(hospitals.map((h) => h.city))].map((c) => [c, CITY[c] || xoCities[c] || NOMOS[c.replace(/^nomos-/, '')]?.[0] || c])), hospitals }) + '\n');
  console.log(`OK: ${hospitals.length} νοσοκομεία σε ${new Set(hospitals.map((h) => h.city)).size} πόλεις.`);
  try { const { updateRegistry } = await import('./clinics.mjs'); await updateRegistry(hospitals); } catch (e) { console.warn('clinics.json:', e.message); }
}
