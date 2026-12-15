// Πότε δύο εγγραφές είναι το ίδιο φαρμακείο: κοινοί κανόνες για merge.mjs, fixpos.mjs και sanity.mjs.
// Αυστηροί επίτηδες: παλιά έφτανε ίδιο μικρό όνομα ή μία κοινή λέξη, και το φαρμακείο στη «Λεωφόρο Σπάτων 56» στον Γέρακα
// έπαιρνε τη θέση ενός άλλου στη «Λεωφόρο Κηφισίας 56», 8 χλμ. μακριά.
export const plain = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/ς/g, 'σ').trim();
export const digits = (s) => { const d = (s || '').replace(/\D/g, '').slice(-10); return d.length === 10 ? d : ''; };
export const km = (a, b) => Math.hypot((a[0] - b[0]) * 111.32, (a[1] - b[1]) * 111.32 * Math.cos(a[0] * Math.PI / 180));

// Ίδια μορφή για ελληνικά και λατινικά: «Βασίλειος» και «Vasilios» -> «vasilios», «Χρύσα» και «Chrysa» -> «hrisa»
const GR = { α: 'a', β: 'v', γ: 'g', δ: 'd', ε: 'e', ζ: 'z', η: 'i', θ: 'th', ι: 'i', κ: 'k', λ: 'l', μ: 'm', ν: 'n', ξ: 'x', ο: 'o', π: 'p', ρ: 'r', σ: 's', τ: 't', υ: 'i', φ: 'f', χ: 'h', ψ: 'ps', ω: 'o' };
export function skel(w) {
  return plain(w).replace(/ου/g, 'U').replace(/αι/g, 'e').replace(/ει|οι|υι/g, 'i').replace(/αυ/g, 'af').replace(/ευ/g, 'ef').replace(/μπ/g, 'b').replace(/γγ/g, 'g')
    .replace(/[α-ω]/g, (c) => GR[c] || c)
    .replace(/ou/g, 'U').replace(/ai/g, 'e').replace(/ei|oi|yi/g, 'i').replace(/au/g, 'af').replace(/eu/g, 'ef').replace(/ch/g, 'h').replace(/ph/g, 'f').replace(/mp/g, 'b').replace(/gg/g, 'g').replace(/ks/g, 'x')
    .replace(/[cq]/g, 'k').replace(/[yj]/g, 'i').replace(/w/g, 'o').replace(/([ae])v/g, '$1f').replace(/U/g, 'u').replace(/(.)\1+/g, '$1');
}
const words = (s) => plain(s).split(/[^a-zα-ω]+/).filter(Boolean);
const set = (s) => new Set(s.split(/\s+/).map(skel));
// Ίδια λέξη σε άλλη πτώση ή γένος: «Κοκκινόζης» = «Κοκκινόζη», «Βανδώρος» = «Βανδώρου», αλλά όχι «Μπαλάφα» = «Μπαλαφούτη»
const PAIR = new Set(['i-is', 'os-u', 'a-as', 'is-u', 'e-es', 'u-us']), split = (w) => { const e = (w.match(/(us|is|os|as|es|u|i|o|a|e)$/) || [''])[0]; return [w.slice(0, w.length - e.length), e]; };
function like(a, b) {
  if (a === b) return true;
  const [x, e] = split(a), [y, g] = split(b); return x.length > 2 && x === y && PAIR.has([e, g].sort().join('-'));
}

// --- Διευθύνσεις ---
// Λέξεις που δεν ξεχωρίζουν έναν δρόμο από τους άλλους
const ROAD = set('λεωφόρος λεωφόρου λεωφ λεωφ πλατεία πλατείας οδός οδού πάροδος αγίου αγίας αγίων άγιοι άγιος αγία στρατηγού στρατηγός ταξιάρχου συνταγματάρχου πλοιάρχου ναυάρχου βασιλέως βασιλίσσης βασ εθνική εθνικής επαρχιακή επαρχιακής ιερού ιεράς μητροπολίτου αρχιεπισκόπου επισκόπου δημάρχου προέδρου γιατρού ιατρού καπετάνιου καπετάν του της των και νέα νέας παλαιά παλαιάς leoforos leof plateia odos str street and');
// «Γεωργίου 5» δεν είναι η «Παπανδρέου Γεωργίου 5»: μόνο του ένα μικρό όνομα δεν φτάνει όταν η άλλη διεύθυνση έχει κι άλλη λέξη
const FIRST = set('Γεωργίου Ελευθερίου Νικολάου Ιωάννη Ιωάννου Κωνσταντίνου Ανδρέα Δημητρίου Αλεξάνδρου Παύλου Σοφίας Χαριλάου Θεοδώρου Παναγή Γρηγορίου Μιχαήλ Αθανασίου Βασιλείου Εμμανουήλ Σπύρου Σπυρίδωνος Στεφάνου Πέτρου Λάμπρου Αποστόλου Ηλία Αντωνίου Μάρκου Αδαμαντίου Αγγέλου Αναστασίου Χρήστου Κυριακού Φωτίου Παναγιώτη Ευαγγέλου Σωτηρίου Νίκου Κώστα Γιάννη');
// «Λεωφόρος Σπάτων 56 & Σικελιανού» -> { w: ['spaton'], o: '', n: '56' } · «25ης Μαρτίου 32» -> { w: ['martiu'], o: '25', n: '32' }
function road(part) {
  let s = plain(part), o = '';
  s = s.replace(/(^|\s)(\d+)\s?(ησ|η|ου|οσ|ο|ασ|is|hs|h|i|o|ou)(?=\s|$)/, (m, a, d) => { o = d; return ' '; }); // αριθμός που είναι μέρος του ονόματος
  const n = (s.match(/(\d+)\s?[α-ωa-z]?(?:\s?[-–\/]\s?\d+\s?[α-ωa-z]?)?\s*$/) || [])[1] || '';
  return { w: words(s).filter((x) => x.length > 2).map(skel).filter((x) => !ROAD.has(x)), o, n };
}
const parts = (a) => (a || '').split(/[,&]|\s(?:και|kai)\s/i).map(road);
function sameRoad(x, y) {
  if (x.o !== y.o || !x.w.length || !y.w.length) return false;
  const [s, l] = x.w.length <= y.w.length ? [x.w, y.w] : [y.w, x.w];
  return s.every((t) => l.some((u) => like(t, u))) && (s.length === l.length || s.some((t) => !FIRST.has(t)));
}
// Ίδια οδός και ίδιος αριθμός; («Καποδιστρίου Ιωάννη 14, Άργος» = «Ι. Καποδιστρίου 14»)
export function sameAddr(a, b) {
  const B = parts(b).filter((y) => y.n);
  return B.length > 0 && parts(a).some((x) => x.n && B.some((y) => x.n === y.n && sameRoad(x, y)));
}
// Ίδια οδός, ό,τι αριθμό κι αν έχει -> πόσο απέχουν οι αριθμοί (αλλιώς null)
export function roadGap(a, b) {
  const B = parts(b); let g = null;
  for (const x of parts(a).filter((x) => x.n)) for (const y of B) if (sameRoad(x, y)) { const d = y.n ? Math.abs(x.n - y.n) : 999; if (g === null || d < g) g = d; }
  return g;
}
// Λένε και οι δύο διευθύνσεις δρόμο, και είναι άλλος;
export const otherRoad = (a, b) => { const A = parts((a || '').split(',')[0]).filter((x) => x.w.length), B = parts((b || '').split(',')[0]).filter((x) => x.w.length); return A.length > 0 && B.length > 0 && !A.some((x) => B.some((y) => sameRoad(x, y))); };
// Έχει η διεύθυνση οδό και αριθμό;
export const hasNumber = (a) => { const r = road((a || '').split(/[,&]/)[0]); return !!(r.n && (r.w.length || r.o)); };

