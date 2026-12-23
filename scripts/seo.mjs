// Σελίδες ανά περιοχή για τη Google: /efimeries/ (όλες οι περιοχές) και /efimeries/<περιοχή>/
// Το σταθερό κείμενο (τίτλος, φαρμακεία της περιοχής, κοντινές περιοχές) γράφεται εδώ.
// Οι εφημερίες της ημέρας φορτώνονται ζωντανά στη σελίδα από το efimeries/area.js (ίδια δεδομένα με τον χάρτη).
// Ξαναφτιάχνει και το sitemap.xml.   Τρέξιμο: node scripts/seo.mjs
import { readFile, writeFile, mkdir, readdir, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const ROOT = new URL('../', import.meta.url);
const SITE = 'https://anoixtafarmakeia.gr';
const ADS = 'ca-pub-9034108335136717'; // Google AdSense (δημόσιο)
const CF = '8d05bf1d312e4c21b231c05e9d08e3b6'; // Cloudflare Web Analytics (δημόσιο)
const P = 'M6.5 1h5v5.5H17v5h-5.5V17h-5v-5.5H1v-5h5.5z';
const readJson = async (p, d) => { try { return JSON.parse(await readFile(new URL(p, ROOT), 'utf8')); } catch { return d; } };
import { tidyKit } from './names.mjs';
import { NOMOS } from './hospitals.mjs';
import { hoods, moreAreas } from './hoods.mjs';
import { noName } from './merge.mjs';
import { dest } from './dest.mjs';
import { athensNow } from './net.mjs';
import { clinicName, clinicSlug, NOT_CLINIC, readRegistry, addToRegistry } from './clinics.mjs';
// Έκδοση του pages.css στο link (?v=…): όταν αλλάζει το CSS, ο browser το κατεβάζει αμέσως αντί να κρατάει το παλιό έως 10 λεπτά
const ver = async (f) => createHash('sha1').update(await readFile(new URL('../' + f, import.meta.url))).digest('hex').slice(0, 8);
const CSSV = await ver('pages.css');
// Έκδοση και στα scripts: η Google κρατάει ένα .js με την ίδια διεύθυνση για εβδομάδες, ακόμα κι αν άλλαξε
const AREAJS = `<script src="/efimeries/area.js?v=${await ver('efimeries/area.js')}" defer></script>`, HOSPJS = `<script src="/nosokomeia/hosp.js?v=${await ver('nosokomeia/hosp.js')}" defer></script>`;
const KINITOJS = `<script src="/efimeries/kinito.js?v=${await ver('efimeries/kinito.js')}" defer></script>`;
const tidy = await tidyKit();
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/ς/g, 'σ').trim();
const km = (a, b) => { const dy = (a[0] - b[0]) * 111.32, dx = (a[1] - b[1]) * 111.32 * Math.cos(a[0] * Math.PI / 180); return Math.hypot(dx, dy); };
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const fixSigma = (s) => (s || '').replace(/σ(?=$|[\s.,)\-/])/g, 'ς'); // «Πάγκαλοσ» -> «Πάγκαλος» (Overture)
const phoneFmt = (t) => { const d = (t || '').replace(/\D/g, ''); return d.length === 10 ? d.slice(0, 4) + ' ' + d.slice(4) : t || ''; };

// Νομοί με σωστούς τόνους (το vrisko τους δίνει με κεφαλαία)
const PREF = {
  'ΑΙΤΩΛΟΑΚΑΡΝΑΝΙΑΣ': 'Αιτωλοακαρνανίας', 'ΑΡΓΟΛΙΔΑΣ': 'Αργολίδας', 'ΑΡΚΑΔΙΑΣ': 'Αρκαδίας', 'ΑΡΤΑΣ': 'Άρτας', 'ΑΤΤΙΚΗΣ': 'Αττικής',
  'ΑΧΑΪΑΣ': 'Αχαΐας', 'ΒΟΙΩΤΙΑΣ': 'Βοιωτίας', 'ΓΡΕΒΕΝΩΝ': 'Γρεβενών', 'ΔΡΑΜΑΣ': 'Δράμας', 'ΔΩΔΕΚΑΝΗΣΩΝ': 'Δωδεκανήσων', 'ΕΒΡΟΥ': 'Έβρου',
  'ΕΥΒΟΙΑΣ': 'Εύβοιας', 'ΖΑΚΥΝΘΟΥ': 'Ζακύνθου', 'ΗΛΕΙΑΣ': 'Ηλείας', 'ΗΜΑΘΙΑΣ': 'Ημαθίας', 'ΗΡΑΚΛΕΙΟΥ': 'Ηρακλείου', 'ΘΕΣΠΡΩΤΙΑΣ': 'Θεσπρωτίας',
  'ΘΕΣΣΑΛΟΝΙΚΗΣ': 'Θεσσαλονίκης', 'ΙΩΑΝΝΙΝΩΝ': 'Ιωαννίνων', 'ΚΑΒΑΛΑΣ': 'Καβάλας', 'ΚΑΡΔΙΤΣΑΣ': 'Καρδίτσας', 'ΚΑΣΤΟΡΙΑΣ': 'Καστοριάς',
  'ΚΕΡΚΥΡΑΣ': 'Κέρκυρας', 'ΚΕΦΑΛΛΗΝΙΑΣ': 'Κεφαλληνίας', 'ΚΙΛΚΙΣ': 'Κιλκίς', 'ΚΟΖΑΝΗΣ': 'Κοζάνης', 'ΚΟΡΙΝΘΙΑΣ': 'Κορινθίας',
  'ΚΥΚΛΑΔΩΝ': 'Κυκλάδων', 'ΛΑΚΩΝΙΑΣ': 'Λακωνίας', 'ΛΑΡΙΣΑΣ': 'Λάρισας', 'ΛΑΣΙΘΙΟΥ': 'Λασιθίου', 'ΛΕΣΒΟΥ': 'Λέσβου', 'ΛΕΥΚΑΔΑΣ': 'Λευκάδας',
  'ΜΑΓΝΗΣΙΑΣ': 'Μαγνησίας', 'ΜΕΣΣΗΝΙΑΣ': 'Μεσσηνίας', 'ΞΑΝΘΗΣ': 'Ξάνθης', 'ΠΕΛΛΑΣ': 'Πέλλας', 'ΠΙΕΡΙΑΣ': 'Πιερίας', 'ΠΡΕΒΕΖΑΣ': 'Πρέβεζας',
  'ΡΕΘΥΜΝΟΥ': 'Ρεθύμνου', 'ΡΟΔΟΠΗΣ': 'Ροδόπης', 'ΣΑΜΟΥ': 'Σάμου', 'ΣΕΡΡΩΝ': 'Σερρών', 'ΤΡΙΚΑΛΩΝ': 'Τρικάλων', 'ΦΘΙΩΤΙΔΑΣ': 'Φθιώτιδας',
  'ΦΛΩΡΙΝΑΣ': 'Φλώρινας', 'ΦΩΚΙΔΑΣ': 'Φωκίδας', 'ΧΑΛΚΙΔΙΚΗΣ': 'Χαλκιδικής', 'ΧΑΝΙΩΝ': 'Χανίων', 'ΧΙΟΥ': 'Χίου',
};
const prefName = (p) => PREF[p] || (p ? p.charAt(0) + p.slice(1).toLowerCase().replace(/σ$/, 'ς') : '');

const TR = { u: 'ou', α: 'a', β: 'v', γ: 'g', δ: 'd', ε: 'e', ζ: 'z', η: 'i', θ: 'th', ι: 'i', κ: 'k', λ: 'l', μ: 'm', ν: 'n', ξ: 'x', ο: 'o', π: 'p', ρ: 'r', σ: 's', ς: 's', τ: 't', υ: 'y', φ: 'f', χ: 'ch', ψ: 'ps', ω: 'o' };
const prefSlug = (p) => 'nomos-' + [...norm(prefName(p)).replace(/ου/g, 'u').replace(/ευ/g, 'ev').replace(/αυ/g, 'av')].map((c) => TR[c] ?? (/[a-z0-9]/.test(c) ? c : '-')).join('').replace(/-+/g, '-').replace(/^-|-$/g, '');

// Σημερινή ημερομηνία (ώρα Ελλάδας) για τους τίτλους: οι σελίδες ξαναφτιάχνονται κάθε πρωί
const TODAY = process.env.SEO_TODAY || (() => { const o = {}; for (const x of new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Athens', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date())) o[x.type] = x.value; return `${o.year}-${o.month}-${o.day}`; })();
const NOW = process.env.SEO_NOW || (process.env.SEO_TODAY ? TODAY + 'T12:00' : athensNow());
const DAYS = ['Κυριακή', 'Δευτέρα', 'Τρίτη', 'Τετάρτη', 'Πέμπτη', 'Παρασκευή', 'Σάββατο'];
const dayTag = (() => { const d = new Date(TODAY + 'T12:00:00Z'); return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()}/${d.getUTCMonth() + 1}`; })();
// ---- γιορτές και αργίες ----
// Στις αργίες (off) τα φαρμακεία είναι κλειστά, εκτός από όσα εφημερεύουν. Τις παραμονές και τη Μ. Εβδομάδα το ωράριο μπορεί να διαφέρει.
const easterOrth = (y) => { const a = y % 4, b = y % 7, c = y % 19, d = (19 * c + 15) % 30, e = (2 * a + 4 * b - d + 34) % 7; return new Date(Date.UTC(y, Math.floor((d + e + 114) / 31) - 1, ((d + e + 114) % 31) + 1 + 13)).toISOString().slice(0, 10); };
const addD = (ymd, n) => new Date(Date.parse(ymd + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const MONTHS_G = ['Ιανουαρίου', 'Φεβρουαρίου', 'Μαρτίου', 'Απριλίου', 'Μαΐου', 'Ιουνίου', 'Ιουλίου', 'Αυγούστου', 'Σεπτεμβρίου', 'Οκτωβρίου', 'Νοεμβρίου', 'Δεκεμβρίου'];
const dayLong = (ymd) => { const d = new Date(ymd + 'T12:00:00Z'); return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS_G[d.getUTCMonth()]}`; };
const dayShort = (ymd) => { const d = new Date(ymd + 'T12:00:00Z'); return `${d.getUTCDate()}/${d.getUTCMonth() + 1}`; };
function holidays(y) {
  const E = easterOrth(y);
  return [
    { k: 'fota', name: 'Φώτα', days: [[`${y}-01-06`, 'Φώτα', 1]] },
    { k: 'kathara', name: 'Καθαρά Δευτέρα', days: [[addD(E, -48), 'Καθαρά Δευτέρα', 1]] },
    { k: '25martiou', name: '25η Μαρτίου', days: [[`${y}-03-25`, '25η Μαρτίου', 1]] },
    { k: 'pasxa', name: 'Πάσχα', days: [[addD(E, -2), 'Μεγάλη Παρασκευή', 0], [addD(E, -1), 'Μεγάλο Σάββατο', 0], [E, 'Κυριακή του Πάσχα', 1], [addD(E, 1), 'Δευτέρα του Πάσχα', 1]] },
    { k: 'protomagia', name: 'Πρωτομαγιά', days: [[`${y}-05-01`, 'Πρωτομαγιά', 1]] },
    { k: 'pnevmatos', name: 'Αγίου Πνεύματος', days: [[addD(E, 50), 'Αγίου Πνεύματος', 1]] },
    { k: '15avgoustou', name: 'Δεκαπενταύγουστος', days: [[`${y}-08-15`, 'Δεκαπενταύγουστος', 1]] },
    { k: '28oktovriou', name: '28η Οκτωβρίου', days: [[`${y}-10-28`, '28η Οκτωβρίου', 1]] },
    { k: 'xristougenna', name: 'Χριστούγεννα', days: [[`${y}-12-24`, 'Παραμονή Χριστουγέννων', 0], [`${y}-12-25`, 'Χριστούγεννα', 1], [`${y}-12-26`, 'Σύναξη της Θεοτόκου', 1]] },
    { k: 'protoxronia', name: 'Πρωτοχρονιά', days: [[`${y}-12-31`, 'Παραμονή Πρωτοχρονιάς', 0], [`${y + 1}-01-01`, 'Πρωτοχρονιά', 1]] },
  ];
}
const Y0 = +TODAY.slice(0, 4);
const HOLS = [...holidays(Y0 - 1), ...holidays(Y0), ...holidays(Y0 + 1)].filter((h) => h.days.at(-1)[0] >= addD(TODAY, -1)).sort((a, b) => a.days[0][0].localeCompare(b.days[0][0]));
// η γιορτή «τώρα»: από 12 μέρες πριν ως την τελευταία της μέρα (η Google ξαναβλέπει κάθε σελίδα μια φορά τη βδομάδα περίπου).
// Μπαίνει μόνο μέσα στη σελίδα, όχι στον τίτλο: ένας τίτλος «Χριστούγεννα» θα έμενε στα αποτελέσματα και τον Ιανουάριο.
const HOL = HOLS.some((h) => TODAY >= addD(h.days[0][0], -12) && TODAY <= h.days.at(-1)[0]);
// Οι αργίες των επόμενων ~3 εβδομάδων μαζί: «Χριστούγεννα (25/12), Σύναξη της Θεοτόκου (26/12), Πρωτοχρονιά (1/1) και Φώτα (6/1)»
const holLine = () => { const off = HOLS.flatMap((h) => h.days).filter((d) => d[2] && d[0] >= TODAY && d[0] <= addD(TODAY, 24)).map((d) => `${d[1]} (${dayShort(d[0])})`); return off.length > 1 ? off.slice(0, -1).join(', ') + ' και ' + off.at(-1) : off.join(''); };


// ---- δεδομένα ----
const areas = (await readJson('data/areas.json', { items: [] })).items;
if (areas.length < 50) throw new Error('Λίγες περιοχές στο areas.json: ' + areas.length);
const greece = (await readJson('data/greece.json', { pharmacies: [] })).pharmacies;
const patra = (await readJson('data/patra.json', { pharmacies: [] })).pharmacies.map((p) => ({ ...p, r: 'patra' }));
const all = (await readJson('data/all.json', { items: [] })).items;
const towns = await readJson('data/towns.json', []);
const roster = await readJson('data/roster.json', {});
const centers = await readJson('data/centers.json', {});
// Γειτονιές: «Αθήνα - Κυψέλη». Τα φαρμακεία τους είναι γραμμένα στην Αθήνα (p.r) και στη γειτονιά (p.rs ή η διεύθυνση)
const H = hoods(areas);
const areasOf = (p) => [p.r, ...moreAreas(p, H)];
const rosterBy = {};
for (const [id, o] of Object.entries(roster)) for (const r of areasOf(o)) (rosterBy[r] ||= []).push({ id, ...o });

// Κέντρο κάθε περιοχής: ο «μέσος» των φαρμακείων της που εφημερεύουν· αλλιώς από τη λίστα πόλεων
const pts = {};
for (const p of [...greece, ...patra]) if (p.lat != null) for (const r of areasOf(p)) (pts[r] ||= []).push([p.lat, p.lng]);
// καμία εφημερία σήμερα: από τα φαρμακεία που έχουμε δει να εφημερεύουν εκεί
for (const a of areas) if (!pts[a.slug]) { const r = (rosterBy[a.slug] || []).filter((o) => o.lat != null).map((o) => [o.lat, o.lng]); if (r.length) pts[a.slug] = r; }
// Νησιά: το vrisko δίνει την πρωτεύουσα («Θήρα»), ο κόσμος ψάχνει το νησί («Σαντορίνη»). Βάζουμε και τα δύο.
const ISL = { thira: 'Σαντορίνη (Θήρα)', ermoypoli: 'Σύρος (Ερμούπολη)', argostoli: 'Κεφαλονιά (Αργοστόλι)', 'bathy-samoy': 'Σάμος (Βαθύ)', myrina: 'Λήμνος (Μύρινα)', mytilini: 'Λέσβος (Μυτιλήνη)' };
const list = areas.map((a) => {
  let c = null, rad = 4;
  const ps = pts[a.slug];
  if (ps?.length) {
    c = [median(ps.map((x) => x[0])), median(ps.map((x) => x[1]))];
    const d = ps.map((x) => km(c, x)).sort((x, y) => x - y);
    rad = Math.min(12, Math.max(1.5, d[Math.floor(d.length * 0.85)] || 0));
  } else {
    const t = towns.find((t) => norm(t.n) === norm(a.name) && (!t.p || t.p === a.pref));
    c = t ? t.c : Array.isArray(centers[a.slug]) ? centers[a.slug] : null;
  }
  if (a.slug === 'patra') { c = [38.2466, 21.7346]; rad = Math.max(rad, 5); }
  // «Αθήνα - Κυψέλη» -> «Κυψέλη (Αθήνα)»: πρώτα αυτό που γράφει ο κόσμος στη Google
  const hood = H.find((h) => h.slug === a.slug);
  return { ...a, name: hood ? `${hood.hood} (${hood.city})` : ISL[a.slug] || a.name, c, rad, pref2: prefName(a.pref), shops: [] };
});
const withC = list.filter((a) => a.c);
// Διεύθυνση μόνο με λατινικά («Leof. Knosou 220»): μένει στη σελίδα, αλλά να μη βγαίνει στο απόσπασμα της Google
const street = (s) => (/[Ͱ-Ͽ]/.test(s) ? esc(s) : `<span data-nosnippet>${esc(s)}</span>`);

// Τα υπόλοιπα φαρμακεία (OpenStreetMap + Overture): το καθένα στην πιο κοντινή περιοχή, αν είναι μέσα στην ακτίνα της.
// Όχι όσα είναι στο πρόγραμμα κάποιας περιοχής (τα έχει η σελίδα της), ούτε όσα δεν βοηθάνε κανέναν: χωρίς όνομα και τηλέφωνο, ή χωρίς οδό και τηλέφωνο.
const inRoster = new Set(Object.values(roster).map((o) => (o.ph || '').replace(/\D/g, '')).filter(Boolean));
for (const [lat, lng, name, street, town, phone] of all) {
  const tel = (phone || '').replace(/\D/g, '');
  if (inRoster.has(tel) || (!tel && (noName(name) || !street))) continue;
  let best = null, bd = 1e9;
  for (const a of withC) { const d = km(a.c, [lat, lng]); if (d <= a.rad && d < bd) { bd = d; best = a; } }
  if (!best) continue;
  const n = fixSigma((name || '').trim());
  let s = fixSigma((street || '').trim()), tw = fixSigma((town || '').trim());
  if (/^[2-9A-Z]{4,}\+[2-9A-Z]{2,}/i.test(s)) s = ''; // «7CHJ+PW»: κωδικός των Google Maps, όχι διεύθυνση
  if (!/[Ͱ-Ͽ]/.test(tw)) tw = ''; // «Heraklion» σε ελληνική λίστα
  best.shops.push({ n: tidy.name(n) || 'Φαρμακείο', s: tidy.street(s), t: tw, ph: phone, d: bd, lat, lng });
}
for (const a of list) {
  a.roster = (rosterBy[a.slug] || []).sort((x, y) => x.n.localeCompare(y.n, 'el'));
  const rp = a.roster.filter((o) => o.lat != null), rph = new Set(a.roster.map((o) => (o.ph || '').replace(/\D/g, '')).filter(Boolean));
  // ό,τι είναι ήδη στη λίστα των εφημεριών δεν ξαναμπαίνει στη λίστα «άλλα φαρμακεία»
  a.shops = a.shops.filter((s) => !(s.ph && rph.has(s.ph.replace(/\D/g, ''))) && !rp.some((o) => km([o.lat, o.lng], [s.lat, s.lng]) < 0.06));
  a.total = a.shops.length;
  a.shops = a.shops.sort((x, y) => x.d - y.d).slice(0, 150).sort((x, y) => x.n.localeCompare(y.n, 'el'));
  a.near = a.c ? withC.filter((b) => b !== a).map((b) => [km(a.c, b.c), b]).filter((x) => x[0] < 60).sort((x, y) => x[0] - y[0]).slice(0, 8).map((x) => x[1]) : [];
}

// Οι σημερινές εφημερίες γραμμένες μέσα στη σελίδα (για Google και χωρίς JavaScript)· το area.js τις αντικαθιστά με τις ζωντανές
const bySlug = {};
for (const p of [...greece, ...patra]) for (const r of areasOf(p)) (bySlug[r] ||= []).push(p);
// Τα φαρμακεία μιας ή πολλών περιοχών, το καθένα μία φορά
const pharmsOf = (slugs) => { const seen = new Set(); return slugs.flatMap((sl) => bySlug[sl] || []).filter((p) => !seen.has(p.id) && seen.add(p.id)); };
// Ό,τι ισχύει σήμερα: οι σημερινές ώρες και οι εφημερίες που ξεκίνησαν χθες και κρατάνε ακόμα (π.χ. ως τις 08:00 το πρωί)
const daySlots = (p) => (p.slots || []).filter((x) => x.from.slice(0, 10) === TODAY || (x.from.slice(0, 10) < TODAY && x.to > NOW && x.to.slice(0, 10) >= TODAY));
const hmT = (t) => t.slice(11, 16);
const hrs = (x, en) => (x.from.slice(0, 10) < TODAY ? `${en ? 'since yesterday, until' : 'από χθες ως'} ${hmT(x.to)}` : `${hmT(x.from)} – ${hmT(x.to)}${x.to.slice(0, 10) > TODAY ? (en ? ' (next day)' : ' (επόμενης)') : ''}`);
function todayList(slugs, en) {
  const ps = pharmsOf(slugs).map((p) => [p, daySlots(p)]).filter((x) => x[1].length);
  if (!ps.length) return '';
  ps.sort((a, b) => a[1][0].from.localeCompare(b[1][0].from) || a[0].name.localeCompare(b[0].name, 'el'));
  const li = ([p, sl]) => `<li class="ph"><div class="t"><b>${esc(p.name)}</b></div><div class="a">${esc([p.address, p.area, slugs.length > 1 ? p.town : ''].filter(Boolean).reduce((a, x) => (a.includes(x) ? a : a ? a + ', ' + x : x), ''))}</div><div class="m">${sl.map((x) => `<span class="kb ${x.type === 'duty' ? 'kd' : 'ke'}">${x.type === 'duty' ? (en ? 'On duty' : 'Εφημερία') : (en ? 'Extended hours' : 'Διευρυμένο')}</span> ${hrs(x, en)}`).join('<span class="sep"></span>')}${p.phone ? `<span class="sep"></span><a href="tel:${esc(p.phone.replace(/[^\d+]/g, ''))}">${esc(phoneFmt(p.phone))}</a>` : ''}</div></li>`;
  return `<h2>${en ? `Today's roster, ${dayTagEn}` : `Πρόγραμμα σήμερα, ${dayTag}`}</h2><ul class="phs">${ps.slice(0, 60).map(li).join('')}</ul>${ps.length > 60 ? (en ? `<p class="muted small">and ${ps.length - 60} more on the <a href="/xartis/">map</a>.</p>` : `<p class="muted small">και άλλα ${ps.length - 60} στον <a href="/xartis/">χάρτη</a>.</p>`) : ''}`;
}

// Λίγο μετά τα μεσάνυχτα: φαίνονται μόνο όσα άνοιξαν χθες και κρατάνε ακόμα, το πρόγραμμα της νέας μέρας δεν έχει έρθει (ίδιο με το area.js)
const notYet = (a, en) => (pharmsOf([a.slug]).some((p) => daySlots(p).length) && (updOf([a.slug])[0] || '').slice(0, 10) !== TODAY ? `<p class="muted">${en ? "The new day's rota is not in yet. It is updated during the morning." : 'Το πρόγραμμα της νέας μέρας δεν έχει έρθει ακόμα. Ενημερώνεται μέσα στο πρωί.'}</p>` : '');

// Οι εφημερίες της περιοχής σε μορφή δεδομένων, μέσα στη σελίδα: το area.js δείχνει «ανοιχτό τώρα» χωρίς να κατεβάζει
// το data/greece.json (1 MB). Πριν, κάθε φορά που η Google άνοιγε μια σελίδα κατέβαζε κι αυτό: το 27% των επισκέψεών της.
// Σε πολύ μεγάλες λίστες (π.χ. όλος ο νομός Αττικής) μένει το παλιό, για να μη βαραίνει η σελίδα.
const greeceAreas = (await readJson('data/greece.json', {})).areas || {}, patraUpd = (await readJson('data/patra.json', {})).updated || '';
// Γειτονιές: μετράει και η ώρα που διαβάστηκε η πόλη τους (η σελίδα της Αθήνας έχει και τα φαρμακεία της Κυψέλης)
const cityOf = Object.fromEntries(H.map((h) => [h.slug, areas.find((a) => a.name === h.city)?.slug]));
const updOf = (slugs) => slugs.map((sl) => (sl === 'patra' ? patraUpd : [greeceAreas[sl], greeceAreas[cityOf[sl]]].filter(Boolean).sort().at(-1))).filter(Boolean).sort();
function rota(slugs) {
  const ps = pharmsOf(slugs);
  if (slugs.length > 1 && ps.length > 120) return '';
  const u = updOf(slugs), many = slugs.length > 1;
  const d = { d: TODAY, u: (many ? u.at(-1) : u[0]) || '', p: ps.map((p) => [p.name, p.address || '', p.area || '', p.phone || '', p.lat ?? null, p.lng ?? null, many ? p.town || (p.r === 'patra' ? 'Πάτρα' : '') : '', (p.slots || []).map((x) => [x.from, x.to, x.type === 'duty' ? 1 : 0]), ...(p.zip && p.r && p.r !== 'patra' ? [p.zip, ...(p.ap ? [1] : [])] : [])]) };
  return `<script type="application/json" id="rota">${JSON.stringify(d).replace(/</g, '\\u003c')}</script>`;
}

const hdata = await readJson('data/hospitals.json', { hospitals: [] });
// Η πιο κοντινή πόλη με εφημερεύοντα νοσοκομεία (κέντρο = μέσος όρος των νοσοκομείων της)
// κωδικός πόλης στα δεδομένα -> [slug σελίδας, όνομα, «στην …»]
const VCITY = { athina: ['athina', 'Αθήνα', 'στην Αθήνα'], thessalonikh: ['thessaloniki', 'Θεσσαλονίκη', 'στη Θεσσαλονίκη'], patra: ['patra', 'Πάτρα', 'στην Πάτρα'], hrakleio: ['irakleio', 'Ηράκλειο', 'στο Ηράκλειο'], larisa: ['larisa', 'Λάρισα', 'στη Λάρισα'], iwannina: ['ioannina', 'Ιωάννινα', 'στα Ιωάννινα'], argolida: ['argolida', 'Αργολίδα', 'στην Αργολίδα'] };
const hcity = (k) => { if (VCITY[k]) return VCITY[k]; const n = NOMOS[k.replace(/^nomos-/, '')]; return [k, n ? n[0] : k, n ? 'στον νομό ' + n[1] : '']; };
const hcities = [...new Set((hdata.hospitals || []).map((h) => h.city))].sort((a, b) => hcity(a)[1].localeCompare(hcity(b)[1], 'el'));
const HPAGE = Object.fromEntries(hcities.map((k) => [k, hcity(k)]));
const hcent = Object.entries((hdata.hospitals || []).reduce((m, h) => { if (h.lat != null && HPAGE[h.city]) (m[h.city] ||= []).push([h.lat, h.lng]); return m; }, {})).map(([k, v]) => [HPAGE[k], [v.reduce((a, x) => a + x[0], 0) / v.length, v.reduce((a, x) => a + x[1], 0) / v.length]]);
function hospBox(c) {
  const best = c ? hcent.map(([pg, cc]) => [km(c, cc), pg]).sort((a, b) => a[0] - b[0])[0] : null;
  const link = best && best[0] < 70 ? `<a href="/nosokomeia/${best[1][0]}/"><b>Εφημερεύοντα νοσοκομεία ${esc(best[1][1])} σήμερα</b></a>, ανά κλινική και ώρα` : `<a href="/nosokomeia/"><b>Εφημερεύοντα νοσοκομεία σήμερα</b></a> σε όλη την Ελλάδα`;
  return `<p class="box hbox"><span class="hb" aria-hidden="true"></span><span>Χρειάζεσαι γιατρό; ${link}, ή δες τον <a href="/nosokomeia/xartis/">χάρτη νοσοκομείων</a>. Σε επείγον: <a href="tel:166"><b>166</b></a>.</span></p>`;
}

// ---- κοινά κομμάτια ----
const head = ({ title, desc, path, jsonld, jsonld2, noindex, lang = 'el', alt, app }) => `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<!-- ίδια σελίδα με παράμετρο (π.χ. ?city=, ?c=): να μη μπαίνει χωριστά στη Google -->
<script>if(/[?&](c|city|t|q)=/.test(location.search)){var m=document.createElement("meta");m.name="robots";m.content="noindex,follow";document.head.appendChild(m);document.addEventListener("DOMContentLoaded",function(){var k=document.querySelector('link[rel="canonical"]');if(k)k.remove()})}</script>
<meta name="theme-color" content="#0A3A2A">
<script>(function(){var d=new Date().toLocaleDateString("en-CA",{timeZone:"Europe/Athens"}).slice(5);if(d>="12-10"||d<="01-06")document.documentElement.classList.add("xmas")})()</script>
<link rel="preload" href="/fonts/commissioner-${lang === 'en' ? 'latin' : 'greek'}.woff2" as="font" type="font/woff2" crossorigin>
<link rel="canonical" href="${SITE}${path}">${noindex ? '\n<meta name="robots" content="noindex,follow">' : ''}${alt ? `\n<link rel="alternate" hreflang="el" href="${SITE}${alt.el}">\n<link rel="alternate" hreflang="en" href="${SITE}${alt.en}">\n<link rel="alternate" hreflang="x-default" href="${SITE}${alt.el}">` : ''}
<meta property="og:type" content="website">
<meta property="og:site_name" content="${lang === 'en' ? 'Open Pharmacies Greece' : 'Ανοιχτά Φαρμακεία'}">
<meta property="og:locale" content="${lang === 'en' ? 'en_GB' : 'el_GR'}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}${path}">
<meta property="og:image" content="${SITE}/icons/og.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/icons/favicon-96.png" type="image/png" sizes="96x96">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
<link rel="manifest" href="${app ? path + 'app.webmanifest' : '/manifest.webmanifest'}">${app ? `\n<meta name="apple-mobile-web-app-title" content="${esc(app)}">` : ''}
<script async src="https://www.googletagmanager.com/gtag/js?id=G-FSMVCGVBW1"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',wait_for_update:500});gtag('js',new Date());gtag('config','G-FSMVCGVBW1');</script>
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADS}" crossorigin="anonymous"></script>
<link rel="stylesheet" href="/pages.css?v=${CSSV}">
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld)}</script>\n` : ''}${jsonld2 ? `<script type="application/ld+json">${JSON.stringify(jsonld2).replace(/</g, '\\u003c')}</script>\n` : ''}</head>`;
// Στις σελίδες νοσοκομείων: κόκκινη μπάρα, λογότυπο η πινακίδα «H» και «Εφημερεύοντα Νοσοκομεία», και κουμπί πίσω στα φαρμακεία
const HSIGN = '<svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><rect width="30" height="30" rx="6" fill="#fff"/><path d="M10 8v14M20 8v14M10 15h10" stroke="#C62828" stroke-width="3" stroke-linecap="round"/></svg>';
const top = (mapHref, hosp) => hosp ? `<header class="hosp"><div class="bar">
  <a class="home" href="/nosokomeia/"><i>${HSIGN}</i><span><span class="lg">Εφημερεύοντα </span>Νοσοκομεία</span></a>
  <a class="hos pharm" href="/"><i><svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true"><path d="${P}"/></svg></i>Φαρμακεία</a>
  <a class="map" href="${mapHref}">Χάρτης</a>
</div></header>` : `<header><div class="bar">
  <a class="home" href="/"><i><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="${P}" stroke="#4ADE80" stroke-width="1.35"/><path d="${P}" stroke="#E6FFEF" stroke-width=".45"/></svg></i>Ανοιχτά Φαρμακεία</a>
  <a class="hos" href="/nosokomeia/"><i aria-hidden="true"></i>Νοσοκομεία</a>
  <a class="map" href="${mapHref}">Χάρτης</a>
</div></header>`;
const BEACON = `<!-- Cloudflare Web Analytics: πόσοι μπαίνουν (χωρίς cookies) --><script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "${CF}"}'></script><!-- End Cloudflare Web Analytics -->`;
const foot = `<p class="rep">Βρήκες λάθος (κλειστό φαρμακείο, λάθος τηλέφωνο ή διεύθυνση); Γράψε μας στο <a href="mailto:info@anoixtafarmakeia.gr?subject=${encodeURIComponent('Αναφορά λάθους')}">info@anoixtafarmakeia.gr</a></p><footer><a href="/">Αρχική</a><a href="/xartis/">Χάρτης</a><a href="/efimeries/">Εφημερίες ανά περιοχή</a><a href="/nosokomeia/">Νοσοκομεία</a><a href="/odigoi/">Οδηγοί</a><a href="/widget/">Στο κινητό ή στο site σου</a><a href="/about.html">Σχετικά &amp; επικοινωνία</a><a href="/privacy.html">Πολιτική απορρήτου</a><a href="/oroi.html">Όροι χρήσης</a><span>© 2026 anoixtafarmakeia.gr</span></footer>
${BEACON}`;
const crumbs = (items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + path })) });
// «Βάλε το στο κινητό σου»: κουμπί (φαίνεται μόνο σε κινητό, δες pages.css) και το manifest της κάθε πόλης. Η λογική είναι στο efimeries/kinito.js
const PHONE = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M12 7v7M9 11l3 3 3-3"/></svg>';
const kinitoBox = (en) => `<div class="kinito" id="kinito"><button type="button">${PHONE}${en ? 'Add to your phone' : 'Βάλε το στο κινητό σου'}</button><div class="how" aria-live="polite" hidden></div></div>`;
const appManifest = (path, name, en) => JSON.stringify({
  id: path, name: en ? `Pharmacies ${name}` : `Φαρμακεία ${name}`, short_name: en ? 'Pharmacies' : 'Φαρμακεία',
  description: en ? `Which pharmacies are open now in ${name}.` : `Ποια φαρμακεία είναι ανοιχτά τώρα: ${name}.`,
  lang: en ? 'en' : 'el', start_url: path, scope: '/', display: 'standalone', background_color: '#0A3A2A', theme_color: '#0A3A2A',
  icons: [['192', 'icon-192', 'any'], ['512', 'icon-512', 'any'], ['512', 'icon-maskable-512', 'maskable']].map(([z, f, purpose]) => ({ src: `/icons/${f}.png`, sizes: `${z}x${z}`, type: 'image/png', purpose })),
}) + '\n';
const mapLink = (a) => a.c ? `/xartis/#c=${a.c[0].toFixed(4)},${a.c[1].toFixed(4)}` : '/xartis/';


