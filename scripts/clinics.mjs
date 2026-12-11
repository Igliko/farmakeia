// Κλινικές νοσοκομείων: ενιαία ονόματα, slug για τη διεύθυνση, και μητρώο (data/clinics.json)
// με το ποιες κλινικές έχουν εφημερεύσει σε κάθε πόλη και πότε τελευταία (για τις σελίδες /nosokomeia/<πόλη>/<κλινική>/).
import { readFile, writeFile } from 'node:fs/promises';

const FIX = { 'Ορθοπεδική': 'Ορθοπαιδική', 'Παιδιατρικό': 'Παιδιατρική', 'Παιδοψυχιατρικό': 'Παιδοψυχιατρική', 'Διαβητολογικό Κέντρο': 'Διαβητολογική', 'Γενική Εφημερία': 'Γενική εφημερία', 'Νεογνολογικό': 'Νεογνολογική' };
export const clinicName = (c) => FIX[(c || '').trim()] || (c || '').trim();
// δεν είναι κλινικές: δεν φτιάχνουμε σελίδα γι' αυτά
export const NOT_CLINIC = new Set(['Γενική εφημερία', 'Επείγοντα (24ωρο)', '']);
const TR = { α: 'a', β: 'v', γ: 'g', δ: 'd', ε: 'e', ζ: 'z', η: 'i', θ: 'th', ι: 'i', κ: 'k', λ: 'l', μ: 'm', ν: 'n', ξ: 'x', ο: 'o', π: 'p', ρ: 'r', σ: 's', ς: 's', τ: 't', υ: 'y', φ: 'f', χ: 'ch', ψ: 'ps', ω: 'o' };
export const clinicSlug = (c) => {
  const n = clinicName(c).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/ου/g, 'ou').replace(/ευ/g, 'ev').replace(/αυ/g, 'av').replace(/αι/g, 'ai').replace(/ει/g, 'ei').replace(/οι/g, 'oi');
  return [...n].map((ch) => TR[ch] ?? (/[a-z0-9]/.test(ch) ? ch : '-')).join('').replace(/-+/g, '-').replace(/^-|-$/g, '');
};

const F = new URL('../data/clinics.json', import.meta.url);
export async function readRegistry() { try { return JSON.parse(await readFile(F, 'utf8')); } catch { return {}; } }
// Προσθέτει στο μητρώο ό,τι εφημερεύει τώρα (μόνο πόλεις με κανονική εναλλαγή, όχι τα «κάθε μέρα»)
export function addToRegistry(reg, hospitals) {
  for (const h of hospitals || []) {
    if (h.daily) continue;
    for (const s of h.slots || []) for (const c0 of s.clinics || []) {
      const c = clinicName(c0); if (NOT_CLINIC.has(c)) continue;
      const day = s.from.slice(0, 10), r = (reg[h.city] ||= {});
      if (!r[c] || r[c] < day) r[c] = day;
    }
  }
  return reg;
}
export async function updateRegistry(hospitals) {
  const reg = addToRegistry(await readRegistry(), hospitals);
  await writeFile(F, JSON.stringify(reg, null, 1) + '\n');
  return reg;
}