// --- Ονόματα ---
const FIRM = /^(φαρμακ.*|συστεγασμεν.*|συστεγαζομεν.*|pharm.*|farm[ak].*|σια|μονοπροσωπη|ιδιωτικη|κεφαλαιουχικη|εταιρεια|εταιρια|κληρονομ.*|κοινωνια|υιοσ|υιοι|αφοι|αφων|the|apo|online|drugstore|drug|store|health|smart|beauty|care|γενικο|νεο|κεντρικο|ομοιοπαθητικ.*|καλλυντικ.*|ορθοπ.*|παραφαρμακ.*|συμπληρωμ.*|προιοντ.*)$/;
export const nameWords = (s) => words(s).filter((w) => w.length > 3 && !FIRM.test(w)).map(skel);
// Μικρά ονόματα και πολύ συνηθισμένα επώνυμα: βγαίνουν μόνα τους από το πόσο συχνά εμφανίζονται
export function commonWords(names, min = 16) {
  const c = new Map();
  for (const n of names) for (const w of new Set(nameWords(n))) c.set(w, (c.get(w) || 0) + 1);
  return new Set([...c].filter(([, k]) => k >= min).map(([w]) => w));
}
// Ίδιος φαρμακοποιός; Χρειάζεται κοινό σπάνιο όνομα (επώνυμο). Το «Μαρία» ή το «Γεώργιος» δεν φτάνει.
// strict: ούτε να έχουν άλλο μικρό όνομα ή αρχικό («Βανδώρου Ματίνα» και «Βασίλης Βανδώρος», «Κατσαντώνης Δημήτριος» και «Γ. Κατσαντώνης»)
export function sameOwner(a, b, common, strict) {
  const A = nameWords(a), B = nameWords(b), w = A.find((w) => !common.has(w) && B.some((x) => !common.has(x) && like(w, x)));
  if (!w || !strict) return !!w;
  const rest = (n, W) => [...W.filter((x) => !like(w, x)), ...words(n).filter((x) => x.length < 3 && !/^(οε|εε|αε|μ)$/.test(x)).map(skel)], X = rest(a, A), Y = rest(b, B);
  return !X.length || !Y.length || X.some((x) => Y.some((y) => (x.length > 3 && y.length > 3 ? like(x, y) : x[0] === y[0])));
}
// Το ένα όνομα χωράει ολόκληρο μέσα στο άλλο: «Παπαδοπούλου Σοφία» = «Σοφία Παπαδοπούλου», «Μαρία» μέσα στο «Αρώνη Μαρία»
export function inName(a, b) {
  const A = nameWords(a), B = nameWords(b), [x, y] = A.length <= B.length ? [A, B] : [B, A];
  return x.length > 0 && x.every((w) => y.some((v) => like(w, v)));
}
// Μοιάζει με όνομα φαρμακοποιού; Έχει λέξη που υπάρχει και σε κάποιο από τα ονόματα του προγράμματος (known = knownWords(...))
export function knownWords(names) { const m = new Map(); for (const w of new Set(names.flatMap(nameWords))) (m.get(w.slice(0, 4)) || m.set(w.slice(0, 4), []).get(w.slice(0, 4))).push(w); return m; }
const SURNAME = /(akis|aki|idis|idu|adis|adu|opulos|opulu|atos|atu|oglu|udis|udi|utsos|utsu|elis|eas)$/; // συνηθισμένες καταλήξεις επωνύμων
export const looksPerson = (name, known) => nameWords(name).some((w) => (w.length > 6 && SURNAME.test(w)) || (known.get(w.slice(0, 4)) || []).some((x) => like(w, x)));
