// Ενώνει τα φαρμακεία από τρεις πηγές -> data/all.json, το καθένα μία φορά:
//  1) πρόγραμμα εφημεριών (data/roster.json, Φαρμακευτικοί Σύλλογοι): σίγουρα υπαρκτά, με επίσημο όνομα, διεύθυνση και τηλέφωνο
//  2) OpenStreetMap (data/osm.json): καλή θέση, ωράρια   3) Overture Maps (data/overture.json)
// Ίδιο φαρμακείο = ίδιο τηλέφωνο, ή ίδιο σημείο (< 35 μ.), ή κοντά και: ίδιο όνομα (< 150 μ.), ίδια οδός και αριθμός (< 300 μ.),
// ίδιο επώνυμο και μικρό όνομα (< 1,5 χλμ., όταν η μία θέση είναι λίγο λάθος), ή το ένα από τα δύο δεν έχει όνομα (< 100 μ.). Ό,τι λείπει από το ένα (τηλέφωνο, οδός, ωράριο) το συμπληρώνει το άλλο.
import { readFile, writeFile } from 'node:fs/promises';
import { plain, digits, km, sameAddr, sameOwner, ownerScore, inName, commonWords, knownWords, looksPerson } from './match.mjs';

const D = new URL('../data/', import.meta.url);
const read = async f => { try { return JSON.parse(await readFile(new URL(f, D), 'utf8')); } catch { return null; } };
const m = (a, b) => km(a, b) * 1000;

export const noName = s => !plain(s) || /^(το )?(φαρμακει[οα]|φαρμακιο|pharmacy|farmakeio|farmakio|drug ?store)$/.test(plain(s));
// Δεν είναι φαρμακεία για τον κόσμο: κτηνιατρικά, φαρμακαποθήκες, ΕΟΠΥΥ (μόνο φάρμακα υψηλού κόστους), κοινωνικά ιατρεία, σύλλογοι, ορθοπεδικά κ.ά.
const NOT = /κτηνιατρ|veterinar|\bvet|pet ?shop|pet area|petfarm|φαρμακαποθηκ|κεντρικη αποθηκη|εοπυυ|κοινωνικο (φαρμακει|ιατρει|συσσιτ)|αγροτικο ιατρειο|ιατρικη πυλη|ιατρικεσ εφαρμογεσ|φαρμακευτικοσ συλλογοσ|συνεταιρι|συν\.?πε|agropharmacy|αγροεφοδ|φυτωρι|φυτοφαρμακ|νοσοκομειακο φαρμακει|alliance healthcare|adelco|pharmaceutical|laborator|εξοπλισμ|exoplism|προμηθεια φαρμακει|οδοντοπρομηθ|οδοντολογοσ|odontist|dental|unident|frezyderm|blue sea villas|^apivita|^καλλυντικα$|^arch\. /;
const PHARMACY = /φαρμα?κ|φαρμ\.|pharm|farm[ak]|apothek|^σ\/?φ /;
// Το Overture βάζει στα «φαρμακεία» και άσχετα μαγαζιά (ταβέρνες, τέντες, χαρτομαντεία…). Αν το όνομα δεν λέει «φαρμακείο» και το τηλέφωνο
// δεν είναι γνωστού φαρμακείου, μένει μόνο ό,τι μοιάζει με όνομα φαρμακοποιού και δεν έχει καμία από αυτές τις λέξεις.
const SHOP = /μουσει|μεταφορ|οδικη βοηθ|γυψ|μητερα γη|ψησταρ|μεζεδ|οβελιστ|κεμπαπ|ελαιουργ|οινοποι|κηπουρ|γερανοι|διακοσμ|χαρτομαντ|στεφανα|γαμου|ονειρα|\sαε$|νερα |περιφερειακη|μπαμ$|εξατμισ|^ιεκ |γαλακτοπ|τεντεσ|περγκολ|σκιασ|παιδικοσ|νηπιαγωγ|ιστοριεσ|technolog|καλουδια|οδηγισμ|ηλεκτρομηχ|φοινικασ|υποκαμισ|κρεατα|^(ο|η|το|τα|στου|στο) |ingredient|οικοπακ|ιεροσ ναοσ|πετρωμα|φεστιβαλ|κετερινγκ|πατωμα|κοιμητηρ|οξυγονο|oxy|πολυκατοικ|αεροδυν|αερορυθμ|μελισσ|βιολογικ|κοσμημα|μαναβικ|οικοδομ|κτημα|σκυροδεμ|ανταλλακτηρ|βιοτεχνι|διαμεσολαβ|διαμερισμ|ενδυσ|χημικα|νοσηλεια|πυροσβεστ|αποφρακτ|ελαστικ|ανελκυστηρ|διαφημ|οργανισμοσ|\bspa\b|medical group|orthop(a)?edi|vita4you|γευσ|γευστικ|γλαυκωμ|εκκλησιαστ|αεβε|α\.β\.ε|υποστηριξ|ενεχυρ|δανει|ωδειο|κδαπ|uniform|wellness|τελετεσ|κουλουρ|ορθοπαιδικ|υγεια$|υγειασ$/;

