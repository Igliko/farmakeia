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

// ---- δεδομένα ----
const areas = (await readJson('data/areas.json', { items: [] })).items;
if (areas.length < 50) throw new Error('Λίγες περιοχές στο areas.json: ' + areas.length);
const greece = (await readJson('data/greece.json', { pharmacies: [] })).pharmacies;
const patra = (await readJson('data/patra.json', { pharmacies: [] })).pharmacies.map((p) => ({ ...p, r: 'patra' }));
const all = (await readJson('data/all.json', { items: [] })).items;
const towns = await readJson('data/towns.json', []);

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
  best.shops.push({ n: n || 'Φαρμακείο', s, t: fixSigma((town || '').trim()), ph: phone, d: bd });
}
for (const a of list) {
  a.total = a.shops.length;
  a.shops = a.shops.sort((x, y) => x.d - y.d).slice(0, 150).sort((x, y) => x.n.localeCompare(y.n, 'el'));
  a.near = a.c ? withC.filter((b) => b !== a).map((b) => [km(a.c, b.c), b]).filter((x) => x[0] < 60).sort((x, y) => x[0] - y[0]).slice(0, 8).map((x) => x[1]) : [];
}

// ---- κοινά κομμάτια ----
const head = ({ title, desc, path, jsonld }) => `<!doctype html>
<html lang="el">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="theme-color" content="#0B0C0E">
<link rel="canonical" href="${SITE}${path}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Ανοιχτά Φαρμακεία">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}${path}">
<meta property="og:image" content="${SITE}/icons/icon-512.png">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/icons/favicon-96.png" type="image/png" sizes="96x96">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
<link rel="manifest" href="/manifest.webmanifest">
<script async src="https://www.googletagmanager.com/gtag/js?id=G-FSMVCGVBW1"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',wait_for_update:500});gtag('js',new Date());gtag('config','G-FSMVCGVBW1');</script>
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADS}" crossorigin="anonymous"></script>
<link rel="stylesheet" href="/pages.css">
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld)}</script>\n` : ''}</head>`;
const top = (mapHref) => `<header><div class="bar">
  <a class="home" href="/"><i><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="${P}" stroke="#4ADE80" stroke-width="1.35"/><path d="${P}" stroke="#E6FFEF" stroke-width=".45"/></svg></i>Ανοιχτά Φαρμακεία</a>
  <a class="map" href="${mapHref}">Χάρτης</a>
</div></header>`;
const foot = `<footer><a href="/">Αρχική</a><a href="/xartis/">Χάρτης</a><a href="/efimeries/">Εφημερίες ανά περιοχή</a><a href="/odigos.html">Οδηγός εφημεριών</a><a href="/about.html">Σχετικά &amp; επικοινωνία</a><a href="/privacy.html">Πολιτική απορρήτου</a><span>© 2026 anoixtafarmakeia.gr</span></footer>
<!-- Cloudflare Web Analytics: πόσοι μπαίνουν (χωρίς cookies) --><script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "${CF}"}'></script><!-- End Cloudflare Web Analytics -->`;
const crumbs = (items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + path })) });
const mapLink = (a) => a.c ? `/xartis/?c=${a.c[0].toFixed(4)},${a.c[1].toFixed(4)}` : '/xartis/';