// Το κανονικό ωράριο κάθε περιοχής. Πηγές (Δεκ 2026): Φ.Σ. Αττικής (χειμερινό από 3/11/2026: απόγευμα 17:00–20:00), Φ.Σ. Θεσσαλονίκης (17:00–21:00),
// Φ.Σ. Λάρισας (απόγευμα Δευτέρα, Τετάρτη, Παρασκευή), Φ.Σ. Αργολίδας (χειμερινό 17:00–20:30).
function regHours(a) {
  if (a.slug === 'larisa') return 'Συνήθως τις καθημερινές είναι ανοιχτά το πρωί ως τις 14:00. Στη Λάρισα το απόγευμα ανοίγουν ξανά Δευτέρα, Τετάρτη και Παρασκευή, ενώ Τρίτη και Πέμπτη όχι.';
  const pm = a.pref === 'ΑΤΤΙΚΗΣ' ? ' (τον χειμώνα 17:00–20:00)' : a.pref === 'ΘΕΣΣΑΛΟΝΙΚΗΣ' ? ' (17:00–21:00)' : ' (συνήθως 17:00–20:30 τον χειμώνα και 17:30–21:00 το καλοκαίρι)';
  return `Συνήθως τις καθημερινές ανοίγουν στις 08:00. Δευτέρα και Τετάρτη κλείνουν στις 14:30. Τρίτη, Πέμπτη και Παρασκευή κλείνουν στις 14:00 και ανοίγουν ξανά το απόγευμα${pm}.`;
}

// ---- Συχνές ερωτήσεις ανά περιοχή: απαντήσεις μόνο από τα δεδομένα (σημερινό πρόγραμμα, λίστα φαρμακείων) ----
function faqBlock(a) {
  const hm = (t) => t.slice(11, 16);
  const ps = (bySlug[a.slug] || []).map((p) => [p, (p.slots || []).filter((x) => x.from.slice(0, 10) === TODAY)]).filter((x) => x[1].length)
    .sort((x, y) => x[1][0].from.localeCompare(y[1][0].from) || x[0].name.localeCompare(y[0].name, 'el'));
  const nameT = ([p, sl]) => `${p.name} (${sl.map((x) => hm(x.from) + '–' + hm(x.to)).join(', ')})`;
  const night = ps.filter(([, sl]) => sl.some((x) => x.to.slice(0, 10) > TODAY));
  const ext = a.roster.filter((o) => o.k.includes('e')).length;
  const qa = []; // [ερώτηση, απάντηση, ισχύει μόνο σήμερα]
  if (ps.length) {
    qa.push([`Ποια φαρμακεία εφημερεύουν σήμερα στην περιοχή ${a.name};`, `Σήμερα, ${dayTag}, στο πρόγραμμα είναι: ${ps.slice(0, 6).map(nameT).join(', ')}${ps.length > 6 ? ` και άλλα ${ps.length - 6}` : ''}. Η λίστα στην αρχή της σελίδας δείχνει ποια είναι ανοιχτά αυτή τη στιγμή.`, 1]);
    qa.push([`Υπάρχει διανυκτερεύον φαρμακείο απόψε στην περιοχή ${a.name};`, night.length
      ? `Ναι. Σήμερα μένει ανοιχτό και μετά τα μεσάνυχτα: ${night.slice(0, 4).map(([p, sl]) => `${p.name} (ως ${hm(sl.find((x) => x.to.slice(0, 10) > TODAY).to)})`).join(', ')}. Πάρε τηλέφωνο πριν πας.`
      : `Στο σημερινό πρόγραμμα δεν υπάρχει φαρμακείο ανοιχτό μετά τα μεσάνυχτα στην περιοχή ${a.name}. Δες τις κοντινές περιοχές πιο κάτω ή τον χάρτη, που δείχνει ό,τι είναι ανοιχτό γύρω σου.`, 1]);
  }
  qa.push([`Τι ώρα ανοίγουν και κλείνουν τα φαρμακεία στην περιοχή ${a.name};`, `${regHours(a)} Σάββατο είναι ανοιχτά όσα έχουν διευρυμένο ωράριο ή εφημερεύουν, Κυριακές και αργίες μόνο όσα εφημερεύουν${ext ? `. ${ext === 1 ? 'Ένα φαρμακείο της περιοχής έχει' : ext + ' φαρμακεία της περιοχής έχουν'} διευρυμένο ωράριο` : ''}. Αναλυτικά στο ωράριο φαρμακείων.`]);
  const links = { 'ωράριο φαρμακείων.': '/odigoi/orario-farmakeion/', 'τον χάρτη': mapLink(a) };
  const withLinks = (t) => Object.entries(links).reduce((h, [w, u]) => h.replace(esc(w), `<a href="${u}">${esc(w.replace(/\.$/, ''))}</a>${w.endsWith('.') ? '.' : ''}`), esc(t));
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: qa.map(([q, ans]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: ans } })) };
  return `<h2>Συχνές ερωτήσεις</h2>
<div class="faq">${qa.map(([q, ans, now]) => `<h3>${esc(q)}</h3><p>${now ? `<span data-nosnippet>${withLinks(ans)}</span>` : withLinks(ans)}</p>`).join('\n')}</div>
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`;
}

// Μία πρόταση-περίληψη για σήμερα (για τον αναγνώστη και για τις απαντήσεις της Google). Ίδια λογική με το efimeries/area.js
function daySum(slugs, where) {
  const ps = pharmsOf(slugs).map((p) => (p.slots || []).filter((x) => x.from.slice(0, 10) === TODAY)).filter((sl) => sl.length);
  const duty = ps.filter((sl) => sl.some((x) => x.type === 'duty')), ext = ps.length - duty.length;
  const night = duty.filter((sl) => sl.some((x) => x.type === 'duty' && x.to.slice(0, 10) > TODAY)).length;
  if (!ps.length) return '';
  return `<p class="sum">${esc(`Σήμερα ${where} ` + sumTxt(duty.length, night, ext))}</p>`;
}
function sumTxt(duty, night, ext) {
  const n = (k, one, many) => (k === 1 ? one : many.replace('#', k));
  const nt = !night ? '' : night === duty ? (duty === 1 ? ' (ανοιχτό και μετά τα μεσάνυχτα)' : ' (και τα ' + duty + ' ανοιχτά και μετά τα μεσάνυχτα)') : n(night, ' (το 1 ανοιχτό και μετά τα μεσάνυχτα)', ' (τα # ανοιχτά και μετά τα μεσάνυχτα)');
  if (!duty) return `δεν εφημερεύει κανένα φαρμακείο, αλλά ${n(ext, '1 έχει', '# έχουν')} διευρυμένο ωράριο.`;
  return `${n(duty, 'εφημερεύει 1 φαρμακείο', 'εφημερεύουν # φαρμακεία')}${nt}.${ext ? n(ext, ' Άλλο 1 έχει διευρυμένο ωράριο.', ' Άλλα # έχουν διευρυμένο ωράριο.') : ''}`;
}

// Όταν η περιοχή δεν έχει σήμερα εφημερία: τα 5 πιο κοντινά φαρμακεία που εφημερεύουν σήμερα σε γειτονικές περιοχές, με απόσταση
function nearToday(a) {
  if (!a.c) return '';
  const seen = new Set(), rows = [];
  for (const b of a.near) for (const p of bySlug[b.slug] || []) {
    const sl = daySlots(p);
    if (!sl.length || seen.has(p.id ?? p.name)) continue;
    seen.add(p.id ?? p.name);
    rows.push([km(a.c, p.lat != null ? [p.lat, p.lng] : b.c), p, sl, b]);
  }
  if (!rows.length) return '';
  rows.sort((x, y) => x[0] - y[0]);
  const li = ([d, p, sl, b]) => `<li class="ph"><div class="t"><b>${esc(p.name)}</b> <span class="muted">${Math.max(1, Math.round(d))} χλμ</span></div><div class="a">${p.address ? esc(p.address) + ', ' : ''}<a href="/efimeries/${b.slug}/">${esc(b.name)}</a></div><div class="m">${sl.map((x) => `<span class="kb ${x.type === 'duty' ? 'kd' : 'ke'}">${x.type === 'duty' ? 'Εφημερία' : 'Διευρυμένο'}</span> ${hrs(x)}`).join('<span class="sep"></span>')}${p.phone ? `<span class="sep"></span><a href="tel:${esc(p.phone.replace(/[^\d+]/g, ''))}">${esc(phoneFmt(p.phone))}</a>` : ''}</div></li>`;
  const read = (updOf([a.slug])[0] || '').slice(0, 10) === TODAY; // διαβάστηκε σήμερα το πρόγραμμά της;
  return `<h2>Πρόγραμμα σήμερα, ${dayTag}</h2><p class="muted">${read ? `Σήμερα δεν βρήκαμε φαρμακείο με εφημερία στην περιοχή ${esc(a.name)}. Τα πιο κοντινά που εφημερεύουν ή έχουν διευρυμένο ωράριο:` : `Το σημερινό πρόγραμμα για την περιοχή ${esc(a.name)} δεν το έχουμε ακόμα. Ως τότε, τα πιο κοντινά που εφημερεύουν ή έχουν διευρυμένο ωράριο:`}</p><ul class="phs">${rows.slice(0, 5).map(li).join('')}</ul>`;
}

// Λίγες γραμμές που ισχύουν μόνο γι' αυτή την περιοχή (αριθμοί και αποστάσεις από τα δεδομένα), για να μη μοιάζουν όλες οι σελίδες ίδιες
function areaFacts(a, nAll) {
  const parts = [];
  if (nAll) parts.push(`Στην περιοχή ${esc(a.name)} έχουμε ${nAll === 1 ? '1 φαρμακείο' : nAll + ' φαρμακεία'}${a.roster.length ? `, ${a.roster.length === nAll ? (nAll === 1 ? 'που μπαίνει' : 'που όλα μπαίνουν') : `από τα οποία ${a.roster.length === 1 ? 'το 1 μπαίνει' : a.roster.length + ' μπαίνουν'}`} στο πρόγραμμα εφημεριών` : ''}.`);
  const nb = a.c ? a.near.filter((b) => b.c).slice(0, 3) : [];
  if (nb.length) parts.push(`Αν δεν βρεις ανοιχτό εδώ, οι πιο κοντινές περιοχές είναι ${nb.map((b) => `<a href="/efimeries/${b.slug}/">${esc(b.name)}</a> (${Math.max(1, Math.round(km(a.c, b.c)))} χλμ)`).join(', ')}.`);
  return parts.length ? `<p>${parts.join(' ')}</p>` : '';
}

