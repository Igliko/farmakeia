// Ένα φαρμακείο μπορεί να ανήκει σε πάνω από μία περιοχή: το «Παξών 25, Αθήνα - Κυψέλη» είναι και στην Αθήνα και στην Κυψέλη.
// Η πρώτη περιοχή μένει στο p.r (όπως πάντα)· οι υπόλοιπες πάνε στο p.rs, για να έχουν τα φαρμακεία τους και οι σελίδες των γειτονιών.
export const hoods = (areas) => areas.filter((a) => / - /.test(a.name)).map((a) => { const [city, hood] = a.name.split(' - '); return { slug: a.slug, city, hood }; });

const strip = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/ς/g, 'σ').trim();

// Επιπλέον περιοχές ενός φαρμακείου: όσες ξέρουμε ήδη (p.rs) και όσες λέει η διεύθυνσή του
export function moreAreas(p, H) {
  const out = new Set(p.rs || []);
  for (const seg of String(p.address ?? p.a ?? '').split(/,\s*/)) {
    if (!/ - /.test(seg)) continue;
    const parts = seg.split(' - ').map(strip);
    // «Αθήνα - Κυψέλη» ή «Αθήνα - Πλατεία Πλαστήρα - Παγκράτι»: μετράει το πρώτο (πόλη) και το τελευταίο κομμάτι (γειτονιά)
    for (const h of H) if (parts[0] === strip(h.city) && parts.at(-1) === strip(h.hood)) out.add(h.slug);
  }
  out.delete(p.r);
  return [...out].sort();
}