export async function merge() {
  const osm = await read('osm.json'), ov = await read('overture.json');
  if (!osm && !ov) return;
  const out = [], grid = new Map(), phones = new Map(), approx = new Set(), K = 1 / 300; // κελιά ~300 μ.
  const key = (lat, lng) => Math.floor(lat / K) + ':' + Math.floor(lng / K);
  const near = it => { const a = Math.floor(it[0] / K), b = Math.floor(it[1] / K); const r = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const x of grid.get((a + i) + ':' + (b + j)) || []) r.push(x); return r; };
  const put = it => { const k = key(it[0], it[1]); (grid.get(k) || grid.set(k, []).get(k)).push(it); };
  const add = it => { out.push(it); put(it); const d = digits(it[5]); if (d && !phones.has(d)) phones.set(d, it); };
  const roster = await read('roster.json') || {}, geo = { ...(await read('geo.json')), ...(await read('geo-gr.json')) };
  const official = Object.values(roster).map(o => o.n), known = knownWords(official);
  const common = commonWords([...official, ...(osm?.items || []).map(x => x[2]), ...(ov?.items || []).map(x => x[2])]);
  const conflict = (o, it) => digits(o[5]) && digits(it[5]) && digits(o[5]) !== digits(it[5]); // έχουν και τα δύο τηλέφωνο και είναι άλλο
  const sameName = (o, it) => sameOwner(o[2], it[2], common) || (inName(o[2], it[2]) && !conflict(o, it));
  const same = (o, it) => {
    if (approx.has(o)) return sameAddr(o[3], it[3]) || sameOwner(o[2], it[2], common); // θέση κατά προσέγγιση: η απόσταση δεν λέει κάτι
    const d = m(o, it);
    if (d > 1500) return false;
    return d < 35 || (d < 150 && sameName(o, it)) || (d < 300 && sameAddr(o[3], it[3])) || (!conflict(o, it) && (ownerScore(o[2], it[2], common) > 1 || (d < 800 && sameAddr(o[3], it[3])))) || (d < 100 && (noName(o[2]) || noName(it[2])) && !conflict(o, it));
  };
  // το ήδη γραμμένο κρατάει τα δικά του στοιχεία και παίρνει από το διπλό μόνο ό,τι του λείπει
  const fill = (o, it) => {
    if (noName(o[2]) && !noName(it[2])) o[2] = it[2];
    for (const i of [3, 4, 6]) if (!o[i] && it[i]) o[i] = it[i];
    if (!digits(o[5]) && digits(it[5])) { o[5] = it[5]; if (!phones.has(digits(it[5]))) phones.set(digits(it[5]), o); }
    if (approx.has(o) && m(o, it) < 25000) { const g = grid.get(key(o[0], o[1])); g.splice(g.indexOf(o), 1); o[0] = it[0]; o[1] = it[1]; approx.delete(o); put(o); }
  };
  let dup = 0, not = 0;
  for (const [id, o] of Object.entries(roster)) {
    if (o.lat == null || o.lng == null) continue;
    const it = [o.lat, o.lng, o.n, o.a.replace(/,\s*[^,]*$/, (t) => (o.ar && t.includes(o.ar) ? '' : t)), o.ar || '', (o.ph || '').replace(/\D/g, ''), ''];
    const twin = phones.get(digits(it[5]));
    if (twin && sameAddr(twin[3], it[3])) { fill(twin, it); dup++; continue; } // το vrisko έχει μερικά δύο φορές
    add(it); if (geo[id]?.[2]) approx.add(it);
  }
  const rAdd = out.length;
  for (const src of [osm, ov]) for (const it of src?.items || []) {
    const n = plain(it[2]), o = phones.get(digits(it[5]));
    if (!o && (NOT.test(n) || (/ορθοπ(αι|ε)δικα/.test(n) && !PHARMACY.test(n)))) { not++; continue; }
    if (!o && src === ov && n && !PHARMACY.test(n) && (SHOP.test(n) || !looksPerson(it[2], known))) { not++; continue; }
    const t = o || near(it).filter(o => same(o, it)).sort((a, b) => m(a, it) - m(b, it))[0];
    if (t) { fill(t, it); dup++; } else add([...it]);
  }
  for (const it of approx) it[7] = 1; // θέση «κατά προσέγγιση»: ο χάρτης το γράφει και οι «Οδηγίες» πάνε με τη διεύθυνση
  out.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const src = ['OpenStreetMap', ov ? 'Overture Maps' : '', rAdd ? 'Φαρμακευτικοί Σύλλογοι' : ''].filter(Boolean).join(' + ');
  const prev = await read('all.json');
  const unchanged = prev && prev.source === src && JSON.stringify(prev.items) === JSON.stringify(out);
  if (!unchanged) await writeFile(new URL('all.json', D), JSON.stringify({ updated: new Date().toISOString(), source: src, items: out }) + '\n');
  console.log(`Σύνολο: ${out.length} φαρμακεία (OSM ${osm?.items?.length || 0}, Overture ${ov?.items?.length || 0}, από εφημερίες ${rAdd}, διπλά ${dup}, δεν είναι φαρμακεία ${not})${unchanged ? ' — καμία αλλαγή' : ''}.`);
}

if (import.meta.url === `file://${process.argv[1]}`) await merge();
