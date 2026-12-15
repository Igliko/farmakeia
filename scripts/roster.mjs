// Ποια φαρμακεία παίρνουν μέρος στις εφημερίες κάθε περιοχής -> data/roster.json
// Κάθε φορά που βλέπουμε ένα φαρμακείο σε εφημερία/διευρυμένο, το κρατάμε εδώ (με την τελευταία φορά που το είδαμε).
// Έτσι οι σελίδες περιοχών (/efimeries/...) δείχνουν σταθερά τα φαρμακεία της περιοχής, χωρίς να αλλάζουν κάθε λίγο.
import { readFile, writeFile } from 'node:fs/promises';

const F = new URL('../data/roster.json', import.meta.url);
const KEEP_DAYS = 180; // φαρμακεία που δεν εμφανίστηκαν μισό χρόνο φεύγουν

export async function addToRoster(list, today) {
  let r = {};
  try { r = JSON.parse(await readFile(F, 'utf8')); } catch {}
  const before = JSON.stringify(r);
  const day = (today || new Date().toISOString()).slice(0, 10);
  for (const p of list) {
    if (!p.id || !p.r) continue;
    const o = r[p.id] || {};
    const types = new Set([...(o.k || []), ...(p.slots || []).map((s) => (s.type === 'duty' ? 'd' : 'e'))]);
    // «last» ανανεώνεται μόνο κάθε 30 μέρες, για να μη ξαναγράφεται το αρχείο συνέχεια
    r[p.id] = { n: p.name, a: p.address || '', ar: p.area || '', ph: p.phone || '', ...(p.zip || o.z ? { z: p.zip || o.z } : {}), r: p.r, ...(p.rs?.length || o.rs?.length ? { rs: [...new Set([...(o.rs || []), ...(p.rs || [])])].filter((x) => x !== p.r).sort() } : {}), lat: p.lat ?? o.lat ?? null, lng: p.lng ?? o.lng ?? null, k: [...types].sort(), last: o.last && Date.parse(day) - Date.parse(o.last) < 30 * 864e5 ? o.last : day };
  }
  const cut = new Date(Date.parse(day) - KEEP_DAYS * 864e5).toISOString().slice(0, 10);
  for (const [id, o] of Object.entries(r)) if (o.last < cut) delete r[id];
  if (JSON.stringify(r) !== before) await writeFile(F, JSON.stringify(r) + '\n');
  return Object.keys(r).length;
}
