// Σελίδες ανά περιοχή για τη Google: /efimeries/ (όλες οι περιοχές) και /efimeries/<περιοχή>/
// Το σταθερό κείμενο (τίτλος, φαρμακεία της περιοχής, κοντινές περιοχές) γράφεται εδώ.
// Οι εφημερίες της ημέρας φορτώνονται ζωντανά στη σελίδα από το efimeries/area.js (ίδια δεδομένα με τον χάρτη).
// Ξαναφτιάχνει και το sitemap.xml.   Τρέξιμο: node scripts/seo.mjs
import { readFile, writeFile, mkdir, readdir, rm } from 'node:fs/promises';

const ROOT = new URL('../', import.meta.url);
const SITE = 'https://anoixtafarmakeia.gr';
const ADS = 'ca-pub-9034108335136717'; // Google AdSense (δημόσιο)
const CF = '8d05bf1d312e4c21b231c05e9d08e3b6'; // Cloudflare Web Analytics (δημόσιο)
const P = 'M6.5 1h5v5.5H17v5h-5.5V17h-5v-5.5H1v-5h5.5z';
const readJson = async (p, d) => { try { return JSON.parse(await readFile(new URL(p, ROOT), 'utf8')); } catch { return d; } };
import { tidyKit } from './names.mjs';
import { NOMOS } from './hospitals.mjs';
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
const TODAY = (() => { const o = {}; for (const x of new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Athens', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date())) o[x.type] = x.value; return `${o.year}-${o.month}-${o.day}`; })();
const DAYS = ['Κυριακή', 'Δευτέρα', 'Τρίτη', 'Τετάρτη', 'Πέμπτη', 'Παρασκευή', 'Σάββατο'];
const dayTag = (() => { const d = new Date(TODAY + 'T12:00:00Z'); return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()}/${d.getUTCMonth() + 1}`; })();

// ---- δεδομένα ----
const areas = (await readJson('data/areas.json', { items: [] })).items;
if (areas.length < 50) throw new Error('Λίγες περιοχές στο areas.json: ' + areas.length);
const greece = (await readJson('data/greece.json', { pharmacies: [] })).pharmacies;
const patra = (await readJson('data/patra.json', { pharmacies: [] })).pharmacies.map((p) => ({ ...p, r: 'patra' }));
const all = (await readJson('data/all.json', { items: [] })).items;
const towns = await readJson('data/towns.json', []);
const roster = await readJson('data/roster.json', {});
const rosterBy = {};
for (const [id, o] of Object.entries(roster)) (rosterBy[o.r] ||= []).push({ id, ...o });

// Κέντρο κάθε περιοχής: ο «μέσος» των φαρμακείων της που εφημερεύουν· αλλιώς από τη λίστα πόλεων
const pts = {};
for (const p of [...greece, ...patra]) if (p.lat != null) (pts[p.r] ||= []).push([p.lat, p.lng]);
const list = areas.map((a) => {
  let c = null, rad = 4;
  const ps = pts[a.slug];
  if (ps?.length) {
    c = [median(ps.map((x) => x[0])), median(ps.map((x) => x[1]))];
    const d = ps.map((x) => km(c, x)).sort((x, y) => x - y);
    rad = Math.min(12, Math.max(1.5, d[Math.floor(d.length * 0.85)] || 0));
  } else {
    const t = towns.find((t) => norm(t.n) === norm(a.name) && (!t.p || t.p === a.pref));
    if (t) c = t.c;
  }
  if (a.slug === 'patra') { c = [38.2466, 21.7346]; rad = Math.max(rad, 5); }
  return { ...a, c, rad, pref2: prefName(a.pref), shops: [] };
});
const withC = list.filter((a) => a.c);

// Όλα τα φαρμακεία (OpenStreetMap + Overture): το καθένα στην πιο κοντινή περιοχή, αν είναι μέσα στην ακτίνα της
for (const [lat, lng, name, street, town, phone] of all) {
  let best = null, bd = 1e9;
  for (const a of withC) { const d = km(a.c, [lat, lng]); if (d < bd) { bd = d; best = a; } }
  if (!best || bd > best.rad) continue;
  const n = fixSigma((name || '').trim()), s = fixSigma((street || '').trim());
  if (!s && /^φαρμακ/i.test(norm(n))) continue; // σκέτο «Φαρμακείο» χωρίς διεύθυνση: δεν λέει τίποτα
  best.shops.push({ n: tidy.name(n) || 'Φαρμακείο', s: tidy.street(s), t: fixSigma((town || '').trim()), ph: phone, d: bd, lat, lng });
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
for (const p of [...greece, ...patra]) (bySlug[p.r] ||= []).push(p);
function todayList(slugs) {
  const ps = slugs.flatMap((sl) => bySlug[sl] || []).map((p) => [p, (p.slots || []).filter((x) => x.from.slice(0, 10) === TODAY)]).filter((x) => x[1].length);
  if (!ps.length) return '';
  const hm = (t) => t.slice(11, 16);
  ps.sort((a, b) => a[1][0].from.localeCompare(b[1][0].from) || a[0].name.localeCompare(b[0].name, 'el'));
  const li = ([p, sl]) => `<li class="ph"><div class="t"><b>${esc(p.name)}</b></div><div class="a">${esc([p.address, p.area, slugs.length > 1 ? p.town : ''].filter(Boolean).join(', '))}</div><div class="m">${sl.map((x) => `<span class="kb ${x.type === 'duty' ? 'kd' : 'ke'}">${x.type === 'duty' ? 'Εφημερία' : 'Διευρυμένο'}</span> ${hm(x.from)} – ${hm(x.to)}`).join('<span class="sep"></span>')}${p.phone ? `<span class="sep"></span><a href="tel:${esc(p.phone.replace(/[^\d+]/g, ''))}">${esc(phoneFmt(p.phone))}</a>` : ''}</div></li>`;
  return `<h2>Πρόγραμμα σήμερα, ${dayTag}</h2><ul class="phs">${ps.slice(0, 60).map(li).join('')}</ul>${ps.length > 60 ? `<p class="muted small">και άλλα ${ps.length - 60} στον <a href="/xartis/">χάρτη</a>.</p>` : ''}`;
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
  return `<p class="box hbox"><span class="hb">H</span><span>Χρειάζεσαι γιατρό; ${link}, ή δες τον <a href="/nosokomeia/xartis/">χάρτη νοσοκομείων</a>. Σε επείγον: <a href="tel:166"><b>166</b></a>.</span></p>`;
}

// ---- κοινά κομμάτια ----
const head = ({ title, desc, path, jsonld, jsonld2, noindex }) => `<!doctype html>
<html lang="el">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#FFFFFF">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0E1513">
<link rel="preload" href="/fonts/commissioner-greek.woff2" as="font" type="font/woff2" crossorigin>
<link rel="canonical" href="${SITE}${path}">${noindex ? '\n<meta name="robots" content="noindex,follow">' : ''}
<meta property="og:type" content="website">
<meta property="og:site_name" content="Ανοιχτά Φαρμακεία">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}${path}">
<meta property="og:image" content="${SITE}/icons/og.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/icons/favicon-96.png" type="image/png" sizes="96x96">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
<link rel="manifest" href="/manifest.webmanifest">
<script async src="https://www.googletagmanager.com/gtag/js?id=G-FSMVCGVBW1"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',wait_for_update:500});gtag('js',new Date());gtag('config','G-FSMVCGVBW1');</script>
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADS}" crossorigin="anonymous"></script>
<link rel="stylesheet" href="/pages.css">
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld)}</script>\n` : ''}${jsonld2 ? `<script type="application/ld+json">${JSON.stringify(jsonld2).replace(/</g, '\\u003c')}</script>\n` : ''}</head>`;
const top = (mapHref) => `<header><div class="bar">
  <a class="home" href="/"><i><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="${P}" stroke="#4ADE80" stroke-width="1.35"/><path d="${P}" stroke="#E6FFEF" stroke-width=".45"/></svg></i>Ανοιχτά Φαρμακεία</a>
  <a class="hos" href="/nosokomeia/"><i>H</i>Νοσοκομεία</a>
  <a class="map" href="${mapHref}">Χάρτης</a>
</div></header>`;
const foot = `<p class="rep">Βρήκες λάθος (κλειστό φαρμακείο, λάθος τηλέφωνο ή διεύθυνση); Γράψε μας στο <a href="mailto:info@anoixtafarmakeia.gr?subject=${encodeURIComponent('Αναφορά λάθους')}">info@anoixtafarmakeia.gr</a></p><footer><a href="/">Αρχική</a><a href="/xartis/">Χάρτης</a><a href="/efimeries/">Εφημερίες ανά περιοχή</a><a href="/nosokomeia/">Νοσοκομεία</a><a href="/odigoi/">Οδηγοί</a><a href="/about.html">Σχετικά &amp; επικοινωνία</a><a href="/privacy.html">Πολιτική απορρήτου</a><span>© 2026 anoixtafarmakeia.gr</span></footer>
<!-- Cloudflare Web Analytics: πόσοι μπαίνουν (χωρίς cookies) --><script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "${CF}"}'></script><!-- End Cloudflare Web Analytics -->`;
const crumbs = (items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + path })) });
const mapLink = (a) => a.c ? `/xartis/?c=${a.c[0].toFixed(4)},${a.c[1].toFixed(4)}` : '/xartis/';