// ---- σελίδα περιοχής ----
function areaPage(a) {
  const path = `/efimeries/${a.slug}/`;
  const title = `Εφημερεύοντα φαρμακεία ${a.name} σήμερα – ανοιχτά τώρα`;
  const desc = `Ποια φαρμακεία εφημερεύουν σήμερα και αύριο στην περιοχή ${a.name} (νομός ${a.pref2}) και ποια είναι ανοιχτά τώρα: διευθύνσεις, τηλέφωνα, ωράρια και χάρτης.`;
  const shops = a.shops.map((s) => `<li><b>${esc(s.n)}</b>${s.s ? ' — ' + esc(s.s) : ''}${s.t && norm(s.t) !== norm(a.name) ? ', ' + esc(s.t) : ''}${s.ph ? ` · <a href="tel:${esc(s.ph.replace(/[^\d+]/g, ''))}">${esc(phoneFmt(s.ph))}</a>` : ''}</li>`).join('\n');
  const near = a.near.map((b) => `<a href="/efimeries/${b.slug}/">${esc(b.name)}</a>`).join('');
  return `${head({ title: title + ' | Ανοιχτά Φαρμακεία', desc, path, jsonld: crumbs([['Ανοιχτά Φαρμακεία', '/'], ['Εφημερίες ανά περιοχή', '/efimeries/'], [a.name, path]]) })}
<body data-slug="${esc(a.slug)}">
${top(mapLink(a))}
<main>
<nav class="crumbs"><a href="/efimeries/">Εφημερίες ανά περιοχή</a> › <a href="/efimeries/#${esc(a.pref)}">Νομός ${esc(a.pref2)}</a></nav>
<h1>Εφημερεύοντα φαρμακεία ${esc(a.name)}</h1>
<p class="lead">Ποια φαρμακεία εφημερεύουν σήμερα και ποια είναι ανοιχτά αυτή τη στιγμή — ${esc(a.name)}, νομός ${esc(a.pref2)}. Με διευθύνσεις, τηλέφωνα και ωράρια.</p>
<a class="cta" href="${mapLink(a)}">Δες τα στον χάρτη</a>

<section id="live" aria-live="polite">
<p class="muted" id="live-msg">Φόρτωση των εφημεριών…</p>
<noscript><p>Για να δεις τις σημερινές εφημερίες άνοιξε τον <a href="${mapLink(a)}">χάρτη</a>.</p></noscript>
</section>

<h2>Πώς λειτουργούν οι εφημερίες εδώ</h2>
<p>Το πρόγραμμα των εφημεριών για την περιοχή ${esc(a.name)} το ορίζει ο τοπικός Φαρμακευτικός Σύλλογος. Κάθε μέρα μερικά φαρμακεία μένουν ανοιχτά και μετά το κανονικό ωράριο (εφημερία), ενώ κάποια άλλα έχουν <b>διευρυμένο ωράριο</b>, δηλαδή ανοιχτά συνεχόμενα από το πρωί ως το βράδυ. Η λίστα πιο πάνω ενημερώνεται αυτόματα πολλές φορές την ημέρα. Επειδή το πρόγραμμα αλλάζει καμιά φορά τελευταία στιγμή, καλό είναι να τηλεφωνείς πριν πας. Περισσότερα στον <a href="/odigos.html">οδηγό εφημεριών</a>.</p>
${a.shops.length ? `
<h2>Φαρμακεία της περιοχής${a.total > 3 ? ` (${a.total})` : ''}</h2>
<p class="muted">Όλα τα φαρμακεία που ξέρουμε στην περιοχή ${esc(a.name)}, από το OpenStreetMap και το Overture Maps. Δεν είναι όλα ανοιχτά τώρα: δες πιο πάνω ποια εφημερεύουν${a.total > a.shops.length ? `. Εδώ φαίνονται τα ${a.shops.length} πιο κοντινά στο κέντρο` : ''}.</p>
<ul class="shops">
${shops}
</ul>` : ''}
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
<h2>Νομός ${esc(prefName(p))}</h2>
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

// ---- γράψιμο ----
const out = new URL('efimeries/', ROOT);
await mkdir(out, { recursive: true });
await writeFile(new URL('index.html', out), indexPage());
const keep = new Set(list.map((a) => a.slug));
for (const a of list) { await mkdir(new URL(a.slug + '/', out), { recursive: true }); await writeFile(new URL(a.slug + '/index.html', out), areaPage(a)); }
// περιοχές που δεν υπάρχουν πια
for (const d of await readdir(out, { withFileTypes: true })) if (d.isDirectory() && !keep.has(d.name)) await rm(new URL(d.name + '/', out), { recursive: true });

const urls = ['/', '/xartis/', '/efimeries/', ...list.map((a) => `/efimeries/${a.slug}/`), '/odigos.html', '/about.html', '/privacy.html'];
const freq = (u) => (u === '/' || u === '/xartis/' || u.startsWith('/efimeries/') ? 'daily' : 'monthly');
await writeFile(new URL('sitemap.xml', ROOT), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${SITE}${u}</loc><changefreq>${freq(u)}</changefreq>${u === '/' ? '<priority>1.0</priority>' : ''}</url>`).join('\n')}
</urlset>
`);
console.log(`OK: ${list.length} σελίδες περιοχών (${withC.length} με θέση, ${list.reduce((s, a) => s + a.shops.length, 0)} φαρμακεία στις λίστες) + /efimeries/ + sitemap.xml`);