// ---- σελίδα περιοχής ----
function areaPage(a) {
  const path = `/efimeries/${a.slug}/`;
  // Χωρίς ημερομηνία στον τίτλο: η Google κρατάει τον τίτλο μέρες, και μια παλιά ημερομηνία στα αποτελέσματα διώχνει τα clicks
  const title = `Εφημερεύοντα φαρμακεία ${a.name} σήμερα – ανοιχτά τώρα & απόψε`;
  const nAll = a.roster.length + a.total;
  // Σύντομη (~155 χαρακτήρες), για να μη την κόβει η Google: πρώτα αυτό που ψάχνει ο κόσμος
  const desc = `${a.name}: ποιο φαρμακείο εφημερεύει τώρα και ποιο διανυκτερεύει απόψε, ως τι ώρα, με τηλέφωνο και οδηγίες. Ενημερώνεται πολλές φορές τη μέρα.`;
  const kinds = (o) => o.k.includes('d') && o.k.includes('e') ? 'εφημερίες και διευρυμένο ωράριο' : o.k.includes('d') ? 'εφημερίες' : 'διευρυμένο ωράριο';
  const rost = a.roster.map((o) => `<li><b>${esc(o.n)}</b>${o.a ? ', ' + esc(o.a) : ''}${o.ar && !o.a.includes(o.ar) ? ', ' + esc(o.ar) : ''}${o.ph ? `<span class="sep"></span><a href="tel:${esc(o.ph.replace(/[^\d+]/g, ''))}">${esc(phoneFmt(o.ph))}</a>` : ''}<span class="sep"></span><span class="kb ${o.k.includes('d') ? 'kd' : 'ke'}">${kinds(o)}</span></li>`).join('\n');
  const ldList = a.roster.length ? { '@context': 'https://schema.org', '@type': 'ItemList', name: `Φαρμακεία με εφημερίες: ${a.name}`, itemListElement: a.roster.slice(0, 100).map((o, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': 'Pharmacy', name: o.n, ...(o.ph ? { telephone: '+30' + o.ph.replace(/\D/g, '') } : {}), address: { '@type': 'PostalAddress', streetAddress: o.a, addressLocality: o.ar || a.name, addressCountry: 'GR' }, ...(o.lat != null ? { geo: { '@type': 'GeoCoordinates', latitude: o.lat, longitude: o.lng } } : {}) } })) } : null;
  const nearHtml = nearToday(a);
  a.thin = !a.roster.length && a.total < 3 && !nearHtml; // τίποτα να δείξει: ούτε δικά της φαρμακεία ούτε κοντινά
  const shops = a.shops.map((s) => `<li><b>${esc(s.n)}</b>${s.s ? ', ' + street(s.s) : ''}${s.t && norm(s.t) !== norm(a.name) ? ', ' + esc(s.t) : ''}${s.ph ? `<span class="sep"></span><a href="tel:${esc(s.ph.replace(/[^\d+]/g, ''))}">${esc(phoneFmt(s.ph))}</a>` : ''}</li>`).join('\n');
  const near = a.near.map((b) => `<a href="/efimeries/${b.slug}/">${esc(b.name)}</a>`).join('');
  return `${head({ title, desc, path, jsonld: crumbs([['Ανοιχτά Φαρμακεία', '/'], ['Εφημερίες ανά περιοχή', '/efimeries/'], [a.name, path]]), jsonld2: ldList, noindex: a.thin, alt: enOf.has(a.slug) ? { el: path, en: `/en/pharmacies/${a.slug}/` } : null, app: 'Φαρμακεία' })}
<body data-slug="${esc(a.slug)}" data-where="${esc('στην περιοχή ' + a.name)}">
${top(mapLink(a))}
<main>
<nav class="crumbs">${enOf.has(a.slug) ? `<a class="lng" href="/en/pharmacies/${a.slug}/" hreflang="en" lang="en">English</a>` : ''}<a href="/efimeries/">Εφημερίες ανά περιοχή</a> › <a href="/efimeries/${prefSlug(a.pref)}/">Νομός ${esc(a.pref2)}</a></nav>
<div class="ttl"><h1>Εφημερεύοντα φαρμακεία ${esc(a.name)}</h1>
<a class="cta" href="${mapLink(a)}">Δες τα στον χάρτη</a></div>
<section id="live" aria-live="polite" data-nosnippet${!pharmsOf([a.slug]).some((p) => daySlots(p).length) && nearHtml ? ` data-near="${TODAY}"` : ''}>
${daySum([a.slug], 'στην περιοχή ' + a.name)}${todayList([a.slug]) || nearHtml || `<p class="muted" id="live-msg">Εδώ εμφανίζονται αυτόματα τα φαρμακεία που εφημερεύουν σήμερα στην περιοχή ${esc(a.name)}, με το ωράριό τους και αν είναι ανοιχτά αυτή τη στιγμή.</p>`}${notYet(a)}
<noscript><p>Για να δεις τις σημερινές εφημερίες άνοιξε τον <a href="${mapLink(a)}">χάρτη</a>.</p></noscript>
</section>
${kinitoBox()}
${areaFacts(a, nAll)}

${HOL && holLine() ? `<p class="box"><b>Γιορτές:</b> ${esc(holLine())} τα φαρμακεία είναι κλειστά, εκτός από όσα εφημερεύουν. Κάθε μέρα βλέπεις εδώ ποια είναι. Περισσότερα: <a href="/efimeries/argies/">φαρμακεία στις γιορτές</a>.</p>` : ''}
${hospBox(a.c)}
<p class="muted">Εδώ βλέπεις ποια φαρμακεία εφημερεύουν και διανυκτερεύουν σήμερα στην περιοχή ${esc(a.name)}, <a href="/efimeries/${prefSlug(a.pref)}/">νομός ${esc(a.pref2)}</a>, και ποια είναι ανοιχτά αυτή τη στιγμή, με διευθύνσεις, τηλέφωνα και ωράρια. Το πρόγραμμα το ορίζει ο τοπικός Φαρμακευτικός Σύλλογος και καμιά φορά αλλάζει τελευταία στιγμή: πάρε τηλέφωνο πριν πας. Τι είναι η εφημερία, το διανυκτερεύον και το διευρυμένο ωράριο: <a href="/odigos.html">οδηγός εφημεριών</a>.</p>
${a.roster.length ? `
<h2>Όλα τα φαρμακεία του προγράμματος εφημεριών: ${esc(a.name)} (${a.roster.length})</h2>
<p class="muted">Αυτά τα φαρμακεία κάνουν εναλλάξ <span class="kb kd">εφημερίες</span> ή έχουν <span class="kb ke">διευρυμένο ωράριο</span>, σύμφωνα με τα προγράμματα του Φαρμακευτικού Συλλόγου. <b>Δεν είναι όλα ανοιχτά σήμερα</b>: ποια εφημερεύουν σήμερα το βλέπεις πιο πάνω.</p>
<ul class="shops">
${rost}
</ul>` : ''}
${a.shops.length ? `
<h2>${a.roster.length ? 'Άλλα φαρμακεία της περιοχής (κανονικό ωράριο)' : 'Φαρμακεία της περιοχής (κανονικό ωράριο)'}${a.total > 3 ? ` (${a.total})` : ''}</h2>
<p class="muted">Φαρμακεία στην περιοχή ${esc(a.name)} από το OpenStreetMap και το Overture Maps, που δεν τα βρήκαμε στο πρόγραμμα εφημεριών. Συνήθως είναι ανοιχτά μόνο στο κανονικό ωράριο, όχι βράδια και αργίες${a.total > a.shops.length ? `. Εδώ φαίνονται τα ${a.shops.length} πιο κοντινά στο κέντρο` : ''}.</p>
<ul class="shops">
${shops}
</ul>` : ''}
${a.thin ? '' : faqBlock(a)}
${near ? `
<h2>Κοντινές περιοχές</h2>
<div class="chips">${near}</div>` : ''}
</main>
${foot}
${rota([a.slug])}
${AREAJS}
${KINITOJS}
</body>
</html>
`;
}

// Οι πόλεις με τη μεγαλύτερη ζήτηση, σε ομάδες: στην αρχική, στο /efimeries/ και στη σελίδα των γιορτών.
// Η Google βρίσκει και ξαναδιαβάζει πιο συχνά τις σελίδες που τις δείχνει η αρχική.
const CITIES = [
  ['Πόλεις', 'athina thessaloniki patra irakleio larisa bolos ioannina trikala xalkida serres aleksandroypoli ksanthi katerini kalamata kabala xania lamia komotini drama beroia agrinio karditsa rethymno tripoli korinthos kozani ptolemaida florina kastoria grebena edessa giannitsa naoysa kilkis arta prebeza igoymenitsa pyrgos-ileias aigio mesologgi naypaktos libadeia thiba amfissa orestiada didymoteixo nayplio argos sparti loytraki farsala tyrnabos agios-nikolaos-lasithioy ierapetra siteia'],
  ['Αθήνα και Αττική', 'peiraias peristeri glyfada kallithea nikaia maroysi xalandri ilion korydallos axarnes ilioypoli keratsini kifisia agia-paraskeyi nea-smyrni nea-ionia galatsi byronas zografos palaio-faliro alimos kypseli-athina pagrati-athina ampelokipi-athina kamatero megara eleysina aspropyrgos salamina'],
  ['Θεσσαλονίκη και γύρω', 'kalamaria eyosmos stayroypoli sindos diabata neapoli-thessalonikis polixni toumpa-thessaloniki panorama thermi'],
  ['Νησιά', 'rodos kos kerkyra zakynthos argostoli leykada mytilini xios bathy-samoy ermoypoli naksos paros thira leros kalymnos karpathos thasos myrina skiathos skopelos'],
];
const cityGroups = (h) => CITIES.map(([t, sl]) => {
  const as = sl.split(' ').map((x) => list.find((a) => a.slug === x)).filter(Boolean).sort((x, y) => x.name.localeCompare(y.name, 'el'));
  return `<${h}>${esc(t)}</${h}>\n<div class="chips">${as.map((a) => `<a href="/efimeries/${a.slug}/">${esc(a.name)}</a>`).join('')}</div>`;
}).join('\n');

// ---- σελίδα με όλες τις περιοχές ----
function indexPage() {
  const groups = new Map();
  for (const a of list) { if (!groups.has(a.pref)) groups.set(a.pref, []); groups.get(a.pref).push(a); }
  const sorted = [...groups].sort((x, y) => prefName(x[0]).localeCompare(prefName(y[0]), 'el'));
  const body = sorted.map(([p, as]) => `<section class="pref" id="${esc(p)}">
<h3><a href="/efimeries/${prefSlug(p)}/">Νομός ${esc(prefName(p))}</a></h3>
<div class="chips">${as.sort((x, y) => x.name.localeCompare(y.name, 'el')).map((a) => `<a href="/efimeries/${a.slug}/">${esc(a.name)}</a>`).join('')}</div>
</section>`).join('\n');
  const path = '/efimeries/';
  return `${head({ title: 'Εφημερεύοντα φαρμακεία σε όλη την Ελλάδα, ανά περιοχή | Ανοιχτά Φαρμακεία', desc: `Διάλεξε περιοχή και δες ποια φαρμακεία εφημερεύουν σήμερα και ποια είναι ανοιχτά τώρα. ${list.length} περιοχές σε ${groups.size} νομούς.`, path, jsonld: crumbs([['Ανοιχτά Φαρμακεία', '/'], ['Εφημερίες ανά περιοχή', path]]) })}
<body>
${top('/xartis/')}
<main>
<h1>Εφημερεύοντα φαρμακεία ανά περιοχή</h1>
<p class="lead">Διάλεξε την περιοχή σου για να δεις ποια φαρμακεία εφημερεύουν σήμερα και ποια είναι ανοιχτά τώρα. ${list.length} περιοχές σε ${groups.size} νομούς. Ή άνοιξε τον <a href="/xartis/">χάρτη</a> για τα πιο κοντινά σου.</p>
<p class="box"><b>Γιορτές και αργίες:</b> δες ποια φαρμακεία εφημερεύουν ${esc(holSeason().short)} στη σελίδα <a href="/efimeries/argies/">εφημερίες στις γιορτές</a>.</p>
${cityGroups('h2')}
<h2>Όλες οι περιοχές, ανά νομό</h2>
${body}
</main>
${foot}
</body>
</html>
`;
}


// ---- σελίδα νομού: όλες οι περιοχές του + ζωντανές εφημερίες όλου του νομού ----
function prefPage(p, as) {
  const name = prefName(p), path = `/efimeries/${prefSlug(p)}/`;
  const sorted = [...as].sort((x, y) => x.name.localeCompare(y.name, 'el'));
  const nRost = as.reduce((n, a) => n + a.roster.length, 0);
  const title = `Εφημερεύοντα φαρμακεία νομού ${name} σήμερα – ανοιχτά τώρα & απόψε`;
  const desc = `Νομός ${name}: ποια φαρμακεία εφημερεύουν τώρα σε ${as.length} περιοχές, ποια διανυκτερεύουν απόψε, με τηλέφωνο και οδηγίες. Ενημερώνεται πολλές φορές τη μέρα.`;
  const c = as.filter((a) => a.c), mid = c.length ? [median(c.map((a) => a.c[0])), median(c.map((a) => a.c[1]))] : null;
  const mapHref = mid ? `/xartis/#c=${mid[0].toFixed(4)},${mid[1].toFixed(4)}` : '/xartis/';
  return `${head({ title, desc, path, jsonld: crumbs([['Ανοιχτά Φαρμακεία', '/'], ['Εφημερίες ανά περιοχή', '/efimeries/'], ['Νομός ' + name, path]]) })}
<body data-slugs="${esc(as.map((a) => a.slug).join(','))}" data-where="${esc('στον νομό ' + name)}">
${top(mapHref)}
<main>
<nav class="crumbs"><a href="/efimeries/">Εφημερίες ανά περιοχή</a></nav>
<h1>Εφημερεύοντα φαρμακεία νομού ${esc(name)}</h1>
<p class="lead">Ποια φαρμακεία εφημερεύουν και διανυκτερεύουν σήμερα σε όλο τον νομό ${esc(name)} και ποια είναι ανοιχτά αυτή τη στιγμή. Διάλεξε περιοχή για πιο αναλυτικά.</p>
<h2>Περιοχές του νομού (${as.length})</h2>
<div class="chips">${sorted.map((a) => `<a href="/efimeries/${a.slug}/">${esc(a.name)}</a>`).join('')}</div>
<a class="cta" href="${mapHref}" style="margin-top:8px">Δες τα στον χάρτη</a>
<section id="live" aria-live="polite" data-nosnippet>
${daySum(as.map((a) => a.slug), 'στον νομό ' + name)}${todayList(as.map((a) => a.slug)) || `<p class="muted">Εδώ εμφανίζονται αυτόματα τα φαρμακεία που εφημερεύουν σήμερα σε όλο τον νομό ${esc(name)}, με το ωράριό τους και αν είναι ανοιχτά αυτή τη στιγμή.</p>`}
<noscript><p>Για τις σημερινές εφημερίες διάλεξε περιοχή πιο πάνω ή άνοιξε τον <a href="${mapHref}">χάρτη</a>.</p></noscript>
</section>
${hospBox(mid)}
<h2>Πώς λειτουργούν οι εφημερίες</h2>
<p>Τα προγράμματα εφημεριών τα ορίζουν οι Φαρμακευτικοί Σύλλογοι. Κάθε μέρα κάποια φαρμακεία μένουν ανοιχτά μετά το κανονικό ωράριο, το βράδυ, τη νύχτα, τα Σαββατοκύριακα και τις αργίες. Πάρε τηλέφωνο πριν πας, γιατί καμιά φορά αλλάζουν τελευταία στιγμή. Περισσότερα στον <a href="/odigos.html">οδηγό εφημεριών</a> και στο <a href="/odigoi/orario-farmakeion/">ωράριο φαρμακείων</a>.</p>
</main>
${foot}
${rota(as.map((a) => a.slug))}
${AREAJS}
</body>
</html>
`;
}


// ---- εφημερεύοντα νοσοκομεία (/nosokomeia/) ----
const HCITY = { '': ['', '', ''], ...HPAGE };
// ---- κλινικές: /nosokomeia/<πόλη>/<κλινική>/ (μόνο πόλεις με εναλλαγή νοσοκομείων) ----
const creg = addToRegistry(await readRegistry(), hdata.hospitals || []);
const clinicsAll = (vk) => Object.keys(creg[vk] || {}).filter((c) => !NOT_CLINIC.has(c));
const clinicsOf = (vk) => Object.entries(creg[vk] || {}).filter(([c, d]) => !NOT_CLINIC.has(c) && d >= addD(TODAY, -60)).map(([c]) => c).sort((a, b) => a.localeCompare(b, 'el'));
// Οι σημερινές εφημερίες γραμμένες μέσα στη σελίδα (για Google και χωρίς JavaScript)· το hosp.js τις αντικαθιστά με τις ζωντανές
function hospToday(vk, clinic) {
  const rows = (hdata.hospitals || []).filter((h) => !vk || h.city === vk).map((h) => ({ h, sl: h.slots.filter((x) => (x.from.slice(0, 10) === TODAY || (x.from.slice(0, 10) < TODAY && x.to.slice(0, 10) >= TODAY)) && (!clinic || x.clinics.some((c) => clinicName(c) === clinic))) })).filter((x) => x.sl.length);
  if (!rows.length) return clinic ? `<p class="muted">Σήμερα, ${dayTag}, δεν βρήκαμε νοσοκομείο που να εφημερεύει για ${esc(clinic.toLowerCase())} εδώ. Δες <a href="../">όλες τις εφημερίες της πόλης</a>. Σε επείγον πάρε <b>166</b>.</p>` : '';
  const hm = (t) => t.slice(11, 16);
  // Ίδια σειρά με το hosp.js: γενική εφημερία πρώτα, μετά περισσότερες κλινικές, στο τέλος όσα εφημερεύουν κάθε μέρα
  const gen = ({ sl }) => sl.some((x) => !x.clinics.length || x.clinics.some((c) => c === 'Γενική εφημερία' || c === 'Επείγοντα (24ωρο)'));
  const rank = (r) => (r.h.daily ? 2000 : 0) + (gen(r) ? 0 : 1000) - new Set(r.sl.flatMap((x) => x.clinics)).size;
  rows.sort((a, b) => rank(a) - rank(b));
  const g1 = rows.filter((r) => gen(r) && !r.h.daily), gTop = (g1.length ? g1 : rows.filter(gen)).slice(0, 4);
  const short = (h) => { const n0 = h.name.split(' - ')[0].trim(), n = n0.length < 5 ? h.name : n0; return h.address && h.address.length < 26 && !norm(n).includes(norm(h.address)) ? `${n} (${h.address})` : n; };
  const top = vk && !clinic && gTop.length ? `<p class="box gen"><b>Σήμερα γενική εφημερία:</b> ${gTop.map((r) => `<b>${esc(short(r.h))}</b>`).join(', ')}. Για συγκεκριμένη κλινική δες πιο κάτω.</p>` : '';
  const li = ({ h, sl }) => `<li class="ph"><div class="t"><b>${esc(h.name)}</b></div><div class="a">${esc(h.address || '')}</div>${(h.daily ? sl.slice(0, 1) : sl).map((x) => `<div class="m"><b>${hm(x.from)} – ${hm(x.to)}${x.to.slice(0, 10) > x.from.slice(0, 10) ? ' (επόμενης)' : ''}</b><span class="sep"></span>${esc(x.clinics.join(', ') || 'Γενική εφημερία')}</div>`).join('')}${h.phone ? `<div class="m"><a href="tel:${esc(h.phone)}">${esc(phoneFmt(h.phone))}</a>${h.phone2 ? `<span class="sep"></span><a href="tel:${esc(h.phone2)}">${esc(phoneFmt(h.phone2))}</a>` : ''}</div>` : '<div class="m muted">Δεν έχουμε τηλέφωνο</div>'}</li>`;
  return `<h2>Σήμερα, ${dayTag}</h2>${top}<ul class="phs">${rows.map(li).join('')}</ul>`;
}
function clinicPage(vk, clinic) {
  const [slug, name, inName] = HCITY[vk], cs = clinicSlug(clinic), path = `/nosokomeia/${slug}/${cs}/`;
  const low = clinic === 'ΩΡΛ' ? 'ΩΡΛ' : clinic.toLowerCase();
  const title = `${clinic}: ποιο νοσοκομείο εφημερεύει σήμερα ${inName}`;
  const desc = `Ποιο νοσοκομείο εφημερεύει σήμερα για ${low} ${inName}: ώρες, διεύθυνση, τηλέφωνο και οδηγίες. Ενημερώνεται αυτόματα πολλές φορές την ημέρα.`;
  const sib = clinicsOf(vk).filter((c) => c !== clinic).map((c) => `<a href="/nosokomeia/${slug}/${clinicSlug(c)}/">${esc(c)}</a>`).join('');
  const elsewhere = Object.keys(HCITY).filter((k) => k && k !== vk && clinicsOf(k).includes(clinic)).map((k) => `<a href="/nosokomeia/${HCITY[k][0]}/${cs}/">${esc(HCITY[k][1])}</a>`).join('');
  return `${head({ title, desc, path, jsonld: crumbs([['Ανοιχτά Φαρμακεία', '/'], ['Εφημερεύοντα νοσοκομεία', '/nosokomeia/'], [name, `/nosokomeia/${slug}/`], [clinic, path]]) })}
<body data-city="${vk}" data-clinic="${esc(clinic)}">
${top('/nosokomeia/xartis/', true)}
<main>
<nav class="crumbs"><a href="/nosokomeia/">Εφημερεύοντα νοσοκομεία</a> › <a href="/nosokomeia/${slug}/">${esc(name)}</a></nav>
<h1>${esc(clinic)}: εφημερεύοντα νοσοκομεία ${esc(inName)}</h1>
<p class="lead">Ποιο νοσοκομείο εφημερεύει σήμερα για ${esc(low)} ${esc(inName)}, ως τι ώρα, με τηλέφωνο και οδηγίες. Ενημερώνεται αυτόματα.</p>
<div class="box"><b>Σε επείγον μην ψάχνεις: πάρε 166 (ΕΚΑΒ) ή 112.</b></div>
<section id="live" aria-live="polite" data-nosnippet>
${hospToday(vk, clinic)}
</section>
<a class="cta hred" href="/nosokomeia/xartis/">Δες τα στον χάρτη νοσοκομείων</a>
<h2>Πώς δουλεύει η εφημερία</h2>
<p>Κάθε μέρα ορίζεται ποιο νοσοκομείο δέχεται τα έκτακτα περιστατικά για ${esc(low)}, συνήθως από τις 08:00 ως τις 08:00 της επόμενης μέρας. Το πρόγραμμα αλλάζει κάθε μέρα και καμιά φορά τελευταία στιγμή, γι' αυτό καλό είναι να τηλεφωνείς πριν πας.</p>
${sib ? `<h2>Άλλες κλινικές ${esc(inName)}</h2><div class="chips">${sib}</div>` : ''}
${elsewhere ? `<h2>${esc(clinic)} σε άλλες πόλεις</h2><div class="chips">${elsewhere}</div>` : ''}
<p><a href="/nosokomeia/${slug}/">Όλες οι εφημερίες νοσοκομείων ${esc(inName)}</a></p>
</main>
${foot}
${HOSPJS}
</body>
</html>
`;
}
function hospPage(vk) {
  const [slug, name, inName] = HCITY[vk];
  const path = vk ? `/nosokomeia/${slug}/` : '/nosokomeia/';
  const hs = (hdata.hospitals || []).filter((h) => !vk || h.city === vk);
  const clin = [...new Set(hs.flatMap((h) => h.slots.flatMap((x) => x.clinics)))].sort((a, b) => a.localeCompare(b, 'el'));
  const towns = [...new Set(hs.map((h) => h.town).filter(Boolean).map((t) => t.charAt(0) + t.slice(1).toLowerCase().replace(/σ$/, 'ς')))].filter((t) => t !== name).slice(0, 4);
  const tw = vk && vk.startsWith('nomos-') && towns.length ? ` (${towns.join(', ')})` : '';
  const title = vk ? `Εφημερεύοντα νοσοκομεία ${name} σήμερα${tw} – κλινικές, ώρες` : `Εφημερεύοντα νοσοκομεία σήμερα – όλη η Ελλάδα`;
  const desc = vk ? `Ποια νοσοκομεία εφημερεύουν σήμερα ${inName}${tw}: κλινικές (παθολογική, χειρουργική, παιδιατρική κ.ά.), ώρες, διεύθυνση, τηλέφωνο και οδηγίες. Ενημερώνεται αυτόματα.` : `Ποια νοσοκομεία εφημερεύουν σήμερα σε όλη την Ελλάδα (${hcities.length} περιοχές), ανά κλινική, με ώρες και τηλέφωνα.`;
  const others = Object.entries(HCITY).filter(([k]) => k && k !== vk).map(([, [sl, n]]) => `<a href="/nosokomeia/${sl}/">${esc(n)}</a>`).join('');
  const area = vk && list.find((a) => a.slug === slug);
  const ld = hs.length ? { '@context': 'https://schema.org', '@type': 'ItemList', name: title, itemListElement: hs.slice(0, 60).map((h, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': 'Hospital', name: h.name, ...(h.phone ? { telephone: '+30' + h.phone } : {}), address: { '@type': 'PostalAddress', streetAddress: h.address, addressLocality: h.town, addressCountry: 'GR' }, ...(h.lat != null ? { geo: { '@type': 'GeoCoordinates', latitude: h.lat, longitude: h.lng } } : {}) } })) } : null;
  return `${head({ title, desc, path, jsonld: crumbs([['Ανοιχτά Φαρμακεία', '/'], ['Εφημερεύοντα νοσοκομεία', '/nosokomeia/'], ...(vk ? [[name, path]] : [])]), jsonld2: ld, alt: vk ? null : { el: '/nosokomeia/', en: '/en/hospitals/' } })}
<body${vk ? ` data-city="${vk}"` : ''}>
${top('/nosokomeia/xartis/', true)}
<main>
<nav class="crumbs"><a class="lng" href="/en/hospitals/${vk ? '#' + vk : ''}" hreflang="en" lang="en">English</a>${vk ? '<a href="/nosokomeia/">Εφημερεύοντα νοσοκομεία</a>' : ''}</nav>
<h1>Εφημερεύοντα νοσοκομεία ${vk ? esc(name) + ' σήμερα' : 'σήμερα'}</h1>
<p class="lead">${vk ? `Ποια νοσοκομεία εφημερεύουν σήμερα ${esc(inName)}${esc(tw)} και για ποιες κλινικές, με ώρες, τηλέφωνο και οδηγίες.` : 'Ποια νοσοκομεία εφημερεύουν σήμερα σε όλη την Ελλάδα, για ποιες κλινικές και ως τι ώρα.'} Διάλεξε κλινική για να δεις μόνο όσα σε αφορούν.</p>
<div class="box"><b>Σε επείγον μην ψάχνεις: πάρε 166 (ΕΚΑΒ) ή 112.</b> Για δηλητηρίαση: 210 7793777.</div>
<a class="cta hred" href="/nosokomeia/xartis/" style="margin-top:4px">Δες τα στον χάρτη νοσοκομείων</a>
<section id="live" aria-live="polite" data-nosnippet>
${hospToday(vk) || `<p class="muted">Εδώ εμφανίζονται αυτόματα τα νοσοκομεία που εφημερεύουν σήμερα${vk ? ' ' + esc(inName) : ''}, ανά κλινική και ώρα.</p>`}
</section>
${hs.length ? `<h2>Νοσοκομεία με εφημερίες${vk ? ' ' + esc(name) : ''} (${hs.length})</h2>
<ul class="shops">${hs.map((h) => `<li><b>${esc(h.name)}</b>${h.address ? ', ' + esc(h.address) : ''}${[h.phone, h.phone2].filter(Boolean).map((t) => `<span class="sep"></span><a href="tel:${esc(t)}">${esc(phoneFmt(t))}</a>`).join('')}</li>`).join('\n')}</ul>` : ''}
${vk && clinicsOf(vk).length ? `<h2>Εφημερίες ανά κλινική</h2><div class="chips">${clinicsOf(vk).map((c) => `<a href="/nosokomeia/${slug}/${clinicSlug(c)}/">${esc(c)}</a>`).join('')}</div>` : clin.length ? `<h2>Κλινικές που εφημερεύουν</h2><p>${esc(clin.join(', '))}.</p>` : ''}
<h2>Πώς λειτουργούν οι εφημερίες νοσοκομείων</h2>
<p>Κάθε μέρα ορισμένα νοσοκομεία «εφημερεύουν»: δέχονται έκτακτα περιστατικά για συγκεκριμένες κλινικές, συνήθως από τις 08:00 ως τις 08:00 της επόμενης μέρας. Δεν εφημερεύουν όλα για όλες τις ειδικότητες, γι' αυτό διάλεξε την κλινική που χρειάζεσαι. Το πρόγραμμα αλλάζει καμιά φορά, οπότε καλό είναι να τηλεφωνείς. Για κάτι σοβαρό, κάλεσε το <b>166</b>.</p>
${area ? `<p>Χρειάζεσαι και φαρμακείο; Δες τα <a href="/efimeries/${area.slug}/">εφημερεύοντα φαρμακεία ${esc(area.name)}</a>.</p>` : '<p>Χρειάζεσαι φαρμακείο; Δες τα <a href="/">ανοιχτά φαρμακεία κοντά σου</a>.</p>'}
<h2>${vk ? 'Άλλες περιοχές' : 'Περιοχές'}</h2>
<div class="chips">${others}</div>
</main>
${foot}
${HOSPJS}
</body>
</html>
`;
}

// ---- οδηγοί (/odigoi/) ----
// Το συνηθισμένο ωράριο της σημερινής μέρας (ίδιο με την αρχική και τον χάρτη: χειμώνας = όσο ισχύει η χειμερινή ώρα)
function hoursToday() {
  const wd = new Date(TODAY + 'T12:00:00Z').getUTCDay(), hol = HOLS.flatMap((h) => h.days).find((d) => d[0] === TODAY && d[2]);
  const winter = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Athens', hour: '2-digit', hourCycle: 'h23' }).format(Date.parse(TODAY + 'T10:00:00Z')) === '12';
  const txt = hol ? `${hol[1]}, αργία. Ανοιχτά μόνο όσα εφημερεύουν` : wd === 0 ? 'ανοιχτά μόνο όσα εφημερεύουν' : wd === 6 ? 'ανοιχτά όσα έχουν διευρυμένο ωράριο ή εφημερεύουν, τα υπόλοιπα κλειστά' : wd === 1 || wd === 3 ? 'τα περισσότερα ανοιχτά 08:00–14:30. Το απόγευμα όσα έχουν διευρυμένο ωράριο ή εφημερεύουν' : `τα περισσότερα ανοιχτά 08:00–14:00 και ${winter ? '17:00–20:00 ή 20:30' : '17:30–21:00'}`;
  return `<p class="box"><span data-nosnippet><b>Σήμερα, ${dayTag}:</b> ${txt}. <a href="/">Δες ποια είναι ανοιχτά τώρα κοντά σου</a>.</span></p>`;
}
const GUIDES = [
  { slug: 'efimereyon-i-dianyktereyon', title: 'Εφημερεύον, διανυκτερεύον ή διευρυμένο: ποια η διαφορά', head: 'Διανυκτερεύον ή εφημερεύον φαρμακείο: ποια η διαφορά και οι ώρες', desc: 'Τι σημαίνει εφημερεύον, διημερεύον, διανυκτερεύον και διευρυμένο ωράριο, ποιες ώρες είναι ανοιχτό το καθένα και ποιο χρειάζεσαι ανάλογα με την ώρα.', read: 4, src: [['Ωράριο φαρμακείων: άρθρο 257 ν. 4512/2018 (Οδηγός του Πολίτη)', 'https://www.odigostoupoliti.eu/allages-sto-orario-leitourgias-farmakeion/amp/']], body: `
<p class="lead">Αν είναι πριν από τις 21:00, σου κάνει οποιοδήποτε ανοιχτό φαρμακείο. Αν είναι αργά τη νύχτα, χρειάζεσαι ένα που <b>διανυκτερεύει</b>. Όλα τα διανυκτερεύοντα εφημερεύουν, αλλά δεν διανυκτερεύουν όλα τα εφημερεύοντα.</p>
<table class="hours"><thead><tr><th>Λέξη</th><th>Συνηθισμένες ώρες</th><th>Τι είναι</th></tr></thead><tbody>
<tr><td><b>Κανονικό ωράριο</b></td><td>πρωί, και κάποια απογεύματα</td><td>Οι ώρες που δουλεύουν τα περισσότερα. Δες το <a href="/odigoi/orario-farmakeion/">ωράριο ανά μέρα</a></td></tr>
<tr><td><b>Διευρυμένο ωράριο</b></td><td>συχνά 08:00–21:00</td><td>Το φαρμακείο διάλεξε μόνο του να δουλεύει παραπάνω</td></tr>
<tr><td><b>Διημερεύον</b></td><td>08:00–21:00</td><td>Έχει βάρδια την ημέρα</td></tr>
<tr><td><b>Διανυκτερεύον</b></td><td>21:00–08:00</td><td>Έχει βάρδια τη νύχτα</td></tr>
<tr><td><b>Εφημερεύον</b></td><td>και τα δύο παραπάνω</td><td>Η γενική λέξη για όποιο έχει βάρδια</td></tr>
</tbody></table>
<h2>Γιατί μπερδευόμαστε</h2>
<p>Ο νόμος μιλάει για «διημέρευση» και «διανυκτέρευση». Στην καθημερινή γλώσσα τα λέμε και τα δύο «εφημερία». Έτσι, όταν μια λίστα γράφει «εφημερεύει», δεν ξέρεις αν το φαρμακείο κλείνει στις 21:00 ή μένει ανοιχτό ως το πρωί. Κοίτα πάντα την ώρα που κλείνει, όχι μόνο τη λέξη. Γι' αυτό σε κάθε σελίδα περιοχής γράφουμε δίπλα σε κάθε φαρμακείο ως τι ώρα είναι ανοιχτό.</p>
<h2>Στην πράξη οι ώρες διαφέρουν</h2>
<p>Στο πρόγραμμα της 23ης Δεκεμβρίου 2026 που συγκεντρώσαμε από όλη τη χώρα, βρήκαμε βάρδιες 08:00–08:00 (ολόκληρο 24ωρο), 08:00–21:00, 08:00–23:00, 17:00–08:00 και 21:00–08:00. Σε μικρές πόλεις συνηθίζεται ένα φαρμακείο να κάνει όλο το 24ωρο. Σε μεγάλες, άλλα κλείνουν στις 23:00 και λίγα συνεχίζουν ως το πρωί.</p>
<h2>Η εφημερία είναι υποχρέωση, το διευρυμένο επιλογή</h2>
<p>Στις εφημερίες συμμετέχουν όλα τα φαρμακεία με τη σειρά, εκτός από όσα έχουν πάρει απαλλαγή. Το διευρυμένο ωράριο το δηλώνει ο φαρμακοποιός και δεν είναι υποχρεωμένος από τον νόμο να είναι ανοιχτός κάθε ώρα που δήλωσε. Αν λοιπόν έχεις να διαλέξεις ανάμεσα στα δύο αργά το απόγευμα, το εφημερεύον είναι πιο σίγουρο.</p>
<h2>Ποιο χρειάζεσαι τώρα</h2>
<ul><li><b>Καθημερινή, 15:00:</b> διευρυμένο ή εφημερεύον.</li><li><b>Κυριακή, 11:00:</b> εφημερεύον. Δες <a href="/odigoi/anoixta-farmakeia-kyriaki/">τι ισχύει την Κυριακή</a>.</li><li><b>Οποιαδήποτε μέρα, 02:00:</b> διανυκτερεύον. Πρόσεξε την ημερομηνία: στις 02:00 της Τρίτης ισχύει ακόμα η βάρδια που ξεκίνησε το βράδυ της Δευτέρας.</li></ul>
<h2>Τι να περιμένεις τη νύχτα</h2>
<ul><li>Η πόρτα μπορεί να είναι κλειδωμένη. Ψάξε κουδούνι ή παραθυράκι.</li><li>Σε μικρά μέρη ο φαρμακοποιός μπορεί να μην είναι μέσα, και στην πόρτα να υπάρχει τηλέφωνο για να τον καλέσεις.</li><li>Στα κλειστά φαρμακεία υπάρχει πίνακας με όσα έχουν βάρδια. Αν δεν έχεις ίντερνετ, πήγαινε στο κοντινότερο και διάβασέ τον.</li><li>Τηλεφώνησε πριν ξεκινήσεις και ρώτα αν έχουν το φάρμακο. Τη νύχτα δεν μπορούν να το παραγγείλουν.</li></ul>
<div class="box">Σε επείγον μην ψάχνεις φαρμακείο: κάλεσε το <b>166</b> ή το <b>112</b>.</div>` },
  { slug: 'farmakeio-spitiou', title: 'Τι να έχεις στο φαρμακείο του σπιτιού', desc: 'Μια απλή λίστα με τα βασικά που καλό είναι να υπάρχουν σε κάθε σπίτι για μικροτραυματισμούς, πυρετό και πρώτες βοήθειες.', read: 3, body: `
<p class="lead">Τα περισσότερα μικρά προβλήματα συμβαίνουν βράδυ ή Κυριακή, όταν τα φαρμακεία είναι κλειστά. Ένα μικρό κουτί στο σπίτι σε γλιτώνει από τρεχάματα.</p>
<h2>Για πληγές και μικροτραυματισμούς</h2>
<ul><li>Αυτοκόλλητα τσιρότα σε διάφορα μεγέθη</li><li>Αποστειρωμένες γάζες και ταινία στερέωσης (λευκοπλάστης)</li><li>Επίδεσμος</li><li>Αντισηπτικό διάλυμα για τον καθαρισμό πληγών</li><li>Φυσιολογικός ορός (αμπούλες), για ξέπλυμα ματιών και πληγών</li><li>Ψαλιδάκι και τσιμπιδάκι</li></ul>
<h2>Για πυρετό και πόνο</h2>
<ul><li>Ψηφιακό θερμόμετρο</li><li>Ένα παυσίπονο/αντιπυρετικό που σου έχει πει ο γιατρός ή ο φαρμακοποιός ότι σου κάνει, και για τα παιδιά σε μορφή και δόση για παιδιά</li></ul>
<h2>Άλλα χρήσιμα</h2>
<ul><li>Παγοκύστη (στην κατάψυξη) για χτυπήματα</li><li>Γάντια μιας χρήσης</li><li>Μια λίστα με τα φάρμακα που παίρνει κάθε μέλος της οικογένειας και τυχόν αλλεργίες</li><li>Τα τηλέφωνα έκτακτης ανάγκης: <b>166</b> (ΕΚΑΒ), <b>112</b>, <b>210 7793777</b> (Κέντρο Δηλητηριάσεων)</li></ul>
<h2>Πώς να το φυλάς</h2>
<ul><li>Σε δροσερό και ξηρό μέρος, όχι στο μπάνιο, όπου έχει υγρασία.</li><li>Ψηλά, μακριά από παιδιά.</li><li>Κοίτα μία φορά τον χρόνο τις ημερομηνίες λήξης. Τα ληγμένα φάρμακα πήγαινέ τα σε φαρμακείο για ασφαλή απόρριψη, μην τα πετάς στα σκουπίδια.</li></ul>
<div class="box">Αυτή η λίστα είναι γενική και δεν αντικαθιστά τη συμβουλή γιατρού ή φαρμακοποιού. Για το τι φάρμακο και ποια δόση ταιριάζει σε σένα ή στο παιδί σου, ρώτα τον φαρμακοποιό σου.</div>` },
  { slug: 'orario-farmakeion', title: 'Ωράριο φαρμακείων: τι ώρα ανοίγουν και κλείνουν', head: 'Ωράριο φαρμακείων σήμερα: τι ώρα ανοίγουν και κλείνουν', desc: 'Τι ώρα ανοίγουν και κλείνουν τα φαρμακεία κάθε μέρα: πρωί, απόγευμα, Σάββατο και Κυριακή, χειμώνα και καλοκαίρι. Και ποια είναι ανοιχτά το μεσημέρι και το βράδυ.', read: 5, src: [['Ωράριο φαρμακείων: άρθρο 257 ν. 4512/2018 (Οδηγός του Πολίτη)', 'https://www.odigostoupoliti.eu/allages-sto-orario-leitourgias-farmakeion/amp/']], body: `
<p class="lead">Τα φαρμακεία ανοίγουν συνήθως στις 08:00 και κλείνουν το μεσημέρι, στις 14:00 ή 14:30. Στις περισσότερες πόλεις ανοίγουν ξανά το απόγευμα Τρίτη, Πέμπτη και Παρασκευή. Σάββατο ανοίγουν όσα έχουν διευρυμένο ωράριο ή εφημερεύουν, και Κυριακή μόνο όσα εφημερεύουν.</p>
${hoursToday()}
<h2>Ωράριο φαρμακείων ανά μέρα</h2>
<p>Αυτό είναι το πιο συνηθισμένο ωράριο. Χειμερινό ισχύει περίπου από τέλη Οκτωβρίου ως τέλη Μαρτίου.</p>
<table class="hours"><thead><tr><th>Μέρα</th><th>Πρωί</th><th>Απόγευμα, χειμώνας</th><th>Απόγευμα, καλοκαίρι</th></tr></thead><tbody>
<tr><td>Δευτέρα</td><td>08:00–14:30</td><td>κλειστά</td><td>κλειστά</td></tr>
<tr><td>Τρίτη</td><td>08:00–14:00</td><td>17:00–20:30</td><td>17:30–21:00</td></tr>
<tr><td>Τετάρτη</td><td>08:00–14:30</td><td>κλειστά</td><td>κλειστά</td></tr>
<tr><td>Πέμπτη</td><td>08:00–14:00</td><td>17:00–20:30</td><td>17:30–21:00</td></tr>
<tr><td>Παρασκευή</td><td>08:00–14:00</td><td>17:00–20:30</td><td>17:30–21:00</td></tr>
<tr><td>Σάββατο</td><td colspan="3">ανοιχτά όσα έχουν διευρυμένο ωράριο ή εφημερεύουν</td></tr>
<tr><td>Κυριακή και αργίες</td><td colspan="3">ανοιχτά μόνο όσα εφημερεύουν</td></tr>
</tbody></table>
<h2>Το ωράριο αλλάζει από πόλη σε πόλη</h2>
<ul>
<li><b>Αθήνα και Αττική:</b> από τις 3 Νοεμβρίου 2026 ισχύει το χειμερινό, με απόγευμα 17:00–20:00 (<a href="https://fsa.gr/category/kathimerini-leitourgia-farmakeiou/" rel="noopener">Φαρμακευτικός Σύλλογος Αττικής</a>). Δες και τα <a href="/efimeries/athina/">εφημερεύοντα φαρμακεία στην Αθήνα</a>.</li>
<li><b>Θεσσαλονίκη:</b> Τρίτη, Πέμπτη και Παρασκευή το απόγευμα 17:00–21:00. Μέσα στο καλοκαίρι, για λίγες εβδομάδες, συνεχές ωράριο 07:30–15:30 (<a href="https://fsth.gr/" rel="noopener">Φαρμακευτικός Σύλλογος Θεσσαλονίκης</a>). Δες και τα <a href="/efimeries/thessaloniki/">εφημερεύοντα φαρμακεία στη Θεσσαλονίκη</a>.</li>
<li><b>Λάρισα:</b> το απόγευμα ανοίγουν Δευτέρα, Τετάρτη και Παρασκευή, όχι Τρίτη και Πέμπτη. Δες και τα <a href="/efimeries/larisa/">εφημερεύοντα φαρμακεία στη Λάρισα</a>.</li>
</ul>
<p>Για ένα συγκεκριμένο φαρμακείο, το πιο σίγουρο είναι ένα τηλεφώνημα. Τηλέφωνα για κάθε πόλη θα βρεις στις <a href="/efimeries/">εφημερίες ανά περιοχή</a>.</p>
<h2>Γιατί δεν έχουν όλα το ίδιο ωράριο</h2>
<p>Ο νόμος ζητάει από κάθε φαρμακείο να ανοίγει τουλάχιστον <b>40 ώρες την εβδομάδα</b>, από Δευτέρα ως Παρασκευή και μέσα στο διάστημα 08:00–21:00. Το πώς μοιράζονται αυτές οι ώρες το αποφασίζει η Περιφέρεια μαζί με τον τοπικό Φαρμακευτικό Σύλλογο. Γι' αυτό η Λάρισα ανοίγει άλλα απογεύματα από την Αθήνα.</p>
<p>Όποιο φαρμακείο θέλει, μπορεί να δηλώσει ότι θα δουλεύει περισσότερο. Αυτό είναι το <b>διευρυμένο ωράριο</b>. Το πιο συνηθισμένο στα προγράμματα που συγκεντρώνουμε είναι 08:00–21:00 χωρίς διακοπή, αλλά πολλά δηλώνουν μόνο τα απογεύματα, π.χ. 17:00–21:00.</p>
<h2>Τι αλλάζει χειμώνα και καλοκαίρι</h2>
<p>Το πρωινό μένει ίδιο. Αλλάζει το απόγευμα: τον χειμώνα ανοίγουν συνήθως στις 17:00 και το καλοκαίρι στις 17:30, και κλείνουν αργότερα. Η αλλαγή γίνεται κοντά στην αλλαγή της ώρας, όμως την ακριβή μέρα την ανακοινώνει κάθε Σύλλογος, οπότε εκείνες τις εβδομάδες ένα τηλεφώνημα σε γλιτώνει από άσκοπη διαδρομή.</p>
<h2>Τρία παραδείγματα</h2>
<ul>
<li><b>Δευτέρα, 18:00.</b> Στις περισσότερες πόλεις το κανονικό ωράριο τελείωσε στις 14:30. Ψάξε φαρμακείο με διευρυμένο ωράριο ή εφημερία.</li>
<li><b>Πέμπτη, 15:30.</b> Είναι η μεσημεριανή διακοπή. Αν δεν βιάζεσαι, τα περισσότερα ανοίγουν ξανά στις 17:00 ή 17:30.</li>
<li><b>Σάββατο, 22:00.</b> Τα περισσότερα διευρυμένα έχουν κλείσει. Χρειάζεσαι φαρμακείο που <a href="/odigoi/efimereyon-i-dianyktereyon/">διανυκτερεύει</a>.</li>
</ul>
<h2>Ποια φαρμακεία είναι ανοιχτά το μεσημέρι</h2>
<p>Από τις 14:00 ως τις 17:00 ή 17:30 τα περισσότερα κλείνουν. Ανοιχτά μένουν όσα έχουν <b>διευρυμένο ωράριο</b>, δηλαδή δουλεύουν συνεχόμενα από το πρωί ως το βράδυ, και όσα εφημερεύουν εκείνη τη μέρα. Το ίδιο ισχύει για τα απογεύματα Δευτέρας και Τετάρτης.</p>
<h2>Σάββατο, Κυριακή και αργίες</h2>
<p>Το Σάββατο το κανονικό ωράριο δεν ισχύει: ανοίγουν όσα έχουν διευρυμένο ωράριο ή εφημερεύουν (<a href="/odigoi/farmakeia-savvato/">φαρμακεία το Σάββατο</a>). Την <a href="/odigoi/anoixta-farmakeia-kyriaki/">Κυριακή</a> και τις <a href="/efimeries/argies/">γιορτές και αργίες</a> είναι ανοιχτά μόνο όσα εφημερεύουν.</p>
<h2>Το βράδυ και τη νύχτα</h2>
<p>Για να υπάρχει πάντα κάποιο ανοιχτό, ο τοπικός Φαρμακευτικός Σύλλογος ορίζει κάθε μέρα ποια φαρμακεία <b>εφημερεύουν</b>. Σε μεγάλες πόλεις κάποια μένουν ανοιχτά όλη τη νύχτα (<b>διανυκτερεύουν</b>). Σε μικρά μέρη μπορεί να εφημερεύει μόνο ένα για όλη την περιοχή. Περισσότερα στον <a href="/odigos.html">οδηγό εφημεριών</a>.</p>
<h2>Πώς βρίσκεις ποιο είναι ανοιχτό τώρα</h2>
<p>Στην <a href="/">αρχική σελίδα</a> πάτα «Βρες τα πιο κοντινά μου» και βλέπεις αμέσως ποια είναι ανοιχτά αυτή τη στιγμή και ως τι ώρα. Ή διάλεξε την <a href="/efimeries/">περιοχή σου</a> για το σημερινό πρόγραμμα. Επειδή οι εφημερίες αλλάζουν καμιά φορά τελευταία στιγμή, πάρε τηλέφωνο πριν πας.</p>` },
  { slug: 'farmakeio-stis-diakopes', title: 'Φαρμακείο σε διακοπές, νησί ή Κυριακή', desc: 'Πώς βρίσκεις ανοιχτό φαρμακείο όταν είσαι σε άγνωστο μέρος, σε νησί, σε χωριό ή Κυριακή, και τι να έχεις μαζί σου στις διακοπές.', read: 4, src: [['ΕΟΠΥΥ, Εθνικό Σημείο Επαφής: διασυνοριακές συνταγές (αγγλικά)', 'https://eu-healthcare.eopyy.gov.gr/en/medicines-and-medical-devices/cross-border-prescriptions/'],['ΕΟΠΥΥ, Εθνικό Σημείο Επαφής: περίθαλψη με ευρωπαϊκή κάρτα (αγγλικά)', 'https://eu-healthcare.eopyy.gov.gr/en/healthcare-in-greece/accessing-health-services-in-greece-for-eu-citizens/emergency-care-for-ehic-holders/']], body: `
<p class="lead">Σε άγνωστο μέρος δεν ξέρεις πού είναι το φαρμακείο ούτε ποιο εφημερεύει. Λίγα πράγματα που βοηθάνε.</p>
<h2>Βρες το πιο κοντινό ανοιχτό</h2>
<p>Άνοιξε το <a href="/">anoixtafarmakeia.gr</a> και πάτα «Βρες τα πιο κοντινά μου». Βλέπεις τα ανοιχτά φαρμακεία γύρω σου, πόσο μακριά είναι και οδηγίες για να πας. Αν δεν θες να δώσεις τοποθεσία, γράψε το όνομα του χωριού ή της πόλης.</p>
<h2>Νησιά και μικρά χωριά</h2>
<ul><li>Σε μικρά νησιά και χωριά μπορεί να υπάρχει ένα μόνο φαρμακείο, που εφημερεύει σχεδόν συνέχεια, ή να εφημερεύει φαρμακείο σε διπλανό χωριό.</li><li>Η εφημερία τη νύχτα συχνά σημαίνει ότι χτυπάς κουδούνι ή τηλεφωνείς στο νούμερο που γράφει η πόρτα.</li><li>Το κοντινότερο Κέντρο Υγείας μπορεί να σε βοηθήσει και με φάρμακα σε επείγον.</li></ul>
<h2>Δημοφιλείς προορισμοί</h2>
<p>Εφημερεύοντα φαρμακεία σε: <a href="/efimeries/rodos/">Ρόδο</a>, <a href="/efimeries/kos/">Κω</a>, <a href="/efimeries/kerkyra/">Κέρκυρα</a>, <a href="/efimeries/zakynthos/">Ζάκυνθο</a>, <a href="/efimeries/argostoli/">Κεφαλονιά</a>, <a href="/efimeries/leykada/">Λευκάδα</a>, <a href="/efimeries/thira/">Σαντορίνη</a>, <a href="/efimeries/naksos/">Νάξο</a>, <a href="/efimeries/paros/">Πάρο</a>, <a href="/efimeries/skiathos/">Σκιάθο</a>, <a href="/efimeries/irakleio/">Ηράκλειο</a>, <a href="/efimeries/xania/">Χανιά</a>, <a href="/efimeries/rethymno/">Ρέθυμνο</a>.</p>
<h2>Κυριακές και αργίες</h2>
<p>Τις Κυριακές και τις αργίες είναι ανοιχτά μόνο όσα εφημερεύουν. Στην <a href="/efimeries/">σελίδα της περιοχής σου</a> βλέπεις ποια εφημερεύουν σήμερα.</p>
<h2>Σου τελείωσε το φάρμακο μακριά από το σπίτι</h2>
<ol><li>Αν έχεις ενεργή <a href="/odigoi/ayli-syntagi/">άυλη συνταγή</a>, την εκτελείς σε οποιοδήποτε φαρμακείο της χώρας, όχι μόνο στη γειτονιά σου.</li><li>Αν δεν έχεις, τηλεφώνησε στον γιατρό σου. Για αγωγή που παίρνεις σταθερά μπορεί να σου γράψει συνταγή και να έρθει με μήνυμα στο κινητό.</li><li>Αν δεν τον βρίσκεις, πήγαινε στο κοντινότερο Κέντρο Υγείας με το κουτί του φαρμάκου.</li></ol>
<p>Σε μικρό νησί το φαρμακείο μπορεί να περιμένει το πλοίο για να φέρει κάτι σπάνιο. Μη φτάσεις στο τελευταίο χάπι.</p>
<h2>Συνταγή από άλλη χώρα της Ευρώπης</h2>
<p>Μια συνταγή από χώρα της ΕΕ ισχύει στην Ελλάδα, αρκεί να γράφει ολόκληρο το όνομα και την ημερομηνία γέννησης του ασθενή, την ημερομηνία έκδοσης, τα στοιχεία και την υπογραφή του γιατρού, και το φάρμακο με την κοινή (όχι εμπορική) ονομασία, μορφή, ποσότητα και δόση. Να την έχεις <b>τυπωμένη</b>: ηλεκτρονικά η Ελλάδα ανταλλάσσει συνταγές μόνο με λίγες χώρες. Πληρώνεις στο φαρμακείο, κρατάς την απόδειξη και ρωτάς το ταμείο σου για επιστροφή.</p>
<h2>Φιλοξενείς κάποιον από το εξωτερικό;</h2>
<p>Όποιος έχει Ευρωπαϊκή Κάρτα Ασφάλισης Ασθένειας (ΕΚΑΑ) περιθάλπεται στα δημόσια νοσοκομεία και τα Κέντρα Υγείας δείχνοντας την κάρτα και ταυτότητα ή διαβατήριο. Στείλε του τον <a href="/en/guide/">αγγλικό οδηγό</a> μας.</p>
<h2>Τι να έχεις μαζί σου</h2>
<ul><li>Αρκετή ποσότητα από τα φάρμακα που παίρνεις κάθε μέρα, και τη συνταγή τους</li><li>Αντηλιακό, τσιρότα, ένα παυσίπονο που σου κάνει</li><li>Τα τηλέφωνα: <b>166</b> (ΕΚΑΒ) και <b>112</b>, που δουλεύει σε όλη την Ευρώπη</li></ul>
<div class="box">Σε επείγον μην ψάχνεις φαρμακείο: πάρε <b>166</b> ή <b>112</b>.</div>` },
  { slug: 'anoixta-farmakeia-kyriaki', title: 'Ανοιχτά φαρμακεία Κυριακή: ποια εφημερεύουν', head: 'Ανοιχτά φαρμακεία Κυριακή σήμερα: ποια εφημερεύουν κοντά σου', desc: 'Την Κυριακή είναι ανοιχτά μόνο τα φαρμακεία που εφημερεύουν. Πώς βρίσκεις ποιο είναι ανοιχτό τώρα κοντά σου, ως τι ώρα, και τι κάνεις αν δεν βρεις.', read: 2, body: `
<p class="lead">Την Κυριακή τα περισσότερα φαρμακεία είναι κλειστά. Ανοιχτά είναι μόνο όσα <b>εφημερεύουν</b>, και κάποια από αυτά μένουν ανοιχτά όλη τη νύχτα.</p>
${hoursToday()}
<h2>Πώς βρίσκεις ανοιχτό φαρμακείο την Κυριακή</h2>
<ol><li>Άνοιξε την <a href="/">αρχική σελίδα</a> και πάτα «Βρες τα πιο κοντινά μου». Βλέπεις αμέσως ποια είναι ανοιχτά αυτή τη στιγμή, πόσο μακριά και ως τι ώρα.</li><li>Ή διάλεξε την <a href="/efimeries/">περιοχή σου</a> για να δεις όλο το σημερινό πρόγραμμα, με διευθύνσεις και τηλέφωνα.</li><li>Πάρε ένα τηλέφωνο πριν πας. Οι εφημερίες αλλάζουν καμιά φορά τελευταία στιγμή.</li></ol>
<h2>Τι ώρα είναι ανοιχτά</h2>
<p>Κάθε πόλη έχει το δικό της πρόγραμμα, που το ορίζει ο Φαρμακευτικός Σύλλογος. Συνήθως:</p>
<ul><li><b>Εφημερία ημέρας:</b> ανοιχτό από το πρωί ως το βράδυ, π.χ. 08:00–21:00.</li><li><b>Διανυκτέρευση:</b> ανοιχτό και μετά τα μεσάνυχτα, συχνά ως τις 08:00 της Δευτέρας.</li></ul>
<p>Στη σελίδα κάθε περιοχής γράφει για κάθε φαρμακείο ως τι ώρα είναι ανοιχτό σήμερα.</p>
<h2>Στις μεγάλες πόλεις</h2>
<p>Δες τις σημερινές εφημερίες: <a href="/efimeries/athina/">Αθήνα</a>, <a href="/efimeries/thessaloniki/">Θεσσαλονίκη</a>, <a href="/efimeries/patra/">Πάτρα</a>, <a href="/efimeries/irakleio/">Ηράκλειο</a>, <a href="/efimeries/larisa/">Λάρισα</a>, <a href="/efimeries/ioannina/">Ιωάννινα</a>.</p>
<h2>Σε χωριό ή νησί</h2>
<p>Σε μικρά μέρη μπορεί να εφημερεύει ένα μόνο φαρμακείο για όλη την περιοχή, ή ένα στο διπλανό χωριό. Η σελίδα κάθε περιοχής σου δείχνει και τα πιο κοντινά ανοιχτά σε γειτονικές περιοχές, με απόσταση. Τη νύχτα, σε κάποια φαρμακεία χτυπάς κουδούνι ή καλείς το τηλέφωνο που γράφει η πόρτα.</p>
<h2>Αν δεν βρεις ανοιχτό</h2>
<ul><li>Για κάτι που δεν περιμένει, πήγαινε σε <a href="/nosokomeia/">νοσοκομείο που εφημερεύει</a> ή σε Κέντρο Υγείας.</li><li>Σε επείγον μην ψάχνεις φαρμακείο: κάλεσε το <b>166</b> ή το <b>112</b>.</li></ul>
<p>Τα ίδια ισχύουν και στις <a href="/efimeries/argies/">γιορτές και αργίες</a>. Για τις άλλες μέρες δες το <a href="/odigoi/orario-farmakeion/">ωράριο φαρμακείων</a>.</p>` },
  { slug: 'farmakeia-savvato', title: 'Φαρμακεία Σάββατο: ποια είναι ανοιχτά', head: 'Ανοιχτά φαρμακεία Σάββατο: πρωί, απόγευμα και βράδυ', desc: 'Το Σάββατο δεν ισχύει το κανονικό ωράριο: ανοιχτά είναι όσα φαρμακεία έχουν διευρυμένο ωράριο ή εφημερεύουν. Πώς βρίσκεις ποιο είναι ανοιχτό τώρα κοντά σου.', read: 2, body: `
<p class="lead">Το Σάββατο τα φαρμακεία δεν ανοίγουν όλα όπως τις καθημερινές. Ανοιχτά είναι όσα έχουν <b>διευρυμένο ωράριο</b> ή <b>εφημερεύουν</b> εκείνη τη μέρα.</p>
${hoursToday()}
<h2>Ποια είναι ανοιχτά το Σάββατο</h2>
<ul><li><b>Διευρυμένο ωράριο:</b> φαρμακεία που έχουν επιλέξει να δουλεύουν περισσότερες ώρες, συχνά και το Σάββατο το πρωί ή όλη μέρα.</li><li><b>Εφημερία:</b> φαρμακεία που ορίζει ο Φαρμακευτικός Σύλλογος να μένουν ανοιχτά, και το βράδυ ή όλη τη νύχτα.</li></ul>
<p>Τα υπόλοιπα είναι συνήθως κλειστά, εκτός από λίγες μέρες τον χρόνο, π.χ. πριν από γιορτές.</p>
<h2>Πώς βρίσκεις ανοιχτό φαρμακείο</h2>
<ol><li>Στην <a href="/">αρχική σελίδα</a> πάτα «Βρες τα πιο κοντινά μου» για να δεις ποια είναι ανοιχτά τώρα κοντά σου και ως τι ώρα.</li><li>Ή διάλεξε την <a href="/efimeries/">περιοχή σου</a>: εκεί φαίνονται χωριστά όσα εφημερεύουν και όσα έχουν διευρυμένο ωράριο σήμερα.</li><li>Πάρε τηλέφωνο πριν πας.</li></ol>
<h2>Το απόγευμα και το βράδυ</h2>
<p>Μετά το μεσημέρι του Σαββάτου μένουν ανοιχτά κυρίως όσα εφημερεύουν. Αν το χρειάζεσαι αργά, κοίτα ποιο <b>διανυκτερεύει</b>, δηλαδή μένει ανοιχτό και μετά τα μεσάνυχτα.</p>
<h2>Στις μεγάλες πόλεις</h2>
<p>Δες τις σημερινές εφημερίες: <a href="/efimeries/athina/">Αθήνα</a>, <a href="/efimeries/thessaloniki/">Θεσσαλονίκη</a>, <a href="/efimeries/patra/">Πάτρα</a>, <a href="/efimeries/irakleio/">Ηράκλειο</a>, <a href="/efimeries/larisa/">Λάρισα</a>, <a href="/efimeries/ioannina/">Ιωάννινα</a>.</p>
<p>Για την Κυριακή δες <a href="/odigoi/anoixta-farmakeia-kyriaki/">ανοιχτά φαρμακεία Κυριακή</a>, και για όλη την εβδομάδα το <a href="/odigoi/orario-farmakeion/">ωράριο φαρμακείων</a>.</p>` },
  { slug: 'efimeria-nosokomeion', title: 'Εφημερεύοντα νοσοκομεία: πώς βρίσκεις το σωστό', desc: 'Τι σημαίνει γενική εφημερία και εφημερία κλινικής, πώς βρίσκεις ποιο νοσοκομείο εφημερεύει σήμερα για το πρόβλημά σου και τι να έχεις μαζί σου.', read: 5, src: [['Υπουργείο Υγείας, εγκύκλιος Γ2α/οικ. 26010/4-6-2026 για τα απογευματινά ιατρεία', 'https://www.taxheaven.gr/circulars/53598/g2a-oik-26010-04-06-2026']], body: `
<p class="lead">Τα νοσοκομεία, όπως και τα φαρμακεία, εφημερεύουν με σειρά. Αν πας σε νοσοκομείο που δεν εφημερεύει για αυτό που έχεις, μπορεί να σε στείλουν σε άλλο και να χάσεις χρόνο.</p>
<h2>Τι σημαίνει «εφημερεύει»</h2>
<p>Ένα νοσοκομείο που εφημερεύει δέχεται εκείνη τη μέρα τα επείγοντα περιστατικά της περιοχής του. Η εφημερία κρατάει συνήθως ένα εικοσιτετράωρο, από τις 08:00 το πρωί ως τις 08:00 της επόμενης μέρας.</p>
<p>Σε μεγάλες πόλεις, όπως η Αθήνα και η Θεσσαλονίκη, τα νοσοκομεία μοιράζονται τις μέρες: σήμερα εφημερεύουν κάποια, αύριο άλλα. Σε πόλεις με ένα μεγάλο νοσοκομείο, αυτό συνήθως εφημερεύει κάθε μέρα.</p>
<h2>Γενική εφημερία ή εφημερία κλινικής</h2>
<ul><li><b>Γενική εφημερία:</b> το νοσοκομείο δέχεται σχεδόν κάθε επείγον περιστατικό.</li><li><b>Εφημερία κλινικής:</b> το νοσοκομείο εφημερεύει μόνο για κάποιες ειδικότητες, π.χ. Ορθοπαιδική, Παιδιατρική ή Καρδιολογική. Για κάτι άλλο πρέπει να πας σε άλλο νοσοκομείο.</li></ul>
<p>Γι' αυτό, στη σελίδα των <a href="/nosokomeia/">εφημερευόντων νοσοκομείων</a> μπορείς να διαλέξεις κλινική και να δεις μόνο όσα σε αφορούν, με διεύθυνση, τηλέφωνο και ώρες. Υπάρχει και <a href="/nosokomeia/xartis/">χάρτης νοσοκομείων</a> για να δεις ποιο είναι πιο κοντά σου.</p>
<h2>Πότε δεν ψάχνεις, αλλά καλείς</h2>
<p>Αν κάποιος έχει πόνο στο στήθος, δυσκολεύεται να αναπνεύσει, λιποθύμησε ή χτύπησε σοβαρά, μην ψάχνεις νοσοκομείο. Κάλεσε το <b>166</b> (ΕΚΑΒ) ή το <b>112</b>. Το ασθενοφόρο ξέρει ποιο νοσοκομείο εφημερεύει και θα πάει εκεί.</p>
<h2>Στο Τμήμα Επειγόντων (ΤΕΠ)</h2>
<ul><li>Στα επείγοντα δεν εξυπηρετείσαι με τη σειρά που ήρθες, αλλά ανάλογα με το πόσο σοβαρό είναι το πρόβλημα. Αν περιμένεις πολύ, συνήθως σημαίνει ότι υπάρχουν πιο σοβαρά περιστατικά.</li><li>Για κάτι ελαφρύ (π.χ. συνάχι, ένα μικρό κόψιμο) πιο γρήγορα θα εξυπηρετηθείς από τον γιατρό σου, από ένα Κέντρο Υγείας ή ρωτώντας σε ένα <a href="/">ανοιχτό φαρμακείο</a>.</li></ul>
<h2>Νοσοκομείο, Κέντρο Υγείας, φαρμακείο ή 166;</h2>
<table class="hours"><thead><tr><th>Πού</th><th>Για τι</th></tr></thead><tbody>
<tr><td><b>166 ή 112</b></td><td>Κίνδυνος για τη ζωή ή όταν ο άνθρωπος δεν πρέπει να μετακινηθεί μόνος του</td></tr>
<tr><td><b>Νοσοκομείο που εφημερεύει</b></td><td>Κάτι ξαφνικό και σοβαρό που δεν μπορεί να περιμένει ως αύριο, π.χ. πιθανό κάταγμα</td></tr>
<tr><td><b>Κέντρο Υγείας</b></td><td>Κάτι που θέλει γιατρό σήμερα αλλά δεν είναι βαρύ. Κάποια δουλεύουν όλο το 24ωρο, άλλα όχι: πάρε τηλέφωνο</td></tr>
<tr><td><b>Ανοιχτό φαρμακείο</b></td><td>Συμβουλή για κάτι ελαφρύ ή ένα φάρμακο που τελείωσε</td></tr>
</tbody></table>
<p>Ο πίνακας είναι γενικός. Αν δεν είσαι σίγουρος πόσο σοβαρό είναι, διάλεξε την πιο ασφαλή επιλογή και κάλεσε το 166 ή το 112.</p>
<h2>Αν δεν είναι επείγον: ραντεβού</h2>
<p>Για εξέταση που μπορεί να προγραμματιστεί, κλείνεις ραντεβού δωρεάν στο <b>1566</b>, στο <a href="https://www.finddoctors.gov.gr" rel="noopener">finddoctors.gov.gr</a> ή από την εφαρμογή MyHealth. Από την 1η Ιουλίου 2026 εκεί βρίσκεις και τα <b>απογευματινά ιατρεία</b> των δημόσιων νοσοκομείων, δηλαδή ραντεβού με γιατρό του νοσοκομείου μετά το πρωινό ωράριο. Δωρεάν είναι το κλείσιμο του ραντεβού. Για το κόστος της ίδιας της επίσκεψης ρώτα πριν το επιβεβαιώσεις.</p>
<h2>Τι να έχεις μαζί σου</h2>
<ul><li>Ταυτότητα και ΑΜΚΑ</li><li>Μια λίστα με τα φάρμακα που παίρνεις και τυχόν αλλεργίες</li><li>Πρόσφατες εξετάσεις, αν έχουν σχέση με το πρόβλημα</li><li>Κινητό με μπαταρία (και φορτιστή, αν προλαβαίνεις)</li></ul>
<div class="box">Οι εφημερίες αλλάζουν καμιά φορά. Αν δεν είναι επείγον, πάρε ένα τηλέφωνο στο νοσοκομείο πριν πας. Σε επείγον: <b>166</b> ή <b>112</b>.</div>` },
  { slug: 'ayli-syntagi', title: 'Άυλη συνταγή: πώς παίρνεις τα φάρμακά σου με SMS', desc: 'Πώς λειτουργεί η άυλη (ηλεκτρονική) συνταγή, πώς την ενεργοποιείς στο gov.gr και τι κάνεις στο φαρμακείο αν έχασες το SMS.', read: 5, src: [['Άυλη συνταγογράφηση, gov.gr', 'https://www.gov.gr/ipiresies/ugeia-kai-pronoia/phakelos-ugeias/aule-suntagographese'],['ΕΟΠΥΥ, Εθνικό Σημείο Επαφής: περίθαλψη με ευρωπαϊκή κάρτα (αγγλικά)', 'https://eu-healthcare.eopyy.gov.gr/en/healthcare-in-greece/accessing-health-services-in-greece-for-eu-citizens/emergency-care-for-ehic-holders/'],['ΗΔΙΚΑ, ερωτήσεις και απαντήσεις για την άυλη συνταγή', 'https://forin.gr/files/84115?inline=1']], body: `
<p class="lead">Με την άυλη συνταγή δεν χρειάζεσαι χαρτί. Ο γιατρός γράφει τα φάρμακα και εσύ παίρνεις ένα SMS ή email με τον αριθμό της συνταγής. Με αυτόν τον αριθμό τα παίρνεις από οποιοδήποτε φαρμακείο.</p>
<h2>Πώς την ενεργοποιείς (μία φορά)</h2>
<ol><li>Μπες στην υπηρεσία <a href="https://www.gov.gr/ipiresies/ugeia-kai-pronoia/phakelos-ugeias/aule-suntagographese" rel="noopener">Άυλη συνταγογράφηση στο gov.gr</a> με τους κωδικούς σου του Taxisnet.</li><li>Δήλωσε τον αριθμό του κινητού σου ή το email σου.</li><li>Θα σου έρθει ένας κωδικός για να επιβεβαιώσεις ότι είναι δικό σου. Γράψ' τον και τέλος.</li></ol>
<p>Από εκεί και πέρα, κάθε συνταγή που γράφει ο γιατρός σου έρχεται αυτόματα στο κινητό ή στο email σου.</p>
<h2>Στο φαρμακείο</h2>
<ul><li>Δείξε στον φαρμακοποιό το SMS ή το email με τον αριθμό της συνταγής (barcode). Αυτό είναι όλο.</li><li><b>Έχασες το SMS;</b> Ο φαρμακοποιός μπορεί να βρει τη συνταγή με τον ΑΜΚΑ σου. Τότε θα σου έρθει στο κινητό ένας κωδικός επιβεβαίωσης, που πρέπει να του πεις. Γι' αυτό έχε μαζί σου το κινητό.</li><li>Όταν εκτελεστεί η συνταγή, σου έρχεται μήνυμα ότι εκτελέστηκε.</li></ul>
<h2>Συχνές ερωτήσεις</h2>
<h3>Ισχύει και σε εφημερεύον φαρμακείο;</h3>
<p>Ναι. Την άυλη συνταγή την εκτελεί οποιοδήποτε φαρμακείο, και το βράδυ ή την Κυριακή σε όσα εφημερεύουν. Βρες το πιο κοντινό <a href="/">ανοιχτό φαρμακείο</a>.</p>
<h3>Μπορεί να πάει κάποιος άλλος για μένα;</h3>
<p>Συνήθως ναι, αν έχει τον αριθμό της συνταγής από το SMS. Αν θα πρέπει να βρει τη συνταγή με τον ΑΜΚΑ, θα χρειαστεί και ο κωδικός που θα έρθει στο δικό σου κινητό.</p>
<h3>Μπορώ να τη σταματήσω;</h3>
<p>Ναι, όποτε θέλεις. Μπαίνεις στην ίδια υπηρεσία με τους κωδικούς Taxisnet και βγάζεις την επιλογή της άυλης συνταγογράφησης. Από εκεί και πέρα παίρνεις ξανά χαρτί.</p>
<h3>Δεν έχω ΑΜΚΑ. Μπορώ να γραφτώ;</h3>
<p>Σύμφωνα με τις οδηγίες της υπηρεσίας, όχι. Ζήτα από τον γιατρό τυπωμένη συνταγή.</p>
<h2>Μέχρι πότε ισχύει μια συνταγή</h2>
<p>Οι περισσότερες συνταγές εκτελούνται μέσα σε <b>5 εργάσιμες ημέρες</b>. Κάποιες, όπως για αντιβιοτικά, μπορεί να έχουν μικρότερη προθεσμία. Η ημερομηνία που μετράει είναι αυτή που γράφει η δική σου: στην άυλη έρχεται μέσα στο μήνυμα και στην τυπωμένη είναι πάνω δεξιά. Αν περάσει, η συνταγή ακυρώνεται μόνη της και χρειάζεσαι καινούρια από τον γιατρό.</p>
<p><b>Παράδειγμα:</b> αν ο γιατρός την έγραψε παραμονή αργίας, οι μέρες που τα πάντα είναι κλειστά δεν είναι εργάσιμες. Παρ' όλα αυτά, μην το αφήνεις για την τελευταία μέρα: αν το φάρμακο δεν υπάρχει, το φαρμακείο θέλει χρόνο για να το φέρει.</p>
<h2>Τι πληρώνεις</h2>
<ul><li>Η συμμετοχή του ασφαλισμένου είναι συνήθως <b>25%</b>. Για ορισμένες χρόνιες παθήσεις είναι 10% ή μηδενική.</li><li>Υπάρχει και <b>1 ευρώ</b> για κάθε συνταγή που εκτελείται.</li><li>Αν διαλέξεις ακριβότερο φάρμακο από αυτό που αποζημιώνει το ταμείο, πληρώνεις και μέρος της διαφοράς. Ρώτα πρώτα αν υπάρχει γενόσημο.</li></ul>
<p>Υπάρχουν εξαιρέσεις, οπότε το ακριβές ποσό θα σου το πει ο φαρμακοποιός πριν πληρώσεις.</p>
<h2>Αν κάτι δεν πάει καλά</h2>
<ul><li><b>Δεν ήρθε μήνυμα:</b> έλεγξε στο gov.gr ότι το κινητό σου είναι σωστό και ζήτα από τον γιατρό να επιβεβαιώσει ότι η συνταγή καταχωρίστηκε.</li><li><b>Άλλαξες αριθμό:</b> δήλωσε τον καινούριο πριν ζητήσεις συνταγή, αλλιώς το μήνυμα πάει στον παλιό.</li><li><b>Έχεις μόνο τη φωτογραφία του κουτιού:</b> βοηθάει τον φαρμακοποιό να καταλάβει ποιο φάρμακο παίρνεις, αλλά δεν αντικαθιστά τη συνταγή.</li></ul>
<div class="box">Ο οδηγός αυτός εξηγεί απλά τη διαδικασία. Για τα στοιχεία της δικής σου συνταγής ρώτα τον γιατρό ή τον φαρμακοποιό σου.</div>` },
  { slug: 'tilefona-ektaktis-anagkis', title: 'Τηλέφωνα έκτακτης ανάγκης στην Ελλάδα', desc: 'Όλα τα σημαντικά τηλέφωνα σε ένα μέρος: ΕΚΑΒ 166, 112, Αστυνομία, Πυροσβεστική, Λιμενικό, Κέντρο Δηλητηριάσεων, γραμμές για παιδιά και γυναίκες.', read: 2, body: `
<p class="lead">Σε μια δύσκολη στιγμή δεν θυμάσαι νούμερα. Αποθήκευσε αυτά στο κινητό σου ή κράτα αυτή τη σελίδα.</p>
<table class="hours"><thead><tr><th>Τηλέφωνο</th><th>Για τι</th></tr></thead><tbody>
<tr><td><b>112</b></td><td>Ευρωπαϊκός αριθμός έκτακτης ανάγκης. Σε συνδέει με Αστυνομία, Πυροσβεστική, ΕΚΑΒ και Λιμενικό.</td></tr>
<tr><td><b>166</b></td><td>ΕΚΑΒ, ασθενοφόρο</td></tr>
<tr><td><b>100</b></td><td>Αστυνομία</td></tr>
<tr><td><b>199</b></td><td>Πυροσβεστική</td></tr>
<tr><td><b>108</b></td><td>Λιμενικό Σώμα</td></tr>
<tr><td><b>210&nbsp;7793777</b></td><td>Κέντρο Δηλητηριάσεων (αν κάποιος ήπιε ή κατάπιε κάτι επικίνδυνο)</td></tr>
<tr><td><b>1056</b></td><td>Εθνική Τηλεφωνική Γραμμή SOS για παιδιά</td></tr>
<tr><td><b>116111</b></td><td>Γραμμή υποστήριξης για παιδιά και εφήβους</td></tr>
<tr><td><b>116000</b></td><td>Γραμμή για εξαφανισμένα παιδιά</td></tr>
<tr><td><b>15900</b></td><td>Γραμμή SOS για τη βία κατά των γυναικών</td></tr>
</tbody></table>
<h2>Το 112</h2>
<ul><li>Λειτουργεί όλο το εικοσιτετράωρο, δωρεάν, σε όλη την Ελλάδα και την Ευρώπη.</li><li>Μπορείς να το καλέσεις και από κινητό χωρίς κάρτα SIM.</li><li>Μπορείς να στείλεις και SMS στο 112, αν δεν μπορείς να μιλήσεις.</li></ul>
<h2>Τι να πεις όταν καλείς</h2>
<ol><li><b>Πού είσαι</b>: διεύθυνση, χωριό, ή κάτι που φαίνεται κοντά σου.</li><li><b>Τι έγινε</b> και πόσοι χρειάζονται βοήθεια.</li><li><b>Ένα τηλέφωνο</b> για να σε ξαναπάρουν.</li><li>Μην κλείσεις πρώτος. Άκου τι σου λένε να κάνεις μέχρι να έρθει βοήθεια.</li></ol>
<h2>Όταν δεν είναι επείγον</h2>
<p>Για κάτι που μπορεί να περιμένει, π.χ. πυρετό το βράδυ ή ένα φάρμακο που τελείωσε, βρες ένα <a href="/">ανοιχτό φαρμακείο</a> ή ένα <a href="/nosokomeia/">εφημερεύον νοσοκομείο</a> για την ειδικότητα που χρειάζεσαι.</p>` },
  { slug: 'lixmena-farmaka', title: 'Ληγμένα φάρμακα: πώς τα καταλαβαίνεις και πού τα πετάς', desc: 'Πώς διαβάζεις την ημερομηνία λήξης, ποια φάρμακα λήγουν πιο γρήγορα όταν ανοιχτούν και γιατί τα ληγμένα πάνε στον κάδο του φαρμακείου.', read: 4, src: [['Το Βήμα, μέσω oenet.gr: το πρόγραμμα συλλογής οικιακών φαρμάκων του ΙΦΕΤ', 'https://www.oenet.gr/τελευταία-νέα/φάρμακα/item/23577-διακόσιοι-σαράντα-τόνοι-ξεχασμένα-φάρμακα'], ['iefimerida: τι ισχύει για τα ληγμένα φάρμακα', 'https://www.iefimerida.gr/ellada/poy-kataligoyn-ligmena-farmaka-stin-ellada']], body: `
<p class="lead">Σχεδόν σε κάθε σπίτι υπάρχει ένα συρτάρι με παλιά φάρμακα. Δες πώς ξεχωρίζεις τι κρατάς και τι πετάς, και πού.</p>
<h2>Πώς διαβάζεις την ημερομηνία λήξης</h2>
<ul><li>Τη βρίσκεις στο κουτί και στο ταμπλετάκι, συνήθως με τα γράμματα <b>EXP</b> ή «Λήξη», π.χ. <b>EXP 05/2027</b>.</li><li>Όταν γράφει μόνο μήνα και χρονιά, το φάρμακο ισχύει ως το τέλος εκείνου του μήνα.</li></ul>
<h2>Προσοχή στα ανοιγμένα</h2>
<p>Κάποια φάρμακα κρατάνε πολύ λιγότερο <b>από τη στιγμή που θα τα ανοίξεις</b>, ακόμα κι αν η ημερομηνία στο κουτί είναι μακριά. Συνηθισμένα παραδείγματα είναι οι σταγόνες για τα μάτια, τα σιρόπια και τα αντιβιοτικά σε σκόνη που ετοιμάζονται με νερό. Το φύλλο οδηγιών γράφει για πόσο ισχύουν μετά το άνοιγμα. Γράψε στο κουτί την ημερομηνία που το άνοιξες.</p>
<h2>Μην τα πετάς στα σκουπίδια ή στον νεροχύτη</h2>
<p>Τα φάρμακα που καταλήγουν στα σκουπίδια ή στην αποχέτευση μολύνουν το νερό και το χώμα. Στην Ελλάδα, πολλά φαρμακεία έχουν <b>ειδικό κάδο για ληγμένα φάρμακα</b>. Τα φάρμακα που μαζεύονται εκεί πάνε για ασφαλή καταστροφή. Ρώτα στο φαρμακείο της γειτονιάς σου.</p>
<ul><li>Το χαρτόνι του κουτιού και το φύλλο οδηγιών μπορούν να πάνε στην ανακύκλωση χαρτιού. Στον κάδο του φαρμακείου βάλε το φάρμακο.</li><li>Βελόνες και σύριγγες μην τις βάζεις στον κάδο φαρμάκων. Ρώτα τον φαρμακοποιό πού να τις δώσεις.</li></ul>
<h2>Βήμα βήμα: πώς τα δίνεις στο φαρμακείο</h2>
<ol><li>Μάζεψε τα φάρμακα σε μια σακούλα. Βγάλε χωριστά τα χαρτόκουτα και τα φύλλα οδηγιών.</li><li>Άφησε χάπια και κάψουλες στο ταμπλετάκι τους και κλείσε καλά τα μπουκάλια.</li><li>Σβήσε ή κόψε όποια ετικέτα γράφει το όνομά σου.</li><li>Τηλεφώνησε στο φαρμακείο και ρώτα αν έχει κάδο και αν χωράει. Αν έχεις πολλά, πήγαινε ώρα που δεν έχει κόσμο.</li></ol>
<p>Οι κάδοι μπήκαν στα φαρμακεία το 2012, με πρόγραμμα του Ινστιτούτου Φαρμακευτικής Έρευνας και Τεχνολογίας (ΙΦΕΤ) υπό την εποπτεία του ΕΟΦ. Είναι μόνο για φάρμακα του σπιτιού.</p>
<h2>Δεν έληξαν, αλλά δεν τα χρειάζεσαι</h2>
<p>Κάποια κοινωνικά φαρμακεία δήμων και οργανώσεων δέχονται φάρμακα που δεν έχουν λήξει, για ανθρώπους που δεν μπορούν να τα αγοράσουν. Τηλεφώνησε πρώτα: το καθένα έχει δικούς του κανόνες για το πόσος χρόνος πρέπει να μένει ως τη λήξη και αν παίρνει ανοιγμένα κουτιά. Μη δίνεις ο ίδιος συνταγογραφούμενο φάρμακο σε γνωστό σου, ακόμα κι αν έχει τα ίδια συμπτώματα.</p>
<h2>Συνηθισμένα λάθη</h2>
<ul><li><b>«Το ρίχνω στην τουαλέτα για να μην το βρει παιδί».</b> Καταλήγει στο νερό. Κλείδωσέ το ψηλά ως την επόμενη φορά που θα περάσεις από φαρμακείο.</li><li><b>«Έληξε τον προηγούμενο μήνα, δεν πειράζει».</b> Μετά τη λήξη κανείς δεν εγγυάται ότι δουλεύει όπως πρέπει. Σε φάρμακο που παίρνεις για κάτι σοβαρό, αυτό μετράει πολύ.</li><li><b>«Το κρατάω στο μπάνιο».</b> Η υγρασία και η ζέστη χαλάνε τα φάρμακα πριν από την ημερομηνία που γράφουν.</li></ul>
<h2>Μια φορά τον χρόνο, ένα ξεσκαρτάρισμα</h2>
<p>Διάλεξε μια μέρα, π.χ. την αλλαγή της ώρας, και κοίτα όλα τα φάρμακα του σπιτιού. Πέτα όσα έληξαν και γράψε τι λείπει. Δες και τι καλό είναι να έχεις στο <a href="/odigoi/farmakeio-spitiou/">φαρμακείο του σπιτιού</a>.</p>
<div class="box">Μην παίρνεις ληγμένο φάρμακο, ούτε φάρμακο που άλλαξε χρώμα, μυρωδιά ή όψη. Αν δεν είσαι σίγουρος, ρώτα τον φαρμακοποιό.</div>` },
  { slug: 'ti-rotas-ston-farmakopoio', title: 'Τι μπορείς να ρωτήσεις και να κάνεις στο φαρμακείο', desc: 'Ο φαρμακοποιός δεν δίνει μόνο φάρμακα: συμβουλή για ελαφριά προβλήματα, πώς παίρνεις ένα φάρμακο, γενόσημα, εμβόλιο γρίπης και παραγγελίες.', read: 3, body: `
<p class="lead">Το φαρμακείο είναι συχνά ο πιο κοντινός άνθρωπος υγείας που βρίσκεις ανοιχτό, και δεν χρειάζεται ραντεβού. Δες τι μπορείς να του ζητήσεις.</p>
<h2>Συμβουλή για κάτι ελαφρύ</h2>
<p>Για ένα κρυολόγημα, ένα τσίμπημα, ένα μικρό κάψιμο ή μια στομαχική διαταραχή, ο φαρμακοποιός μπορεί να σου πει τι βοηθάει και, το πιο σημαντικό, <b>πότε πρέπει να δεις γιατρό</b>. Πες του την ηλικία, αν παίρνεις άλλα φάρμακα και αν έχεις κάποια αλλεργία.</p>
<h2>Πώς παίρνω αυτό το φάρμακο;</h2>
<ul><li>Πριν ή μετά το φαγητό; Τι ώρα; Τι κάνω αν ξέχασα μια δόση;</li><li>Ταιριάζει με τα άλλα φάρμακα που παίρνω;</li><li>Μπορώ να οδηγήσω ή να πιω αλκοόλ όσο το παίρνω;</li></ul>
<p>Αυτές τις ερωτήσεις μπορείς να τις κάνεις σε κάθε φαρμακείο, ακόμα κι αν δεν πήρες το φάρμακο από εκεί.</p>
<h2>Γενόσημα</h2>
<p>Για πολλά φάρμακα υπάρχει <b>γενόσημο</b>: φάρμακο με την ίδια δραστική ουσία, συχνά πιο φτηνό. Ρώτα αν υπάρχει γενόσημο για το φάρμακό σου και πόσο θα πληρώσεις.</p>
<h2>Εμβόλιο γρίπης</h2>
<p>Πολλά φαρμακεία κάνουν τον αντιγριπικό εμβολιασμό, συνήθως από τον Οκτώβριο. Για κάποιες ομάδες δεν χρειάζεται καν συνταγή. Ρώτα στο φαρμακείο σου αν το κάνουν και τι χρειάζεσαι.</p>
<h2>Δεν έχουν το φάρμακό σου;</h2>
<p>Τα φαρμακεία φέρνουν φάρμακα από τις αποθήκες πολλές φορές την ημέρα. Συχνά μπορούν να το παραγγείλουν και να το έχεις σε λίγες ώρες ή την επόμενη μέρα. Αν το χρειάζεσαι τώρα, ζήτα τους να πάρουν τηλέφωνο σε άλλο φαρμακείο ή ψάξε στα <a href="/">ανοιχτά φαρμακεία κοντά σου</a>.</p>
<h2>Άλλα χρήσιμα</h2>
<ul><li>Πολλά φαρμακεία μετράνε την πίεση.</li><li>Πολλά έχουν κάδο για <a href="/odigoi/lixmena-farmaka/">ληγμένα φάρμακα</a>.</li><li>Με την <a href="/odigoi/ayli-syntagi/">άυλη συνταγή</a> δεν χρειάζεσαι χαρτί, μόνο το SMS.</li></ul>
<div class="box">Ο φαρμακοποιός δεν αντικαθιστά τον γιατρό. Για κάτι σοβαρό ή που δεν περνάει, πήγαινε σε γιατρό. Σε επείγον: <b>166</b> ή <b>112</b>.</div>` },
];
function guidePage(g) {
  const path = `/odigoi/${g.slug}/`;
  const others = GUIDES.filter((x) => x !== g).map((x) => `<a href="/odigoi/${x.slug}/">${esc(x.title)}</a>`).join('');
  return `${head({ title: g.head || g.title + ' | Ανοιχτά Φαρμακεία', desc: g.desc, path, jsonld: crumbs([['Ανοιχτά Φαρμακεία', '/'], ['Οδηγοί', '/odigoi/'], [g.title, path]]) })}
<body>
${top('/xartis/')}
<main>
<nav class="crumbs"><a href="/odigoi/">Οδηγοί</a>, ${g.read} λεπτά διάβασμα</nav>
<h1>${esc(g.title)}</h1>
${g.body}
${g.src ? `<h2>Πηγές</h2>\n<ul>${g.src.map(([t, u]) => `<li><a href="${esc(encodeURI(u))}" rel="noopener">${esc(t)}</a></li>`).join('')}</ul>` : ''}
<p class="muted">Υπεύθυνος για το περιεχόμενο: <a href="/about.html">Igli Kotsiai</a>. Δεν είναι γιατρός ούτε φαρμακοποιός. Ο οδηγός είναι ενημερωτικός και δεν αντικαθιστά τη συμβουλή τους.</p>
<a class="cta" href="/" style="margin-top:22px">Βρες ανοιχτό φαρμακείο κοντά σου</a>
<h2>Άλλοι οδηγοί</h2>
<div class="chips">${others}<a href="/odigos.html">Πώς λειτουργούν οι εφημερίες</a></div>
</main>
${foot}
</body>
</html>
`;
}
// ---- σελίδα «Εφημερίες στις γιορτές» (/efimeries/argies/): μία μόνιμη διεύθυνση, που αλλάζει τίτλο ανάλογα με την εποχή ----
function holSeason() {
  const next = HOLS[0];
  const m = +TODAY.slice(5, 7);
  if (m === 12 || (m === 1 && TODAY <= `${Y0}-01-06`)) { const y = m === 12 ? Y0 : Y0 - 1; return { title: `Χριστούγεννα, Πρωτοχρονιά και Φώτα ${y}–${y + 1}`, short: 'Χριστούγεννα, Πρωτοχρονιά και Φώτα' }; }
  return next ? { title: `${next.name} ${next.days.at(-1)[0].slice(0, 4)}`, short: next.name === 'Πάσχα' ? 'το Πάσχα' : 'την ' + next.name } : { title: 'αργίες', short: 'στις αργίες' };
}
function holidayPage() {
  const path = '/efimeries/argies/', S = holSeason();
  const title = `Εφημερεύοντα φαρμακεία ${S.title} | ανοιχτά στις γιορτές`;
  const desc = `Ποια φαρμακεία είναι ανοιχτά ${S.short} σε όλη την Ελλάδα: εφημερεύοντα και διανυκτερεύοντα, με διεύθυνση, τηλέφωνο και οδηγίες. Οι επόμενες αργίες και τι ισχύει.`;
  // Μία γραμμή για κάθε μέρα (1/5/2027: Μεγάλο Σάββατο και Πρωτομαγιά), τουλάχιστον 10, χωρίς να κόβεται μια γιορτή στη μέση (Πάσχα: ως και τη Δευτέρα)
  const byDay = new Map();
  for (const h of HOLS) for (const d of h.days) if (d[0] >= TODAY) { const x = byDay.get(d[0]); if (x) { x.name += ' και ' + d[1]; x.off = x.off && d[2]; } else byDay.set(d[0], { ymd: d[0], name: d[1], off: d[2], end: h.days.at(-1)[0] }); }
  const days = [...byDay.values()].sort((a, b) => a.ymd.localeCompare(b.ymd)), lastDay = days.slice(0, 10).map((d) => d.end).sort().at(-1);
  const rows = days.filter((d, i) => i < 10 || d.ymd <= lastDay);
  return `${head({ title, desc, path, jsonld: crumbs([['Ανοιχτά Φαρμακεία', '/'], ['Εφημερίες ανά περιοχή', '/efimeries/'], ['Γιορτές και αργίες', path]]) })}
<body>
${top('/xartis/')}
<main>
<nav class="crumbs"><a href="/efimeries/">Εφημερίες ανά περιοχή</a></nav>
<h1>Εφημερεύοντα φαρμακεία ${esc(S.title)}</h1>
<p class="lead">Στις γιορτές και τις αργίες τα περισσότερα φαρμακεία είναι κλειστά. Ανοιχτά μένουν μόνο όσα εφημερεύουν. Εδώ τα βρίσκεις σε όλη την Ελλάδα, με διεύθυνση, τηλέφωνο και ώρες.</p>
<a class="cta" href="/">Βρες τα πιο κοντινά μου</a> <a class="cta hred" href="/nosokomeia/">Εφημερεύοντα νοσοκομεία</a>
<h2>Οι επόμενες γιορτές</h2>
<ul class="shops">${rows.map((r) => `<li><b>${esc(dayLong(r.ymd))}</b>: ${esc(r.name)}. <span class="muted">${r.off ? 'Αργία: ανοιχτά μόνο τα εφημερεύοντα.' : 'Το ωράριο μπορεί να είναι διαφορετικό: πάρε τηλέφωνο πριν πας.'}</span></li>`).join('')}</ul>
<h2>Εφημερίες ανά πόλη</h2>
<p>Διάλεξε περιοχή για να δεις ποια φαρμακεία εφημερεύουν. Το πρόγραμμα των γιορτών εμφανίζεται μόλις το ανακοινώσει ο Φαρμακευτικός Σύλλογος.</p>
${cityGroups('h3')}
<p><a href="/efimeries/"><b>Όλες οι περιοχές</b></a></p>
<h2>Τι να ξέρεις για τις γιορτές</h2>
<h3>Είναι ανοιχτά τα φαρμακεία ανήμερα τις γιορτές;</h3>
<p>Μόνο όσα εφημερεύουν. Σε κάθε πόλη ο Φαρμακευτικός Σύλλογος ορίζει ποια φαρμακεία μένουν ανοιχτά κάθε μέρα αργίας, και κάποια από αυτά όλη τη νύχτα (διανυκτερεύοντα).</p>
<h3>Τι γίνεται τις παραμονές;</h3>
<p>Τις παραμονές των γιορτών και τη Μεγάλη Εβδομάδα πολλά φαρμακεία έχουν διαφορετικό ωράριο. Πριν πας, πάρε τηλέφωνο.</p>
<h3>Πρέπει να πάρω φάρμακα από πριν;</h3>
<p>Αν παίρνεις φάρμακα κάθε μέρα, κοίτα από πριν ότι σου φτάνουν για τις μέρες της γιορτής. Δες και τι καλό είναι να έχεις στο <a href="/odigoi/farmakeio-spitiou/">φαρμακείο του σπιτιού</a>.</p>
<h3>Αν χρειαστώ γιατρό;</h3>
<p>Τα <a href="/nosokomeia/">εφημερεύοντα νοσοκομεία</a> δουλεύουν κανονικά και στις γιορτές. Σε επείγον πάρε το <a href="tel:166"><b>166</b></a> (ΕΚΑΒ) ή το <a href="tel:112"><b>112</b></a>.</p>
</main>
${foot}
</body>
</html>
`;
}
// ---- /widget/: πρώτα για το κινητό του επισκέπτη, μετά widget για άλλα sites: διαλέγεις περιοχή, βλέπεις προεπισκόπηση, αντιγράφεις τον κώδικα ----
// Ο κώδικας έχει ένα κανονικό link κάτω από το iframe: αυτό μετράει στη Google ως link προς τη σελίδα της περιοχής
function widgetPage() {
  const path = '/widget/';
  const opts = [...list].sort((a, b) => a.name.localeCompare(b.name, 'el')).map((a) => `<option value="${esc(a.slug)}"${a.slug === 'patra' ? ' selected' : ''}>${esc(a.name)} (${esc(a.pref2)})</option>`).join('');
  return `${head({ title: 'Εφημερεύοντα φαρμακεία στο κινητό σου ή widget για το site σου', desc: 'Βάλε τα εφημερεύοντα φαρμακεία της πόλης σου στην οθόνη του κινητού σου ή, με έτοιμο widget, στο site σου. Δωρεάν, χωρίς εγγραφή, ενημερώνεται μόνο του.', path, jsonld: crumbs([['Ανοιχτά Φαρμακεία', '/'], ['Στο κινητό ή στο site σου', path]]) })}
<body>
${top('/xartis/')}
<main>
<h1>Εφημερεύοντα φαρμακεία σήμερα</h1>
<div class="wg">
<div class="wsel"><label class="pick">Η πόλη σου <select id="wr">${opts}</select></label></div>
<div class="wview" id="wp"><iframe src="/widget/embed.html?r=patra" width="100%" height="460" style="max-width:480px;border:1px solid #d6e0db;border-radius:10px" title="Εφημερεύοντα φαρμακεία Πάτρα"></iframe></div>
<div class="wact"><p><a class="cta" id="kgo" href="/efimeries/patra/#kinito">Βάλε το στο κινητό σου</a></p>
<p><a href="#site">Βάλε το στο site σου</a></p>
<p class="muted small">Δωρεάν, χωρίς εγγραφή. Ενημερώνεται μόνο του. Στο κινητό μπαίνει σαν εικονίδιο και ανοίγει με ένα πάτημα τα φαρμακεία της πόλης σου.</p></div>
</div>
<h2 id="site">Βάλε το στο site σου</h2>
<p>Έχεις τοπικό site, blog ή σελίδα δήμου; Βάλε το κουτάκι που βλέπεις πιο πάνω. Ενημερώνεται μόνο του, οπότε δεν χρειάζεται να αντιγράφεις τις εφημερίες κάθε μέρα.</p>
<div class="wcode">
<p><label class="pick">Χρώματα <select id="wt"><option value="">Ανοιχτά</option><option value="dark">Σκούρα</option></select></label></p>
<p><b>Ο κώδικας</b> για την πόλη που διάλεξες:</p>
<textarea id="wc" rows="7" readonly spellcheck="false"></textarea>
<p><button type="button" class="cta" id="wcopy">Αντιγραφή κώδικα</button></p>
</div>
<h3>Πώς το βάζω</h3>
<p>Διάλεξε πόλη στην αρχή της σελίδας, πάτα «Αντιγραφή κώδικα» και επικόλλησέ τον στη σελίδα σου. Στο WordPress μπαίνει σε ένα μπλοκ «Προσαρμοσμένο HTML», στο Blogger σε gadget «HTML/JavaScript». Το κουτάκι δείχνει ποια φαρμακεία είναι ανοιχτά τώρα και ποια εφημερεύουν αργότερα σήμερα, με τηλέφωνο και οδηγίες, και ανανεώνεται μόνο του.</p>
<p>Το μόνο που ζητάμε: άφησε το μικρό link κάτω από το κουτάκι. Έτσι βρίσκουν κι άλλοι τη σελίδα με όλες τις εφημερίες της περιοχής. Για οτιδήποτε γράψε μας στο <a href="mailto:info@anoixtafarmakeia.gr">info@anoixtafarmakeia.gr</a>.</p>
</main>
${foot}
<script>
(() => {
  const r = document.getElementById('wr'), t = document.getElementById('wt'), c = document.getElementById('wc'), pv = document.getElementById('wp'), b = document.getElementById('wcopy');
  const SITE = 'https://anoixtafarmakeia.gr';
  const code = () => {
    const name = r.options[r.selectedIndex].text.replace(/ \\(.*\\)$/, '');
    const src = SITE + '/widget/embed.html?r=' + r.value + (t.value ? '&theme=' + t.value : '');
    return '<iframe src="' + src + '" width="100%" height="460" style="max-width:480px;border:1px solid #d6e0db;border-radius:10px" loading="lazy" title="Εφημερεύοντα φαρμακεία ' + name + '"></iframe>\\n<p style="font-size:13px;margin:4px 0 0">Πηγή: <a href="' + SITE + '/efimeries/' + r.value + '/">εφημερεύοντα φαρμακεία ' + name + '</a></p>';
  };
  const upd = () => { c.value = code(); pv.innerHTML = c.value.split('\\n')[0].replace(SITE + '/widget/', '/widget/').replace(' loading="lazy"', ''); document.getElementById('kgo').href = '/efimeries/' + r.value + '/#kinito'; };
  r.onchange = t.onchange = upd; upd();
  b.onclick = async () => { try { await navigator.clipboard.writeText(c.value); } catch (e) { c.select(); document.execCommand('copy'); } b.textContent = 'Αντιγράφηκε'; setTimeout(() => (b.textContent = 'Αντιγραφή κώδικα'), 2000); };
})();
</script>
</body>
</html>
`;
}

function guidesIndex() {
  const path = '/odigoi/';
  return `${head({ title: 'Οδηγοί για φαρμακεία και εφημερίες | Ανοιχτά Φαρμακεία', desc: 'Σύντομοι, απλοί οδηγοί: ωράρια φαρμακείων, εφημερίες, φαρμακείο σπιτιού και πώς βρίσκεις ανοιχτό φαρμακείο όπου κι αν είσαι.', path, jsonld: crumbs([['Ανοιχτά Φαρμακεία', '/'], ['Οδηγοί', path]]) })}
<body>
${top('/xartis/')}
<main>
<h1>Οδηγοί</h1>
<p class="lead">Σύντομα και απλά, για να βρίσκεις πιο εύκολα ανοιχτό φαρμακείο.</p>
<ul>${[...GUIDES.map((g) => `<li><a href="/odigoi/${g.slug}/"><b>${esc(g.title)}</b></a><br><span class="muted">${esc(g.desc)}</span></li>`), '<li><a href="/odigos.html"><b>Πώς λειτουργούν οι εφημερίες φαρμακείων</b></a></li>'].join('')}</ul>
</main>
${foot}
</body>
</html>
`;
}

// ---- Αγγλικές σελίδες για τουρίστες (/en/) ----
// Ίδια δεδομένα, αγγλικό κείμενο. Ονόματα και διευθύνσεις μένουν στα ελληνικά (για ταξί, χάρτες και την ταμπέλα).
const DAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MON_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayTagEn = (() => { const d = new Date(TODAY + 'T12:00:00Z'); return `${DAYS_EN[d.getUTCDay()]} ${d.getUTCDate()} ${MON_EN[d.getUTCMonth()]}`; })();
// slug -> [όνομα στα αγγλικά, ομάδα: c = Κρήτη, i = νησιά, m = Αθήνα και ηπειρωτική]
const EN_AREAS = {
  athina: ['Athens', 'm'], peiraias: ['Piraeus', 'm'], glyfada: ['Glyfada', 'm'], rafina: ['Rafina', 'm'], thessaloniki: ['Thessaloniki', 'm'], patra: ['Patras', 'm'],
  ioannina: ['Ioannina', 'm'], metsobo: ['Metsovo', 'm'], larisa: ['Larissa', 'm'], bolos: ['Volos', 'm'], kalampaka: ['Kalambaka (Meteora)', 'm'], litoxoro: ['Litochoro (Mount Olympus)', 'm'],
  'paralia-katerinis': ['Paralia Katerinis', 'm'], leptokarya: ['Leptokarya', 'm'], kassandreia: ['Kassandreia, Halkidiki', 'm'], 'neos-marmaras': ['Neos Marmaras, Halkidiki', 'm'], nikiti: ['Nikiti, Halkidiki', 'm'], polygyros: ['Polygyros, Halkidiki', 'm'],
  kabala: ['Kavala', 'm'], aleksandroypoli: ['Alexandroupoli', 'm'], xalkida: ['Chalkida', 'm'], korinthos: ['Corinth', 'm'], loytraki: ['Loutraki', 'm'], nayplio: ['Nafplio', 'm'], tolo: ['Tolo', 'm'],
  tripoli: ['Tripoli', 'm'], sparti: ['Sparta', 'm'], monembasia: ['Monemvasia', 'm'], gytheio: ['Gythio', 'm'], kalamata: ['Kalamata', 'm'], pylos: ['Pylos', 'm'], 'arxaia-olympia': ['Ancient Olympia', 'm'],
  naypaktos: ['Nafpaktos', 'm'], galaksidi: ['Galaxidi', 'm'], prebeza: ['Preveza', 'm'], igoymenitsa: ['Igoumenitsa', 'm'],
  irakleio: ['Heraklion', 'c'], xania: ['Chania', 'c'], rethymno: ['Rethymno', 'c'], 'agios-nikolaos-lasithioy': ['Agios Nikolaos', 'c'], ierapetra: ['Ierapetra', 'c'], siteia: ['Sitia', 'c'],
  malia: ['Malia', 'c'], 'limenas-xersonisoy': ['Hersonissos', 'c'], stalida: ['Stalida', 'c'],
  rodos: ['Rhodes', 'i'], faliraki: ['Faliraki, Rhodes', 'i'], lindos: ['Lindos, Rhodes', 'i'], ialysos: ['Ialysos, Rhodes', 'i'], kos: ['Kos', 'i'], 'kefalos-ko': ['Kefalos, Kos', 'i'], kalymnos: ['Kalymnos', 'i'],
  karpathos: ['Karpathos', 'i'], symi: ['Symi', 'i'], leros: ['Leros', 'i'], thira: ['Santorini (Fira)', 'i'], naksos: ['Naxos', 'i'], paros: ['Paros', 'i'], 'naoysa-paroy': ['Naoussa, Paros', 'i'],
  ermoypoli: ['Syros (Ermoupoli)', 'i'], kerkyra: ['Corfu', 'i'], zakynthos: ['Zakynthos (Zante)', 'i'], argostoli: ['Kefalonia (Argostoli)', 'i'], leykada: ['Lefkada', 'i'], skiathos: ['Skiathos', 'i'],
  skopelos: ['Skopelos', 'i'], xios: ['Chios', 'i'], mytilini: ['Mytilene (Lesvos)', 'i'], mithymna: ['Molyvos (Lesvos)', 'i'], 'bathy-samoy': ['Samos (Vathy)', 'i'], myrina: ['Myrina (Lemnos)', 'i'], thasos: ['Thassos', 'i'],
};
const EN_LIST = Object.entries(EN_AREAS).map(([sl, [en, g]]) => [list.find((a) => a.slug === sl), en, g]).filter(([a]) => a && (a.roster.length || a.total >= 3));
const enOf = new Map(EN_LIST.map(([a, en]) => [a.slug, en]));
// περιοχές νοσοκομείων στα αγγλικά (για τη λίστα πόλεων)
const HEN = {
  athina: 'Athens and Attica', thessalonikh: 'Thessaloniki', patra: 'Patras and Achaea', hrakleio: 'Heraklion, Crete', larisa: 'Larissa', iwannina: 'Ioannina', argolida: 'Argolida (Nafplio, Argos)',
  'nomos-aitoloakarnanias': 'Agrinio and Messolonghi', 'nomos-arkadias': 'Tripoli (Arcadia)', 'nomos-artas': 'Arta', 'nomos-chalkidikis': 'Halkidiki', 'nomos-chanion': 'Chania, Crete', 'nomos-chiou': 'Chios',
  'nomos-dodekanisou': 'Dodecanese (Rhodes, Kos, Kalymnos, Leros)', 'nomos-dramas': 'Drama', 'nomos-evrou': 'Evros (Alexandroupoli, Didymoteicho)', 'nomos-evrytanias': 'Karpenisi', 'nomos-evvoias': 'Evia',
  'nomos-florinas': 'Florina', 'nomos-fokidas': 'Amfissa (Delphi area)', 'nomos-fthiotidas': 'Lamia', 'nomos-grevenon': 'Grevena', 'nomos-ileias': 'Ilia (Pyrgos, Olympia)', 'nomos-imathias': 'Veria and Naousa',
  'nomos-karditsas': 'Karditsa', 'nomos-kastorias': 'Kastoria', 'nomos-kavalas': 'Kavala', 'nomos-kefallinias': 'Kefalonia', 'nomos-kerkyras': 'Corfu', 'nomos-kilkis': 'Kilkis', 'nomos-korinthias': 'Corinth',
  'nomos-kozanis': 'Kozani and Ptolemaida', 'nomos-kykladon': 'Cyclades (Syros, Naxos)', 'nomos-lakonias': 'Sparta (Laconia)', 'nomos-lasithiou': 'Lasithi, Crete', 'nomos-lefkadas': 'Lefkada',
  'nomos-lesvou': 'Lesvos and Lemnos', 'nomos-magnisias': 'Volos', 'nomos-messinias': 'Kalamata (Messinia)', 'nomos-pellas': 'Edessa and Giannitsa', 'nomos-pierias': 'Katerini (Pieria)', 'nomos-prevezas': 'Preveza',
  'nomos-rethymnis': 'Rethymno, Crete', 'nomos-rodopis': 'Komotini', 'nomos-samou': 'Samos and Ikaria', 'nomos-serron': 'Serres', 'nomos-thesprotias': 'Igoumenitsa and Filiates', 'nomos-trikalon': 'Trikala',
  'nomos-voiotias': 'Thiva and Livadeia', 'nomos-xanthis': 'Xanthi', 'nomos-zakynthou': 'Zakynthos',
};
const LAT = { α: 'a', β: 'v', γ: 'g', δ: 'd', ε: 'e', ζ: 'z', η: 'i', θ: 'th', ι: 'i', κ: 'k', λ: 'l', μ: 'm', ν: 'n', ξ: 'x', ο: 'o', π: 'p', ρ: 'r', σ: 's', ς: 's', τ: 't', υ: 'y', φ: 'f', χ: 'ch', ψ: 'ps', ω: 'o' };
const latin = (x) => (x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/ου/g, 'ou').replace(/[αεο]ι/g, (m) => LAT[m[0]] + 'i').replace(/ευ/g, 'ev').replace(/αυ/g, 'av').replace(/γγ/g, 'ng').replace(/(^|\s)μπ/g, '$1b').replace(/(^|\s)ντ/g, '$1d').replace(/[α-ω]/g, (c) => LAT[c] ?? c).replace(/(^|[\s(-])([a-z])/g, (m, a, b) => a + b.toUpperCase());
const hEn = (k) => HEN[k] || latin(hcity(k)[1]);
const topEn = (mapHref) => `<header><div class="bar">
  <a class="home" href="/en/"><i><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="${P}" stroke="#4ADE80" stroke-width="1.35"/><path d="${P}" stroke="#E6FFEF" stroke-width=".45"/></svg></i>Open Pharmacies</a>
  <a class="hos" href="/en/hospitals/"><i aria-hidden="true"></i>Hospitals</a>
  <a class="map" href="${mapHref}">Map</a>
</div></header>`;
const footEn = (elHref) => `<p class="rep">Found a mistake (a closed pharmacy, a wrong phone number or address)? Email us at <a href="mailto:info@anoixtafarmakeia.gr?subject=${encodeURIComponent('Error report')}">info@anoixtafarmakeia.gr</a></p><footer><a href="/en/">Pharmacies</a><a href="/en/hospitals/">Hospitals</a><a href="/xartis/">Map</a><a href="${elHref}" hreflang="el" lang="el">Ελληνικά</a><a href="/privacy.html">Privacy</a><span>© 2026 anoixtafarmakeia.gr</span></footer>
${BEACON}`;
const SOS_EN = `<p class="box"><b>Emergency: call 112</b> (European emergency number, English spoken) or <b>166</b> for an ambulance (EKAB).</p>`;
function hospBoxEn(c) {
  const best = c ? hcent.map(([pg, cc]) => [km(c, cc), pg]).sort((a, b) => a[0] - b[0])[0] : null;
  const k = best && best[0] < 70 ? Object.keys(HPAGE).find((x) => HPAGE[x] === best[1]) : '';
  return `<p class="box hbox"><span class="hb" aria-hidden="true"></span><span>Need a doctor? See the <a href="/en/hospitals/${k ? '#' + k : ''}"><b>hospitals on duty today${k ? ' in ' + esc(hEn(k)) : ''}</b></a>, by specialty and time.</span></p>`;
}
const HOW_EN = `<h2>How pharmacies work in Greece</h2>
<p>Pharmacies in Greece keep shop hours: they open on weekday mornings and on some afternoons, and close on Sundays and public holidays. Outside these hours a few pharmacies in each town stay open on a rota set by the local Pharmacists' Association. These are the <b>on-duty</b> pharmacies (<i lang="el">εφημερεύοντα</i>), and in bigger towns some of them stay open all night (<i lang="el">διανυκτερεύοντα</i>). Others keep <b>extended hours</b>, open without a break from morning to evening.</p>
<p>The rota changes every day and sometimes at the last minute, so call before you go. Every pharmacy has a green cross sign, and closed pharmacies usually post the list of today's on-duty pharmacies on their door.</p>`;

function areaPageEn(a, en) {
  const path = `/en/pharmacies/${a.slug}/`, el = `/efimeries/${a.slug}/`;
  const title = `Pharmacy open now in ${en} – on-duty pharmacies today`;
  const desc = `Which pharmacies are open now in ${en}, Greece: today's on-duty and late-night pharmacies with address, phone number and directions${a.roster.length > 3 ? `, from the local roster of ${a.roster.length} pharmacies` : ''}. Updated automatically several times a day.`;
  const kinds = (o) => o.k.includes('d') && o.k.includes('e') ? 'on duty and extended hours' : o.k.includes('d') ? 'on duty' : 'extended hours';
  const rost = a.roster.map((o) => `<li><b>${esc(o.n)}</b>${o.a ? ', ' + esc(o.a) : ''}${o.ar && !o.a.includes(o.ar) ? ', ' + esc(o.ar) : ''}${o.ph ? `<span class="sep"></span><a href="tel:${esc(o.ph.replace(/[^\d+]/g, ''))}">${esc(phoneFmt(o.ph))}</a>` : ''}<span class="sep"></span><span class="kb ${o.k.includes('d') ? 'kd' : 'ke'}">${kinds(o)}</span></li>`).join('\n');
  const near = a.near.filter((b) => enOf.has(b.slug)).map((b) => `<a href="/en/pharmacies/${b.slug}/">${esc(enOf.get(b.slug))}</a>`).join('');
  return `${head({ title, desc, path, lang: 'en', alt: { el, en: path }, app: 'Pharmacies', jsonld: crumbs([['Open Pharmacies Greece', '/en/'], [en, path]]) })}
<body data-slug="${esc(a.slug)}">
${topEn(mapLink(a))}
<main>
<nav class="crumbs"><a class="lng" href="${el}" hreflang="el" lang="el">Ελληνικά</a><a href="/en/">Pharmacies in Greece</a></nav>
<div class="ttl"><h1>Open pharmacies in ${esc(en)}</h1>
<a class="cta" href="${mapLink(a)}">Show them on the map</a></div>
<p class="lead">Which pharmacies are on duty in ${esc(en)} today and which are open right now, with address, phone number and directions. Outside normal shop hours only the on-duty pharmacies are open.</p>
<section id="live" aria-live="polite" data-nosnippet>
${todayList([a.slug], true) || `<p class="muted">Today's on-duty pharmacies in ${esc(en)} appear here automatically, with their hours and whether they are open right now.</p>`}${notYet(a, true)}
<noscript><p>To see today's on-duty pharmacies, open the <a href="${mapLink(a)}">map</a>.</p></noscript>
</section>
${kinitoBox(true)}

${SOS_EN}
${hospBoxEn(a.c)}
${HOW_EN}
${a.roster.length ? `
<h2>Pharmacies on the ${esc(en)} duty roster (${a.roster.length})</h2>
<p class="muted">These pharmacies take turns being <span class="kb kd">on duty</span> or keep <span class="kb ke">extended hours</span>, according to the local Pharmacists' Association. <b>They are not all open today</b>: today's list is at the top of this page.</p>
<ul class="shops">
${rost}
</ul>` : ''}
${near ? `
<h2>Nearby</h2>
<div class="chips">${near}</div>` : ''}
<p><a href="/en/">All destinations in Greece</a></p>
</main>
${footEn(el)}
${rota([a.slug])}
${AREAJS}
${KINITOJS}
</body>
</html>
`;
}

function hospPageEn() {
  const path = '/en/hospitals/';
  const title = `Hospitals on duty today in Greece – emergency departments by city`;
  const desc = 'Which public hospitals are on duty today in Greece, by city and specialty, with phone number and directions. Updated automatically. In an emergency call 112.';
  const opts = hcities.map((k) => [k, hEn(k)]).sort((a, b) => a[1].localeCompare(b[1], 'en')).map(([k, n]) => `<option value="${k}">${esc(n)}</option>`).join('');
  return `${head({ title, desc, path, lang: 'en', alt: { el: '/nosokomeia/', en: path }, jsonld: crumbs([['Open Pharmacies Greece', '/en/'], ['Hospitals on duty', path]]) })}
<body>
${topEn('/nosokomeia/xartis/')}
<main>
<nav class="crumbs"><a class="lng" href="/nosokomeia/" hreflang="el" lang="el">Ελληνικά</a><a href="/en/">Pharmacies in Greece</a></nav>
<h1>Hospitals on duty today</h1>
<p class="lead">Public hospitals in Greece take turns being on duty (<i lang="el">εφημερεύον</i>) for emergencies. Choose a city to see which hospital is on duty today and for which specialty, with phone number and directions.</p>
<div class="box"><b>In an emergency, don't search: call 112</b> (English spoken) or <b>166</b> for an ambulance (EKAB).</div>
<p><label class="pick">City <select id="hcity"><option value="">All of Greece</option>${opts}</select></label></p>
<section id="live" aria-live="polite" data-nosnippet>
<p class="muted">Today's on-duty hospitals appear here automatically, by specialty and time.</p>
<noscript><p>This list needs JavaScript. In an emergency call 112.</p></noscript>
</section>
<a class="cta hred" href="/nosokomeia/xartis/">Show hospitals on the map</a>
<h2>How hospital duty works in Greece</h2>
<p>Every day some hospitals are on duty: they take emergency cases for specific specialties, usually from 08:00 until 08:00 the next morning. Not every hospital is on duty for every specialty, so choose the one you need. Smaller towns have one hospital that takes emergencies every day. For anything serious call <b>112</b> or <b>166</b>: the ambulance service knows which hospital is on duty.</p>
<p>Public hospitals treat emergencies for everyone. Visitors from the EU should bring their European Health Insurance Card (EHIC); others should have their travel insurance details at hand, as charges may apply.</p>
<h2>Need a pharmacy?</h2>
<p>See the <a href="/en/">pharmacies open near you</a>.</p>
</main>
${footEn('/nosokomeia/')}
${HOSPJS}
</body>
</html>
`;
}

// ---- αγγλικός οδηγός για επισκέπτες (/en/guide/) ----
function enGuide() {
  const path = '/en/guide/', E = 'https://eu-healthcare.eopyy.gov.gr/en/';
  return `${head({ lang: 'en', title: 'Pharmacies and hospitals in Greece: a visitor’s guide', desc: 'How on-duty pharmacies and public hospitals work in Greece: opening hours, night pharmacies, foreign prescriptions, what the EHIC covers and which number to call.', path, jsonld: crumbs([['Open pharmacies in Greece', '/en/'], ['Visitor’s guide', path]]) })}
<body>
${topEn('/xartis/')}
<main>
<nav class="crumbs"><a href="/en/">Open pharmacies in Greece</a></nav>
<h1>Pharmacies and hospitals in Greece: a visitor’s guide</h1>
<p class="lead">In an emergency call <a href="tel:112"><b>112</b></a> or <a href="tel:166"><b>166</b></a> for an ambulance. For anything minor, start with a pharmacy: look for the green cross, no appointment needed.</p>
<h2>When are pharmacies open?</h2>
<table class="hours"><thead><tr><th>Day</th><th>Morning</th><th>Afternoon</th></tr></thead><tbody>
<tr><td>Monday, Wednesday</td><td>08:00–14:30</td><td>mostly closed</td></tr>
<tr><td>Tuesday, Thursday, Friday</td><td>08:00–14:00</td><td>about 17:00–20:30 (17:30–21:00 in summer)</td></tr>
<tr><td>Saturday</td><td colspan="2">only pharmacies with extended hours or on duty</td></tr>
<tr><td>Sunday, public holidays</td><td colspan="2">only pharmacies on duty</td></tr>
</tbody></table>
<p>These are the usual hours and they differ from town to town. The long midday break surprises many visitors: at 15:00 most pharmacies are shut.</p>
<h2>On duty, all night, extended: what is the difference?</h2>
<ul><li><b>On duty</b> (<span lang="el">εφημερεύον</span>, efimerévon): open outside normal hours because it is its turn on the local rota.</li><li><b>All night</b> (<span lang="el">διανυκτερεύον</span>, dianykterévon): on duty through the night, usually 21:00–08:00.</li><li><b>Extended hours</b> (<span lang="el">διευρυμένο ωράριο</span>): chooses to stay open longer, often 08:00–21:00 without a break.</li></ul>
<p>On our <a href="/en/">pharmacy pages</a> check the closing time, not just the words “on duty”. Some duties end at 21:00 or 23:00.</p>
<h2>At a night pharmacy</h2>
<ul><li>The door may be locked. Look for a bell or a small window.</li><li>In villages and on small islands the pharmacist may be at home, with a phone number on the door.</li><li>Closed pharmacies post a list of those on duty. It is in Greek, so take a photo and use a translation app.</li><li>Call before a long drive. On a small island there may be one pharmacy for the whole island.</li></ul>
<h2>Using a prescription from another EU country</h2>
<p>A prescription from an EU country is valid in Greece if it shows your full name and date of birth, the issue date, the doctor’s name, qualification, contact details, work address and signature, and the medicine by its <b>common name</b>, with form, strength, quantity and dose. Bring it <b>on paper</b>: Greece exchanges electronic prescriptions with only a limited number of countries. You pay at the pharmacy, then ask your insurer at home about a refund, so keep the receipt.</p>
<p>Coming from outside the EU? Bring enough medicine for the whole trip in its original box, with a letter from your doctor. If you run out, a doctor in Greece can assess you and prescribe. Some medicines that are common elsewhere are controlled in Greece, so check with the Greek embassy before you travel.</p>
<h2>What the European Health Insurance Card (EHIC) covers</h2>
<p>Show your card together with your ID or passport.</p>
<ul><li><b>Public hospitals and health centres:</b> necessary treatment is free with the card.</li><li><b>Emergency ambulance (166):</b> free.</li><li><b>Medicines prescribed in Greece:</b> you usually pay 25% of the cost, plus €1 per prescription. Use the prescription quickly: it is normally valid for 5 days, and the date is printed on it.</li><li><b>Private doctors and clinics without a contract with EOPYY,</b> the Greek public insurer: not covered. Ask before you are treated.</li></ul>
<p>UK visitors can use a GHIC or a valid UK-issued EHIC. Neither card replaces travel insurance.</p>
<h2>Which hospital should you go to?</h2>
<p>In Athens and Thessaloniki the public hospitals take turns. A hospital that is not on duty may send you to another one, so check <a href="/en/hospitals/">which hospitals are on duty today</a>. In smaller towns the local hospital normally takes emergencies every day. Patients are seen by urgency, not by order of arrival, and waits can be long.</p>
<p>If someone has chest pain, trouble breathing or a serious injury, or has collapsed, do not look for a hospital yourself. Call 112 or 166.</p>
<h2>What to say at the pharmacy</h2>
<ul><li><b>Pou ponáte?</b> (<span lang="el">Πού πονάτε;</span>) Where does it hurt?</li><li><b>Écho allergía se…</b> (<span lang="el">Έχω αλλεργία σε…</span>) I am allergic to…</li><li><b>Íne ya pedí</b> (<span lang="el">Είναι για παιδί</span>) It is for a child</li><li><b>Chriázome yatró</b> (<span lang="el">Χρειάζομαι γιατρό</span>) I need a doctor</li></ul>
<p>Show the box or a photo of the medicine you take at home. Brand names change between countries, but the active ingredient on the box does not.</p>
<h2>Sources</h2>
<ul><li><a href="${E}healthcare-in-greece/accessing-health-services-in-greece-for-eu-citizens/emergency-care-for-ehic-holders/" rel="noopener">EOPYY National Contact Point: care for EHIC holders</a></li><li><a href="${E}medicines-and-medical-devices/cross-border-prescriptions/" rel="noopener">EOPYY National Contact Point: cross-border prescriptions</a></li><li><a href="https://employment-social-affairs.ec.europa.eu/policies-and-activities/moving-working-europe/eu-social-security-coordination/european-health-insurance-card/how-use-card/greece-european-health-insurance-card_en" rel="noopener">European Commission: using the EHIC in Greece</a></li><li><a href="https://www.gov.uk/foreign-travel-advice/greece/health" rel="noopener">GOV.UK: health advice for Greece</a></li></ul>
<p class="muted">Published by Igli Kotsiai, who is not a doctor or pharmacist. This guide is general information, not medical advice.</p>
<a class="cta" href="/en/" style="margin-top:22px">Find an open pharmacy</a>
</main>
${footEn('/odigoi/farmakeio-stis-diakopes/')}
</body>
</html>
`;
}
function enIndex() {
  const path = '/en/';
  const title = 'Pharmacy open now in Greece – on-duty and late-night pharmacies near you';
  const desc = 'Find an open pharmacy in Greece right now: on-duty and late-night pharmacies near you, with address, phone number and directions. Athens, Crete, Rhodes, Corfu, Santorini and more. Free, updated several times a day.';
  const grp = (g) => EN_LIST.filter((x) => x[2] === g).sort((a, b) => a[1].localeCompare(b[1], 'en')).map(([a, en]) => `<a href="/en/pharmacies/${a.slug}/">${esc(en)}</a>`).join('');
  return `${head({ title, desc, path, lang: 'en', alt: { el: '/', en: path } })}
<body>
${topEn('/xartis/')}
<main>
<nav class="crumbs"><a class="lng" href="/" hreflang="el" lang="el">Ελληνικά</a></nav>
<h1>Find an open pharmacy in Greece</h1>
<p class="lead">On-duty and late-night pharmacies near you, from the official rotas of the local pharmacists' associations. Updated several times a day. Free, no sign-up.</p>
<button type="button" class="cta" id="find">Find open pharmacies near me</button>
<section id="res" aria-live="polite"></section>
${SOS_EN}
<p class="box hbox"><span class="hb" aria-hidden="true"></span><span>Need a doctor? See the <a href="/en/hospitals/"><b>hospitals on duty today</b></a>, by city and specialty.</span></p>
<h2>Pharmacies by destination</h2>
<h3>Crete</h3>
<div class="chips">${grp('c')}</div>
<h3>Islands</h3>
<div class="chips">${grp('i')}</div>
<h3>Athens and the mainland</h3>
<div class="chips">${grp('m')}</div>
${HOW_EN}
<p><a href="/en/guide/"><b>Visitor’s guide: pharmacies, hospitals, prescriptions and the EHIC</b></a></p>
<h2>Can I buy medicine without a prescription?</h2>
<p>Many everyday medicines, such as painkillers, allergy tablets and stomach remedies, are sold over the counter, and pharmacists will gladly advise you. Antibiotics and many other medicines need a doctor's prescription.</p>
<h2>A few useful words</h2>
<ul class="shops">
<li><b lang="el">Φαρμακείο</b> (farmakío): pharmacy</li>
<li><b lang="el">Εφημερεύον</b> (efimerévon): on duty</li>
<li><b lang="el">Διανυκτερεύον</b> (dianykterévon): open all night</li>
<li><b lang="el">Συνταγή</b> (syntagí): prescription</li>
</ul>
</main>
${footEn('/')}
<script>
(() => {
  const btn = document.getElementById('find'), out = document.getElementById('res');
  const ATH = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Athens', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const nowStr = () => { const o = {}; for (const p of ATH.formatToParts(new Date())) o[p.type] = p.value; return o.year + '-' + o.month + '-' + o.day + 'T' + o.hour + ':' + o.minute; };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const two = (n) => String(n).padStart(2, '0');
  const hhmm = (m) => { m = ((m % 1440) + 1440) % 1440; return two(Math.floor(m / 60)) + ':' + two(m % 60); };
  const dist = (a, b, c, d) => { const dy = (a - c) * 111.32, dx = (b - d) * 111.32 * Math.cos(a * Math.PI / 180); return Math.hypot(dx, dy); };
  const kmTxt = (k) => (k < 1 ? Math.round(k * 1000 / 10) * 10 + ' m' : (k < 10 ? k.toFixed(1) : Math.round(k)) + ' km');
  const phoneFmt = (t) => { const d = (t || '').replace(/\\D/g, ''); return d.length === 10 ? d.slice(0, 4) + ' ' + d.slice(4) : t || ''; };
  let data = null;
  async function load() {
    if (data) return data;
    const r = await fetch('/data/lite.json?t=' + Math.floor(Date.now() / 600000));
    if (!r.ok) throw new Error(r.status);
    return (data = await r.json());
  }
  ${dest.toString()}
  function card(x, now) {
    const day = (m) => Math.floor(m / 1440) - Math.floor(now / 1440);
    const st = x.cur ? '<span class="st open">Open until ' + hhmm(x.cur[1]) + (day(x.cur[1] - 1) > 0 ? ' (next day)' : '') + '</span>' : '<span class="st">Opens ' + (day(x.next[0]) > 0 ? 'tomorrow ' : '') + hhmm(x.next[0]) + '</span>';
    const dir = 'https://www.google.com/maps/dir/?api=1&destination=' + dest({ address: x.a, lat: x.la, lng: x.lo, zip: x.z, ap: x.ap, r: x.z ? 1 : 'patra' });
    return '<li class="ph"><div class="t"><b>' + esc(x.n) + '</b>' + st + '</div><div class="a">' + esc(x.a) + '<span class="sep"></span>' + kmTxt(x.d) + ' away</div><div class="m">' + (x.ph ? '<a href="tel:' + esc(x.ph.replace(/[^\\d+]/g, '')) + '">' + esc(phoneFmt(x.ph)) + '</a><span class="sep"></span>' : '') + '<a href="' + dir + '" target="_blank" rel="noopener">Directions</a></div></li>';
  }
  function show(lat, lng) {
    const now = (Date.parse(nowStr() + 'Z') - Date.parse(data.base + 'T00:00Z')) / 60000;
    const rows = data.p.map((p) => { const sl = p[5] || []; return { n: p[0], a: p[1], ph: p[2], la: p[3], lo: p[4], z: p[6], ap: p[7], d: dist(lat, lng, p[3], p[4]), cur: sl.find((s) => s[0] <= now && now < s[1]), next: sl.filter((s) => s[0] > now).sort((a, b) => a[0] - b[0])[0] }; });
    const open = rows.filter((x) => x.cur).sort((a, b) => a.d - b.d).slice(0, 5);
    const soon = rows.filter((x) => !x.cur && x.next && x.next[0] - now < 240).sort((a, b) => a.d - b.d).slice(0, 3);
    let h = '';
    if (open.length) h += '<h2>Open now near you</h2><ul class="phs">' + open.map((x) => card(x, now)).join('') + '</ul>';
    else h += '<p class="muted">We found no open pharmacy near you right now.</p>';
    if (soon.length && (!open.length || soon[0].d < open[0].d)) h += '<h3>Opening soon</h3><ul class="phs">' + soon.map((x) => card(x, now)).join('') + '</ul>';
    if (open.length && open[0].d > 50) h += '<p class="muted">The nearest open pharmacy we know of is ' + kmTxt(open[0].d) + ' away. Are you in Greece? Pick a destination below.</p>';
    h += '<p class="muted small">Call before you go: rotas sometimes change at the last minute. Emergency: <b>112</b>.</p>';
    out.innerHTML = h;
  }
  btn.onclick = () => {
    out.innerHTML = '<p class="muted">Finding your location…</p>';
    if (!navigator.geolocation) { out.innerHTML = '<p class="muted">Your browser can\\'t share your location. Pick a destination below.</p>'; return; }
    navigator.geolocation.getCurrentPosition(async (pos) => {
      try { await load(); show(pos.coords.latitude, pos.coords.longitude); }
      catch (e) { out.innerHTML = '<p class="muted">Could not load the pharmacies. Check your connection and try again.</p>'; }
    }, () => { out.innerHTML = '<p class="muted">We need your location to find the nearest pharmacies. Allow location access and try again, or pick a destination below.</p>'; }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 });
  };
})();
</script>
</body>
</html>
`;
}
const enRedirect = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Pharmacies in Greece</title><link rel="canonical" href="${SITE}/en/"><meta name="robots" content="noindex,follow"><meta http-equiv="refresh" content="0; url=/en/"></head><body><p><a href="/en/">Pharmacies in Greece</a></p></body></html>\n`;

// ---- γράψιμο ----
const out = new URL('efimeries/', ROOT);
await mkdir(out, { recursive: true });
await writeFile(new URL('index.html', out), indexPage());
const keep = new Set(list.map((a) => a.slug));
for (const a of list) { await mkdir(new URL(a.slug + '/', out), { recursive: true }); await writeFile(new URL(a.slug + '/index.html', out), areaPage(a)); await writeFile(new URL(a.slug + '/app.webmanifest', out), appManifest(`/efimeries/${a.slug}/`, a.name)); }
for (const vk of Object.keys(HCITY)) if (vk) for (const c of clinicsAll(vk)) { const dir = `nosokomeia/${HCITY[vk][0]}/${clinicSlug(c)}/`; await mkdir(new URL(dir, ROOT), { recursive: true }); await writeFile(new URL(dir + 'index.html', ROOT), clinicPage(vk, c)); }
for (const vk of Object.keys(HCITY)) { const dir = vk ? `nosokomeia/${HCITY[vk][0]}/` : 'nosokomeia/'; await mkdir(new URL(dir, ROOT), { recursive: true }); await writeFile(new URL(dir + 'index.html', ROOT), hospPage(vk)); }
await mkdir(new URL('efimeries/argies/', ROOT), { recursive: true }); await writeFile(new URL('efimeries/argies/index.html', ROOT), holidayPage());
await mkdir(new URL('en/hospitals/', ROOT), { recursive: true });
await writeFile(new URL('en/index.html', ROOT), enIndex());
await mkdir(new URL('en/guide/', ROOT), { recursive: true }); await writeFile(new URL('en/guide/index.html', ROOT), enGuide());
await writeFile(new URL('en/hospitals/index.html', ROOT), hospPageEn());
await mkdir(new URL('en/pharmacies/', ROOT), { recursive: true }); await writeFile(new URL('en/pharmacies/index.html', ROOT), enRedirect);
for (const [a, en] of EN_LIST) { await mkdir(new URL(`en/pharmacies/${a.slug}/`, ROOT), { recursive: true }); await writeFile(new URL(`en/pharmacies/${a.slug}/index.html`, ROOT), areaPageEn(a, en)); await writeFile(new URL(`en/pharmacies/${a.slug}/app.webmanifest`, ROOT), appManifest(`/en/pharmacies/${a.slug}/`, en, true)); }
for (const g of GUIDES) { await mkdir(new URL(`odigoi/${g.slug}/`, ROOT), { recursive: true }); await writeFile(new URL(`odigoi/${g.slug}/index.html`, ROOT), guidePage(g)); }
await writeFile(new URL('odigoi/index.html', ROOT), guidesIndex());
await mkdir(new URL('widget/', ROOT), { recursive: true }); await writeFile(new URL('widget/index.html', ROOT), widgetPage());
// Σελίδες περιοχών δεν σβήνονται ποτέ: μπορεί να είναι ήδη στη Google.
const prefs = new Map();
for (const a of list) { if (!prefs.has(a.pref)) prefs.set(a.pref, []); prefs.get(a.pref).push(a); }
for (const [p, as] of prefs) { await mkdir(new URL(prefSlug(p) + '/', out), { recursive: true }); await writeFile(new URL(prefSlug(p) + '/index.html', out), prefPage(p, as)); }

// Οι σελίδες που δεν φτιάχνει αυτό το script (αρχική, Σχετικά, Απόρρητο, οδηγός, 404) παίρνουν κι αυτές την ίδια έκδοση του CSS
// Αρχική: μια πρόταση με τους σημερινούς αριθμούς μέσα στο HTML (για τη Google και πριν φορτώσουν τα ζωντανά νούμερα)
{
  const tod = [...greece, ...patra].map((p) => (p.slots || []).filter((x) => x.from.slice(0, 10) === TODAY)).filter((sl) => sl.length);
  const nd = tod.filter((sl) => sl.some((x) => x.type === 'duty')).length, ne = tod.length - nd;
  const nh = (hdata.hospitals || []).filter((h) => h.slots.some((x) => x.from.slice(0, 10) <= TODAY && x.to.slice(0, 10) >= TODAY)).length;
  const fmt = (n) => n.toLocaleString('el-GR');
  const txt = tod.length ? `Σήμερα, ${dayTag}, εφημερεύουν <b>${fmt(nd)}</b> φαρμακεία σε όλη την Ελλάδα${ne ? ` και άλλα <b>${fmt(ne)}</b> έχουν διευρυμένο ωράριο` : ''}${nh ? `· εφημερεύουν και <b>${fmt(nh)}</b> νοσοκομεία` : ''}.` : 'Οι εφημερίες για σήμερα σε όλη την Ελλάδα.';
  const u = new URL('index.html', ROOT), h = await readFile(u, 'utf8');
  const cities = `\n  <h2>Εφημερεύοντα φαρμακεία ανά πόλη</h2>\n${cityGroups('h3')}\n<p><a href="/efimeries/"><b>Όλες οι περιοχές (${list.length})</b></a></p>\n`;
  await writeFile(u, h.replace(/(<p class="stat" id="statS">)[\s\S]*?(<\/p>)/, (m, a, b) => a + txt + b).replace(/(<div class="in" id="cities">)[\s\S]*?(<\/div><\/section>)/, (m, a, b) => a + cities + b).replace(/(<span id="nAreas">)\d+(<\/span>)/, `$1${list.length}$2`));
  // Συχνές ερωτήσεις της αρχικής και ως δομημένα δεδομένα (FAQPage), από τα ίδια <details>, για να μένουν πάντα ίδια
  {
    const h2 = await readFile(u, 'utf8'), txt = (x) => x.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
    const qa = [...h2.matchAll(/<details><summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g)].map((m) => ({ '@type': 'Question', name: txt(m[1]), acceptedAnswer: { '@type': 'Answer', text: txt(m[2]) } }));
    const ld = `<script type="application/ld+json" id="faqld">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: qa }).replace(/</g, '\\u003c')}</script>`;
    if (qa.length) await writeFile(u, h2.includes('id="faqld"') ? h2.replace(/<script type="application\/ld\+json" id="faqld">[\s\S]*?<\/script>/, () => ld) : h2.replace('</body>', () => ld + '\n</body>'));
  }
}

for (const f of ['index.html', 'about.html', 'privacy.html', 'odigos.html', '404.html']) {
  const u = new URL(f, ROOT), h = await readFile(u, 'utf8').catch(() => null);
  if (h) await writeFile(u, h.replace(/(href="\/?pages\.css)(\?v=[0-9a-f]*)?"/g, `$1?v=${CSSV}"`));
}

const urls = ['/', '/xartis/', '/efimeries/', '/efimeries/argies/', ...[...new Set(list.map((a) => a.pref))].map((p) => `/efimeries/${prefSlug(p)}/`), ...list.filter((a) => !a.thin).map((a) => `/efimeries/${a.slug}/`), ...Object.keys(HCITY).map((k) => (k ? `/nosokomeia/${HCITY[k][0]}/` : '/nosokomeia/')), ...Object.keys(HCITY).filter(Boolean).flatMap((k) => clinicsOf(k).map((c) => `/nosokomeia/${HCITY[k][0]}/${clinicSlug(c)}/`)), '/nosokomeia/xartis/', '/en/', '/en/guide/', '/en/hospitals/', ...EN_LIST.map(([a]) => `/en/pharmacies/${a.slug}/`), '/odigoi/', ...GUIDES.map((g) => `/odigoi/${g.slug}/`), '/odigos.html', '/widget/', '/about.html', '/privacy.html', '/oroi.html'];
// lastmod: πότε άλλαξε πραγματικά το περιεχόμενο κάθε σελίδας (data/lastmod.json: αποτύπωμα και ώρα). Με αυτό αποφασίζει η Google
// ποιες να ξαναδιαβάσει, και το εμπιστεύεται μόνο αν είναι σωστό. Δεν μετράνε η ώρα της τελευταίας ανάγνωσης («u») και οι εκδόσεις των css/js.
const isoAth = (t) => { const u = Date.parse(t + ':00Z'), h = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Athens', hour: '2-digit', hourCycle: 'h23' }).format(u) - new Date(u).getUTCHours(); return `${t}:00+0${(h + 24) % 24}:00`; };
const stamps = await readJson('data/lastmod.json', {}), stamps2 = {};
async function modOf(u) {
  const html = await readFile(new URL('.' + u + (u.endsWith('/') ? 'index.html' : ''), ROOT), 'utf8').catch(() => '');
  const h = createHash('sha1').update(html.replace(/\.(css|js)\?v=[0-9a-f]*/g, '.$1').replace(/("rota">\{"d":"[^"]*","u":")[^"]*/, '$1')).digest('hex').slice(0, 10);
  stamps2[u] = stamps[u]?.[0] === h ? stamps[u] : [h, NOW];
  return stamps2[u][1];
}
const mods = new Map(); for (const u of urls) mods.set(u, await modOf(u));
await writeFile(new URL('data/lastmod.json', ROOT), JSON.stringify(stamps2));
await writeFile(new URL('sitemap.xml', ROOT), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${SITE}${u}</loc><lastmod>${isoAth(mods.get(u))}</lastmod></url>`).join('\n')}
</urlset>
`);
// feed.xml: οι περιοχές που ενημερώθηκαν τελευταίες. Το διαβάζει η Google (είναι και στο robots.txt) για να βρίσκει γρήγορα τι άλλαξε· το loop.yml την ειδοποιεί μέσω WebSub.
{
  const hm = (t) => t.slice(11, 16), fresh = list.filter((a) => !a.thin && pharmsOf([a.slug]).some((p) => daySlots(p).length)).map((a) => [mods.get(`/efimeries/${a.slug}/`), a]).sort((x, y) => y[0].localeCompare(x[0]) || y[1].roster.length - x[1].roster.length).slice(0, 150);
  const entry = ([t, a]) => {
    const ps = pharmsOf([a.slug]).map((p) => [p, daySlots(p)]).filter((x) => x[1].length).sort((x, y) => x[1][0].from.localeCompare(y[1][0].from));
    return `<entry><title>Εφημερεύοντα φαρμακεία ${esc(a.name)}, ${dayTag}</title><link href="${SITE}/efimeries/${a.slug}/"/><id>${SITE}/efimeries/${a.slug}/</id><updated>${isoAth(t)}</updated><summary>${esc(ps.slice(0, 8).map(([p, sl]) => `${p.name} (${sl.map((x) => hm(x.from) + '–' + hm(x.to)).join(', ')})`).join(', '))}${ps.length > 8 ? ` και άλλα ${ps.length - 8}` : ''}</summary></entry>`;
  };
  await writeFile(new URL('feed.xml', ROOT), `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="el">
<title>Εφημερεύοντα φαρμακεία σήμερα – Ανοιχτά Φαρμακεία</title>
<link rel="alternate" type="text/html" href="${SITE}/"/>
<link rel="self" type="application/atom+xml" href="${SITE}/feed.xml"/>
<link rel="hub" href="https://pubsubhubbub.appspot.com/"/>
<id>${SITE}/</id>
<updated>${isoAth(fresh[0]?.[0] || NOW)}</updated>
<author><name>Ανοιχτά Φαρμακεία</name></author>
${fresh.map(entry).join('\n')}
</feed>
`);
}
console.log(`Χωρίς περιεχόμενο (noindex): ${list.filter((a) => a.thin).length}`);
console.log(`Αγγλικά: /en/ + /en/hospitals/ + ${EN_LIST.length} προορισμοί (${Object.keys(EN_AREAS).filter((k) => !enOf.has(k)).join(', ') || 'κανένας'} λείπουν)`);
console.log(`OK: ${list.length} σελίδες περιοχών (${withC.length} με θέση, ${list.reduce((s, a) => s + a.shops.length, 0)} φαρμακεία στις λίστες) + /efimeries/ + sitemap.xml`);
