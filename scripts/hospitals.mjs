// Εφημερεύοντα νοσοκομεία από το vrisko.gr -> data/hospitals.json
// Το vrisko έχει εφημερίες νοσοκομείων για λίγες πόλεις (Αθήνα, Θεσσαλονίκη, Πάτρα, Ηράκλειο, Λάρισα, Ιωάννινα, Αργολίδα).
// Τρέχει μέσα από το loop.yml· αν τα δεδομένα είναι φρέσκα (< 3 ώρες, ίδια μέρα) δεν κάνει τίποτα.
import { readFile, writeFile } from 'node:fs/promises';
import { get, sleep, athensNow } from './net.mjs';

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

if (import.meta.url === `file://${process.argv[1]}`) {
  const now = athensNow();
  let old = { updated: '', hospitals: [] };
  try { old = JSON.parse(await readFile(F, 'utf8')); } catch {}
  const fresh = old.updated && old.updated.slice(0, 10) === now.slice(0, 10) && Date.parse(now + 'Z') - Date.parse(old.updated + 'Z') < 3 * 3600e3;
  if (fresh && !process.env.FORCE) { console.log('Νοσοκομεία: φρέσκα.'); process.exit(0); }

  // ποιες πόλεις έχει το vrisko
  const home = (await get(BASE)) || '';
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
  if (!found.length) { console.warn('Νοσοκομεία: δεν βρέθηκε τίποτα, κρατάω τα παλιά.'); process.exit(0); }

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
  const hospitals = [...by.values()].map((h) => ({ ...h, slots: h.slots.filter((s) => s.to > now).sort((a, b) => a.from.localeCompare(b.from)) })).filter((h) => h.slots.length)
    .sort((a, b) => a.city.localeCompare(b.city) || a.name.localeCompare(b.name, 'el'));
  await writeFile(F, JSON.stringify({ updated: now, source: BASE, cities: Object.fromEntries([...new Set(hospitals.map((h) => h.city))].map((c) => [c, CITY[c] || c])), hospitals }) + '\n');
  console.log(`OK: ${hospitals.length} νοσοκομεία σε ${new Set(hospitals.map((h) => h.city)).size} πόλεις.`);
}