// ---- σελίδα περιοχής ----
function areaPage(a) {
  const path = `/efimeries/${a.slug}/`;
  const title = `Εφημερεύοντα φαρμακεία ${a.name} – ${dayTag} | διανυκτερεύοντα, ανοιχτά τώρα`;
  const nAll = a.roster.length + a.total;
  const desc = `Εφημερεύοντα και διανυκτερεύοντα φαρμακεία ${a.name} σήμερα και αύριο: ποια είναι ανοιχτά τώρα και ως τι ώρα, με διεύθυνση, τηλέφωνο και οδηγίες${nAll > 3 ? ` για ${nAll} φαρμακεία της περιοχής` : ''}. Ενημερώνεται αυτόματα κάθε μέρα.`;
  const kinds = (o) => o.k.includes('d') && o.k.includes('e') ? 'εφημερίες και διευρυμένο ωράριο' : o.k.includes('d') ? 'εφημερίες' : 'διευρυμένο ωράριο';
  const rost = a.roster.map((o) => `<li><b>${esc(o.n)}</b>${o.a ? ' — ' + esc(o.a) : ''}${o.ar && !o.a.includes(o.ar) ? ', ' + esc(o.ar) : ''}${o.ph ? `<span class="sep"></span><a href="tel:${esc(o.ph.replace(/[^\d+]/g, ''))}">${esc(phoneFmt(o.ph))}</a>` : ''} <span class="kb ${o.k.includes('d') ? 'kd' : 'ke'}">${kinds(o)}</span></li>`).join('\n');
  const ldList = a.roster.length ? { '@context': 'https://schema.org', '@type': 'ItemList', name: `Φαρμακεία με εφημερίες: ${a.name}`, itemListElement: a.roster.slice(0, 100).map((o, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': 'Pharmacy', name: o.n, ...(o.ph ? { telephone: '+30' + o.ph.replace(/\D/g, '') } : {}), address: { '@type': 'PostalAddress', streetAddress: o.a, addressLocality: o.ar || a.name, addressCountry: 'GR' }, ...(o.lat != null ? { geo: { '@type': 'GeoCoordinates', latitude: o.lat, longitude: o.lng } } : {}) } })) } : null;
  a.thin = !a.roster.length && a.total < 3;
  const full = a.shops.filter((s) => s.s || s.ph), bare = a.shops.filter((s) => !s.s && !s.ph);
  const shops = full.map((s) => `<li><b>${esc(s.n)}</b>${s.s ? ' — ' + esc(s.s) : ''}${s.t && norm(s.t) !== norm(a.name) ? ', ' + esc(s.t) : ''}${s.ph ? `<span class="sep"></span><a href="tel:${esc(s.ph.replace(/[^\d+]/g, ''))}">${esc(phoneFmt(s.ph))}</a>` : ''}</li>`).join('\n');
  const near = a.near.map((b) => `<a href="/efimeries/${b.slug}/">${esc(b.name)}</a>`).join('');
  return `${head({ title, desc, path, jsonld: crumbs([['Ανοιχτά Φαρμακεία', '/'], ['Εφημερίες ανά περιοχή', '/efimeries/'], [a.name, path]]), jsonld2: ldList, noindex: a.thin })}
<body data-slug="${esc(a.slug)}">
${top(mapLink(a))}
<main>
<nav class="crumbs"><a href="/efimeries/">Εφημερίες ανά περιοχή</a> › <a href="/efimeries/${prefSlug(a.pref)}/">Νομός ${esc(a.pref2)}</a></nav>
<h1>Εφημερεύοντα φαρμακεία ${esc(a.name)}</h1>
<p class="lead">Ποια φαρμακεία εφημερεύουν και διανυκτερεύουν σήμερα και ποια είναι ανοιχτά αυτή τη στιγμή — ${esc(a.name)}, <a href="/efimeries/${prefSlug(a.pref)}/">νομός ${esc(a.pref2)}</a>. Με διευθύνσεις, τηλέφωνα και ωράρια.</p>
<a class="cta" href="${mapLink(a)}">Δες τα στον χάρτη</a>

<section id="live" aria-live="polite">
${todayList([a.slug]) || `<p class="muted" id="live-msg">Εδώ εμφανίζονται αυτόματα τα φαρμακεία που εφημερεύουν σήμερα και αύριο στην περιοχή ${esc(a.name)}, με το ωράριό τους και αν είναι ανοιχτά αυτή τη στιγμή.</p>`}
<noscript><p>Για να δεις τις σημερινές εφημερίες άνοιξε τον <a href="${mapLink(a)}">χάρτη</a>.</p></noscript>
</section>

${hospBox(a.c)}
<h2>Πώς λειτουργούν οι εφημερίες εδώ</h2>
<p>Το πρόγραμμα των εφημεριών για την περιοχή ${esc(a.name)} το ορίζει ο τοπικός Φαρμακευτικός Σύλλογος. Κάθε μέρα μερικά φαρμακεία μένουν ανοιχτά και μετά το κανονικό ωράριο (εφημερία), και κάποια από αυτά όλη τη νύχτα (διανυκτερεύοντα), ενώ κάποια άλλα έχουν <b>διευρυμένο ωράριο</b>, δηλαδή ανοιχτά συνεχόμενα από το πρωί ως το βράδυ. Η λίστα πιο πάνω ενημερώνεται αυτόματα πολλές φορές την ημέρα. Επειδή το πρόγραμμα αλλάζει καμιά φορά τελευταία στιγμή, καλό είναι να τηλεφωνείς πριν πας. Περισσότερα στον <a href="/odigos.html">οδηγό εφημεριών</a>.</p>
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
</ul>${bare.length ? `<p class="muted small">Χωρίς διεύθυνση ή τηλέφωνο στα δεδομένα μας: ${bare.map((x) => esc(x.n)).join(', ')}.</p>` : ''}` : ''}
${near ? `
<h2>Κοντινές περιοχές</h2>
<div class="chips">${near}</div>` : ''}
</main>
${foot}
<script src="/efimeries/area.js" defer></script>
</body>
</html>
`;
}

// ---- σελίδα με όλες τις περιοχές ----
function indexPage() {
  const groups = new Map();
  for (const a of list) { if (!groups.has(a.pref)) groups.set(a.pref, []); groups.get(a.pref).push(a); }
  const sorted = [...groups].sort((x, y) => prefName(x[0]).localeCompare(prefName(y[0]), 'el'));
  const big = ['athina', 'thessaloniki', 'patra', 'irakleio', 'larisa', 'bolos', 'ioannina', 'trikala', 'xania', 'lamia', 'kalamata', 'serres', 'peristeri', 'glyfada'];
  const bigLinks = big.map((s) => list.find((a) => a.slug === s)).filter(Boolean).map((a) => `<a href="/efimeries/${a.slug}/">${esc(a.name)}</a>`).join('');
  const body = sorted.map(([p, as]) => `<section class="pref" id="${esc(p)}">
<h2><a href="/efimeries/${prefSlug(p)}/">Νομός ${esc(prefName(p))}</a></h2>
<div class="chips">${as.sort((x, y) => x.name.localeCompare(y.name, 'el')).map((a) => `<a href="/efimeries/${a.slug}/">${esc(a.name)}</a>`).join('')}</div>
</section>`).join('\n');
  const path = '/efimeries/';
  return `${head({ title: 'Εφημερεύοντα φαρμακεία σε όλη την Ελλάδα, ανά περιοχή | Ανοιχτά Φαρμακεία', desc: `Διάλεξε περιοχή και δες ποια φαρμακεία εφημερεύουν σήμερα και ποια είναι ανοιχτά τώρα. ${list.length} περιοχές σε ${groups.size} νομούς.`, path, jsonld: crumbs([['Ανοιχτά Φαρμακεία', '/'], ['Εφημερίες ανά περιοχή', path]]) })}
<body>
${top('/xartis/')}
<main>
<h1>Εφημερεύοντα φαρμακεία ανά περιοχή</h1>
<p class="lead">Διάλεξε την περιοχή σου για να δεις ποια φαρμακεία εφημερεύουν σήμερα και ποια είναι ανοιχτά τώρα. ${list.length} περιοχές σε ${groups.size} νομούς. Ή άνοιξε τον <a href="/xartis/">χάρτη</a> για τα πιο κοντινά σου.</p>
<h2>Μεγάλες πόλεις</h2>
<div class="chips">${bigLinks}</div>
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
  const title = `Εφημερεύοντα φαρμακεία νομού ${name} – ${dayTag} | διανυκτερεύοντα, ανοιχτά τώρα`;
  const desc = `Εφημερεύοντα και διανυκτερεύοντα φαρμακεία σε όλο τον νομό ${name} σήμερα και αύριο: ${as.length} περιοχές${nRost ? `, ${nRost} φαρμακεία με εφημερίες` : ''}, με ωράρια, τηλέφωνα και οδηγίες.`;
  const c = as.filter((a) => a.c), mid = c.length ? [median(c.map((a) => a.c[0])), median(c.map((a) => a.c[1]))] : null;
  const mapHref = mid ? `/xartis/?c=${mid[0].toFixed(4)},${mid[1].toFixed(4)}` : '/xartis/';
  return `${head({ title, desc, path, jsonld: crumbs([['Ανοιχτά Φαρμακεία', '/'], ['Εφημερίες ανά περιοχή', '/efimeries/'], ['Νομός ' + name, path]]) })}
<body data-slugs="${esc(as.map((a) => a.slug).join(','))}">
${top(mapHref)}
<main>
<nav class="crumbs"><a href="/efimeries/">Εφημερίες ανά περιοχή</a></nav>
<h1>Εφημερεύοντα φαρμακεία νομού ${esc(name)}</h1>
<p class="lead">Ποια φαρμακεία εφημερεύουν και διανυκτερεύουν σήμερα σε όλο τον νομό ${esc(name)} και ποια είναι ανοιχτά αυτή τη στιγμή. Διάλεξε περιοχή για πιο αναλυτικά.</p>
<h2>Περιοχές του νομού (${as.length})</h2>
<div class="chips">${sorted.map((a) => `<a href="/efimeries/${a.slug}/">${esc(a.name)}</a>`).join('')}</div>
<a class="cta" href="${mapHref}" style="margin-top:8px">Δες τα στον χάρτη</a>
<section id="live" aria-live="polite">
${todayList(as.map((a) => a.slug)) || `<p class="muted">Εδώ εμφανίζονται αυτόματα τα φαρμακεία που εφημερεύουν σήμερα και αύριο σε όλο τον νομό ${esc(name)}, με το ωράριό τους και αν είναι ανοιχτά αυτή τη στιγμή.</p>`}
<noscript><p>Για τις σημερινές εφημερίες διάλεξε περιοχή πιο πάνω ή άνοιξε τον <a href="${mapHref}">χάρτη</a>.</p></noscript>
</section>
${hospBox(mid)}
<h2>Πώς λειτουργούν οι εφημερίες</h2>
<p>Τα προγράμματα εφημεριών τα ορίζουν οι Φαρμακευτικοί Σύλλογοι. Κάθε μέρα κάποια φαρμακεία μένουν ανοιχτά μετά το κανονικό ωράριο, το βράδυ, τη νύχτα, τα Σαββατοκύριακα και τις αργίες. Πάρε τηλέφωνο πριν πας, γιατί καμιά φορά αλλάζουν τελευταία στιγμή. Περισσότερα στον <a href="/odigos.html">οδηγό εφημεριών</a> και στο <a href="/odigoi/orario-farmakeion/">ωράριο φαρμακείων</a>.</p>
</main>
${foot}
<script src="/efimeries/area.js" defer></script>
</body>
</html>
`;
}


// ---- εφημερεύοντα νοσοκομεία (/nosokomeia/) ----
const HCITY = { '': ['', '', ''], ...HPAGE };
function hospPage(vk) {
  const [slug, name, inName] = HCITY[vk];
  const path = vk ? `/nosokomeia/${slug}/` : '/nosokomeia/';
  const hs = (hdata.hospitals || []).filter((h) => !vk || h.city === vk);
  const clin = [...new Set(hs.flatMap((h) => h.slots.flatMap((x) => x.clinics)))].sort((a, b) => a.localeCompare(b, 'el'));
  const towns = [...new Set(hs.map((h) => h.town).filter(Boolean).map((t) => t.charAt(0) + t.slice(1).toLowerCase().replace(/σ$/, 'ς')))].filter((t) => t !== name).slice(0, 4);
  const tw = vk && vk.startsWith('nomos-') && towns.length ? ` (${towns.join(', ')})` : '';
  const title = vk ? `Εφημερεύοντα νοσοκομεία ${name}${tw} – ${dayTag} | κλινικές, ώρες` : `Εφημερεύοντα νοσοκομεία σήμερα – ${dayTag} | όλη η Ελλάδα`;
  const desc = vk ? `Ποια νοσοκομεία εφημερεύουν σήμερα ${inName}${tw}: κλινικές (παθολογική, χειρουργική, παιδιατρική κ.ά.), ώρες, διεύθυνση, τηλέφωνο και οδηγίες. Ενημερώνεται αυτόματα.` : `Ποια νοσοκομεία εφημερεύουν σήμερα σε όλη την Ελλάδα (${hcities.length} περιοχές), ανά κλινική, με ώρες και τηλέφωνα.`;
  const others = Object.entries(HCITY).filter(([k]) => k && k !== vk).map(([, [sl, n]]) => `<a href="/nosokomeia/${sl}/">${esc(n)}</a>`).join('');
  const area = vk && list.find((a) => a.slug === slug);
  const ld = hs.length ? { '@context': 'https://schema.org', '@type': 'ItemList', name: title, itemListElement: hs.slice(0, 60).map((h, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': 'Hospital', name: h.name, ...(h.phone ? { telephone: '+30' + h.phone } : {}), address: { '@type': 'PostalAddress', streetAddress: h.address, addressLocality: h.town, addressCountry: 'GR' }, ...(h.lat != null ? { geo: { '@type': 'GeoCoordinates', latitude: h.lat, longitude: h.lng } } : {}) } })) } : null;
  return `${head({ title, desc, path, jsonld: crumbs([['Ανοιχτά Φαρμακεία', '/'], ['Εφημερεύοντα νοσοκομεία', '/nosokomeia/'], ...(vk ? [[name, path]] : [])]), jsonld2: ld })}
<body${vk ? ` data-city="${vk}"` : ''}>
${top('/xartis/')}
<main>
${vk ? '<nav class="crumbs"><a href="/nosokomeia/">Εφημερεύοντα νοσοκομεία</a></nav>' : ''}
<h1>Εφημερεύοντα νοσοκομεία ${vk ? esc(name) : 'σήμερα'}</h1>
<p class="lead">${vk ? `Ποια νοσοκομεία εφημερεύουν σήμερα ${esc(inName)}${esc(tw)} και για ποιες κλινικές, με ώρες, τηλέφωνο και οδηγίες.` : 'Ποια νοσοκομεία εφημερεύουν σήμερα σε όλη την Ελλάδα, για ποιες κλινικές και ως τι ώρα.'} Διάλεξε κλινική για να δεις μόνο όσα σε αφορούν.</p>
<div class="box"><b>Σε επείγον μην ψάχνεις: πάρε 166 (ΕΚΑΒ) ή 112.</b> Για δηλητηρίαση: 210 7793777.</div>
<a class="cta blue" href="/nosokomeia/xartis/" style="margin-top:4px">Δες τα στον χάρτη νοσοκομείων</a>
<section id="live" aria-live="polite">
<p class="muted">Εδώ εμφανίζονται αυτόματα τα νοσοκομεία που εφημερεύουν σήμερα${vk ? ' ' + esc(inName) : ''}, ανά κλινική και ώρα.</p>
<noscript><p>Η λίστα θέλει JavaScript για να δείξει τη σημερινή εφημερία.</p></noscript>
</section>
${hs.length ? `<h2>Νοσοκομεία με εφημερίες${vk ? ' ' + esc(name) : ''} (${hs.length})</h2>
<ul class="shops">${hs.map((h) => `<li><b>${esc(h.name)}</b>${h.address ? ' — ' + esc(h.address) : ''}${h.phone ? `<span class="sep"></span><a href="tel:${esc(h.phone)}">${esc(phoneFmt(h.phone))}</a>` : ''}</li>`).join('\n')}</ul>` : ''}
${clin.length ? `<h2>Κλινικές που εφημερεύουν</h2><p>${esc(clin.join(', '))}.</p>` : ''}
<h2>Πώς λειτουργούν οι εφημερίες νοσοκομείων</h2>
<p>Κάθε μέρα ορισμένα νοσοκομεία «εφημερεύουν»: δέχονται έκτακτα περιστατικά για συγκεκριμένες κλινικές, συνήθως από τις 08:00 ως τις 08:00 της επόμενης μέρας. Δεν εφημερεύουν όλα για όλες τις ειδικότητες, γι' αυτό διάλεξε την κλινική που χρειάζεσαι. Το πρόγραμμα αλλάζει καμιά φορά, οπότε καλό είναι να τηλεφωνείς. Για κάτι σοβαρό, κάλεσε το <b>166</b>.</p>
${area ? `<p>Χρειάζεσαι και φαρμακείο; Δες τα <a href="/efimeries/${area.slug}/">εφημερεύοντα φαρμακεία ${esc(area.name)}</a>.</p>` : '<p>Χρειάζεσαι φαρμακείο; Δες τα <a href="/">ανοιχτά φαρμακεία κοντά σου</a>.</p>'}
<h2>${vk ? 'Άλλες περιοχές' : 'Περιοχές'}</h2>
<div class="chips">${others}</div>
</main>
${foot}
<script src="/nosokomeia/hosp.js" defer></script>
</body>
</html>
`;
}

// ---- οδηγοί (/odigoi/) ----
const GUIDES = [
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
  { slug: 'orario-farmakeion', title: 'Ωράρια φαρμακείων: πότε είναι ανοιχτά', desc: 'Ποιο είναι το συνηθισμένο ωράριο των φαρμακείων στην Ελλάδα, τι είναι το διευρυμένο ωράριο και τι ισχύει τις Κυριακές, τις αργίες και τη νύχτα.', read: 3, body: `
<p class="lead">Τα φαρμακεία δεν έχουν όλα το ίδιο ωράριο. Δες εδώ τι ισχύει συνήθως και πώς βρίσκεις ανοιχτό όταν τα περισσότερα είναι κλειστά.</p>
<h2>Το συνηθισμένο ωράριο</h2>
<p>Τα περισσότερα φαρμακεία έχουν το ωράριο των καταστημάτων της περιοχής τους. Ένα συνηθισμένο πρόγραμμα είναι:</p>
<ul><li><b>Δευτέρα και Τετάρτη:</b> πρωί μόνο, περίπου 08:00–14:30</li><li><b>Τρίτη, Πέμπτη, Παρασκευή:</b> πρωί και απόγευμα, περίπου 08:00–14:00 και 17:30–21:00</li><li><b>Σάββατο, Κυριακή και αργίες:</b> κλειστά, εκτός από όσα εφημερεύουν</li></ul>
<p>Οι ώρες αλλάζουν λίγο από πόλη σε πόλη και το καλοκαίρι. Για ένα συγκεκριμένο φαρμακείο, το πιο σίγουρο είναι ένα τηλεφώνημα.</p>
<h2>Διευρυμένο ωράριο</h2>
<p>Κάποια φαρμακεία μένουν ανοιχτά <b>συνεχόμενα</b>, συνήθως από το πρωί ως το βράδυ, χωρίς μεσημεριανό διάλειμμα. Αυτά λέγονται φαρμακεία διευρυμένου ωραρίου. Είναι πολύ βολικά το μεσημέρι και τα απογεύματα της Δευτέρας και της Τετάρτης.</p>
<h2>Εφημερίες</h2>
<p>Για να υπάρχει πάντα κάποιο ανοιχτό, ο τοπικός Φαρμακευτικός Σύλλογος ορίζει κάθε μέρα ποια φαρμακεία θα <b>εφημερεύουν</b>: θα μένουν ανοιχτά και έξω από το κανονικό ωράριο, το βράδυ, τη νύχτα, τα Σαββατοκύριακα και τις αργίες. Σε μεγάλες πόλεις κάποια εφημερεύουν όλη τη νύχτα. Σε μικρά μέρη μπορεί να εφημερεύει μόνο ένα για όλη την περιοχή.</p>
<h2>Πώς βρίσκεις ποιο είναι ανοιχτό τώρα</h2>
<p>Στην <a href="/">αρχική σελίδα</a> πάτα «Βρες τα πιο κοντινά μου» και βλέπεις αμέσως ποια είναι ανοιχτά αυτή τη στιγμή και ως τι ώρα. Ή διάλεξε την <a href="/efimeries/">περιοχή σου</a> για το πρόγραμμα σήμερα και αύριο. Επειδή οι εφημερίες αλλάζουν καμιά φορά τελευταία στιγμή, πάρε τηλέφωνο πριν πας.</p>` },
  { slug: 'farmakeio-stis-diakopes', title: 'Φαρμακείο σε διακοπές, νησί ή Κυριακή', desc: 'Πώς βρίσκεις ανοιχτό φαρμακείο όταν είσαι σε άγνωστο μέρος, σε νησί, σε χωριό ή Κυριακή, και τι να έχεις μαζί σου στις διακοπές.', read: 2, body: `
<p class="lead">Σε άγνωστο μέρος δεν ξέρεις πού είναι το φαρμακείο ούτε ποιο εφημερεύει. Λίγα πράγματα που βοηθάνε.</p>
<h2>Βρες το πιο κοντινό ανοιχτό</h2>
<p>Άνοιξε το <a href="/">anoixtafarmakeia.gr</a> και πάτα «Βρες τα πιο κοντινά μου». Βλέπεις τα ανοιχτά φαρμακεία γύρω σου, πόσο μακριά είναι και οδηγίες για να πας. Αν δεν θες να δώσεις τοποθεσία, γράψε το όνομα του χωριού ή της πόλης.</p>
<h2>Νησιά και μικρά χωριά</h2>
<ul><li>Σε μικρά νησιά και χωριά μπορεί να υπάρχει ένα μόνο φαρμακείο, που εφημερεύει σχεδόν συνέχεια, ή να εφημερεύει φαρμακείο σε διπλανό χωριό.</li><li>Η εφημερία τη νύχτα συχνά σημαίνει ότι χτυπάς κουδούνι ή τηλεφωνείς στο νούμερο που γράφει η πόρτα.</li><li>Το κοντινότερο Κέντρο Υγείας μπορεί να σε βοηθήσει και με φάρμακα σε επείγον.</li></ul>
<h2>Κυριακές και αργίες</h2>
<p>Τις Κυριακές και τις αργίες είναι ανοιχτά μόνο όσα εφημερεύουν. Στην <a href="/efimeries/">σελίδα της περιοχής σου</a> βλέπεις από πριν ποια εφημερεύουν σήμερα και αύριο.</p>
<h2>Τι να έχεις μαζί σου</h2>
<ul><li>Αρκετή ποσότητα από τα φάρμακα που παίρνεις κάθε μέρα, και τη συνταγή τους</li><li>Αντηλιακό, τσιρότα, ένα παυσίπονο που σου κάνει</li><li>Τα τηλέφωνα: <b>166</b> (ΕΚΑΒ) και <b>112</b>, που δουλεύει σε όλη την Ευρώπη</li></ul>
<div class="box">Σε επείγον μην ψάχνεις φαρμακείο: πάρε <b>166</b> ή <b>112</b>.</div>` },
];
function guidePage(g) {
  const path = `/odigoi/${g.slug}/`;
  const others = GUIDES.filter((x) => x !== g).map((x) => `<a href="/odigoi/${x.slug}/">${esc(x.title)}</a>`).join('');
  return `${head({ title: g.title + ' | Ανοιχτά Φαρμακεία', desc: g.desc, path, jsonld: crumbs([['Ανοιχτά Φαρμακεία', '/'], ['Οδηγοί', '/odigoi/'], [g.title, path]]) })}
<body>
${top('/xartis/')}
<main>
<nav class="crumbs"><a href="/odigoi/">Οδηγοί</a>, ${g.read} λεπτά διάβασμα</nav>
<h1>${esc(g.title)}</h1>
${g.body}
<a class="cta" href="/" style="margin-top:22px">Βρες ανοιχτό φαρμακείο κοντά σου</a>
<h2>Άλλοι οδηγοί</h2>
<div class="chips">${others}<a href="/odigos.html">Πώς λειτουργούν οι εφημερίες</a></div>
</main>
${foot}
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

// ---- γράψιμο ----
const out = new URL('efimeries/', ROOT);
await mkdir(out, { recursive: true });
await writeFile(new URL('index.html', out), indexPage());
const keep = new Set(list.map((a) => a.slug));
for (const a of list) { await mkdir(new URL(a.slug + '/', out), { recursive: true }); await writeFile(new URL(a.slug + '/index.html', out), areaPage(a)); }
for (const vk of Object.keys(HCITY)) { const dir = vk ? `nosokomeia/${HCITY[vk][0]}/` : 'nosokomeia/'; await mkdir(new URL(dir, ROOT), { recursive: true }); await writeFile(new URL(dir + 'index.html', ROOT), hospPage(vk)); }
for (const g of GUIDES) { await mkdir(new URL(`odigoi/${g.slug}/`, ROOT), { recursive: true }); await writeFile(new URL(`odigoi/${g.slug}/index.html`, ROOT), guidePage(g)); }
await writeFile(new URL('odigoi/index.html', ROOT), guidesIndex());
// Σελίδες περιοχών δεν σβήνονται ποτέ: μπορεί να είναι ήδη στη Google.
const prefs = new Map();
for (const a of list) { if (!prefs.has(a.pref)) prefs.set(a.pref, []); prefs.get(a.pref).push(a); }
for (const [p, as] of prefs) { await mkdir(new URL(prefSlug(p) + '/', out), { recursive: true }); await writeFile(new URL(prefSlug(p) + '/index.html', out), prefPage(p, as)); }

const urls = ['/', '/xartis/', '/efimeries/', ...[...new Set(list.map((a) => a.pref))].map((p) => `/efimeries/${prefSlug(p)}/`), ...list.filter((a) => !a.thin).map((a) => `/efimeries/${a.slug}/`), ...Object.keys(HCITY).map((k) => (k ? `/nosokomeia/${HCITY[k][0]}/` : '/nosokomeia/')), '/nosokomeia/xartis/', '/odigoi/', ...GUIDES.map((g) => `/odigoi/${g.slug}/`), '/odigos.html', '/about.html', '/privacy.html'];
const freq = (u) => (u === '/' || u === '/xartis/' || u.startsWith('/efimeries/') ? 'daily' : 'monthly');
await writeFile(new URL('sitemap.xml', ROOT), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${SITE}${u}</loc><changefreq>${freq(u)}</changefreq>${u === '/' ? '<priority>1.0</priority>' : ''}</url>`).join('\n')}
</urlset>
`);
console.log(`Χωρίς περιεχόμενο (noindex): ${list.filter((a) => a.thin).length}`);
console.log(`OK: ${list.length} σελίδες περιοχών (${withC.length} με θέση, ${list.reduce((s, a) => s + a.shops.length, 0)} φαρμακεία στις λίστες) + /efimeries/ + sitemap.xml`);
