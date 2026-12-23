// Εφημερεύοντα νοσοκομεία: ζωντανή λίστα από το data/hospitals.json (το γράφει το scripts/hospitals.mjs).
// Η σελίδα λέει ποια πόλη θέλει με data-city="athina" (κωδικός του vrisko), ή καμία για όλες.
(() => {
  const box = document.getElementById('live');
  if (!box) return;
  // Αγγλική σελίδα (/en/hospitals/): αγγλικό κείμενο, λίστα πόλεων (#hcity) και #<κωδικός πόλης> στη διεύθυνση
  const EN = document.documentElement.lang === 'en', L = (el, en) => (EN ? en : el);
  const sel = document.getElementById('hcity');
  let city = document.body.dataset.city || '';
  const ATH = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Athens', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const nowStr = () => { const o = {}; for (const p of ATH.formatToParts(new Date())) o[p.type] = p.value; return `${o.year}-${o.month}-${o.day}T${o.hour}:${o.minute}`; };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hm = (s) => s.slice(11, 16);
  const dayName = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString(EN ? 'en-GB' : 'el-GR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  const when = (s, now) => (s.slice(0, 10) === now.slice(0, 10) ? '' : s.slice(0, 10) > now.slice(0, 10) ? L('αύριο ', 'tomorrow ') : '') + `<strong>${hm(s)}</strong>`;
  const phoneFmt = (t) => { const d = (t || '').replace(/\D/g, ''); return d.length === 10 ? d.slice(0, 4) + ' ' + d.slice(4) : t || ''; };
  const dir = (h) => 'https://www.google.com/maps/dir/?api=1&destination=' + (h.lat != null ? h.lat + ',' + h.lng : encodeURIComponent(h.name + ', ' + h.address + ', ' + h.town));
  const norm = (x) => (x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  // «ΠΑΤΡΑ» -> «Πάτρα» (με τόνο) όταν είναι η πόλη της σελίδας
  const TOWN_EN = { πατρα: 'Patras', αθηνα: 'Athens', θεσσαλονικη: 'Thessaloniki', ηρακλειο: 'Heraklion', πειραιας: 'Piraeus', κερκυρα: 'Corfu', ροδος: 'Rhodes', χανια: 'Chania', λαρισα: 'Larissa', ιωαννινα: 'Ioannina', κορινθος: 'Corinth', σπαρτη: 'Sparta', βολος: 'Volos' };
  const townName = (h) => { if (EN) { const t = norm((h.town || '').split('-')[0]).trim(); return TOWN_EN[t] || latin(t); } const c = data.cities && data.cities[h.city]; return c && norm(c) === norm(h.town) ? c : h.town ? h.town.charAt(0) + h.town.slice(1).toLowerCase() : ''; };
  // Σελίδα κλινικής (/nosokomeia/<πόλη>/<κλινική>/): data-clinic="Παιδιατρική" -> μόνο αυτή, χωρίς κουμπιά κλινικών
  const FIX = { 'Ορθοπεδική': 'Ορθοπαιδική', 'Παιδιατρικό': 'Παιδιατρική', 'Παιδοψυχιατρικό': 'Παιδοψυχιατρική', 'Διαβητολογικό Κέντρο': 'Διαβητολογική' };
  const cn = (c) => FIX[c] || c;
  const GEN = new Set(['Γενική εφημερία', 'Επείγοντα (24ωρο)']);
  const fixed = document.body.dataset.clinic || '';
  let data = null, pick = fixed;
  if (sel) {
    const q = location.hash.slice(1) || new URLSearchParams(location.search).get('city');
    if (q && [...sel.options].some((o) => o.value === q)) sel.value = q;
    city = sel.value;
    sel.onchange = () => { city = sel.value; pick = ''; render(); try { history.replaceState(null, '', city ? '#' + city : location.pathname); } catch (e) {} };
  }
  const CL_EN = { 'Παιδιατρική': 'Paediatrics', 'Ορθοπαιδική': 'Orthopaedics', 'Χειρουργική': 'Surgery', 'Παθολογική': 'Internal medicine', 'Καρδιολογική': 'Cardiology', 'ΩΡΛ': 'ENT (ear, nose, throat)', 'Οφθαλμολογική': 'Ophthalmology (eyes)', 'Γυναικολογική': 'Gynaecology', 'Μαιευτική': 'Obstetrics', 'Νευρολογική': 'Neurology', 'Νευροχειρουργική': 'Neurosurgery', 'Ουρολογική': 'Urology', 'Ψυχιατρική': 'Psychiatry', 'Οδοντιατρική': 'Dental', 'Δερματολογική': 'Dermatology', 'Πλαστική Χειρουργική': 'Plastic surgery', 'Αγγειοχειρουργική': 'Vascular surgery', 'Θωρακοχειρουργική': 'Thoracic surgery', 'Καρδιοχειρουργική': 'Cardiac surgery', 'Γναθοχειρουργική': 'Oral and maxillofacial surgery', 'Αιματολογική': 'Haematology', 'Γαστρεντερολογική': 'Gastroenterology', 'Ενδοκρινολογική': 'Endocrinology', 'Νεφρολογική': 'Nephrology', 'Ρευματολογική': 'Rheumatology', 'Παιδοψυχιατρική': 'Child psychiatry', 'Παιδοοδοντιατρική': 'Paediatric dentistry', 'Παιδοορθοπαιδική': 'Paediatric orthopaedics', 'Παιδοχειρουργική': 'Paediatric surgery', 'Άκρα Χείρα Μικροχειρουργική': 'Hand surgery', 'Ογκολογική': 'Oncology', 'Πνευμονολογική': 'Pulmonology', 'Διαβητολογική': 'Diabetes', 'Αιμοδυναμική': 'Cardiac catheterisation', 'Νεογνολογική': 'Neonatology', 'Γενική εφημερία': 'General emergency', 'Επείγοντα (24ωρο)': 'Emergency (24h)' };
  const cl = (c) => (EN ? CL_EN[cn(c)] || cn(c) : c);
  const KIND_EN = [[/παιδων/, "Children's hospital"], [/μαιευτ/, 'Maternity hospital'], [/οφθαλμ/, 'Eye hospital'], [/ψυχιατρ/, 'Psychiatric hospital'], [/κεντρο υγειας/, 'Health centre'], [/πανεπιστημ/, 'University hospital'], [/νοσοκομ/, 'Hospital']];
  const kindEn = (n) => (KIND_EN.find(([r]) => r.test(norm(n))) || [0, ''])[1];
  const LAT = { α: 'a', β: 'v', γ: 'g', δ: 'd', ε: 'e', ζ: 'z', η: 'i', θ: 'th', ι: 'i', κ: 'k', λ: 'l', μ: 'm', ν: 'n', ξ: 'x', ο: 'o', π: 'p', ρ: 'r', σ: 's', ς: 's', τ: 't', υ: 'y', φ: 'f', χ: 'ch', ψ: 'ps', ω: 'o' };
  const latin = (x) => norm(x).replace(/ου/g, 'ou').replace(/[αεο]ι/g, (m) => LAT[m[0]] + 'i').replace(/ευ/g, 'ev').replace(/αυ/g, 'av').replace(/γγ/g, 'ng').replace(/(^|\s)μπ/g, '$1b').replace(/(^|\s)ντ/g, '$1d').replace(/[α-ω]/g, (c) => LAT[c] ?? c).replace(/(^|[\s(-])([a-z])/g, (m, a, b) => a + b.toUpperCase());
  const cityLabel = (k) => (sel ? sel.querySelector('option[value="' + k + '"]')?.textContent : data.cities && data.cities[k]) || '';

  function render() {
    if (!data) return;
    const now = nowStr();
    let hs = (data.hospitals || []).filter((h) => !city || h.city === city).map((h) => ({ ...h, slots: h.slots.filter((s) => s.to > now) })).filter((h) => h.slots.length);
    const clinics = [...new Set(hs.flatMap((h) => h.slots.flatMap((s) => s.clinics.map(cn))))].sort((a, b) => cl(a).localeCompare(cl(b), EN ? 'en' : 'el'));
    if (pick && !fixed && !clinics.includes(pick)) pick = '';
    if (pick) hs = hs.map((h) => ({ ...h, slots: h.slots.filter((s) => s.clinics.some((c) => cn(c) === pick)) })).filter((h) => h.slots.length);
    // Σειρά: πρώτα όσα έχουν γενική εφημερία (π.χ. στην Πάτρα το Ρίο ή ο Άγιος Ανδρέας), μετά όσα έχουν τις περισσότερες κλινικές,
    // και στο τέλος τα νοσοκομεία της περιοχής που εφημερεύουν κάθε μέρα (Αίγιο, Καλάβρυτα κ.λπ.)
    const gen = (h) => h.slots.some((s) => !s.clinics.length || s.clinics.some((c) => GEN.has(c)));
    const nCl = (h) => new Set(h.slots.flatMap((s) => s.clinics)).size;
    const rank = (h) => (h.daily ? 2000 : 0) + (gen(h) ? 0 : 1000) - nCl(h);
    hs = hs.map((h, i) => [h, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map((x) => x[0]);
    const open = hs.filter((h) => h.slots.some((s) => s.from <= now)), later = hs.filter((h) => !h.slots.some((s) => s.from <= now));
    // Πάνω πάνω, με μία ματιά: ποιο νοσοκομείο έχει σήμερα τη γενική εφημερία
    const g1 = open.filter((h) => gen(h) && !h.daily), gTop = (g1.length ? g1 : open.filter((h) => gen(h))).slice(0, 4);
    const short = (h) => { const n0 = h.name.split(' - ')[0].trim(), n = n0.length < 5 ? h.name : n0; return h.address && h.address.length < 26 && !norm(n).includes(norm(h.address)) ? `${n} (${h.address})` : n; };
    const top = city && !pick && gTop.length ? `<p class="box gen"><b>${L('Σήμερα γενική εφημερία', 'General emergency today')}:</b> ${gTop.map((h) => `<b>${esc(short(h))}</b>`).join(', ')}${L('. Για συγκεκριμένη κλινική δες πιο κάτω.', '. For a specific specialty see below.')}</p>` : '';
    const card = (h) => {
      const cur = h.slots.find((s) => s.from <= now && now < s.to);
      const st = cur ? `<span class="st open">${L('Εφημερεύει ως', 'On duty until')} ${when(cur.to, now)}</span>` : `<span class="st">${L('Από', 'From')} ${when(h.slots[0].from, now)}</span>`;
      const rows = (h.daily ? h.slots.slice(0, 1) : h.slots).map((s) => `<div class="m"><b>${hm(s.from)} – ${hm(s.to)}${s.to.slice(0, 10) > s.from.slice(0, 10) ? L(' (επόμενης)', ' (next day)') : ''}</b><span class="sep"></span>${esc(s.clinics.map(cl).join(', ') || L('Γενική εφημερία', 'General emergency'))}</div>`).join('');
      return `<li class="ph"><div class="t"><b>${esc(h.name)}</b>${st}</div><div class="a">${EN && kindEn(h.name) ? `<i>${kindEn(h.name)}</i><span class="sep"></span>` : ''}${esc([h.address, townName(h)].filter(Boolean).join(', '))}${!city && data.cities ? '<span class="sep"></span>' + esc(cityLabel(h.city)) : ''}</div>${rows}
${h.daily ? `<div class="m">${esc(EN ? "Takes emergencies every day (the area's hospital). Call ahead for a specific specialty." : h.note || 'Εφημερεύει κάθε μέρα (το νοσοκομείο της περιοχής). Για συγκεκριμένη κλινική πάρε τηλέφωνο.')}</div>` : ''}<div class="m">${h.phone ? `<a href="tel:${esc(h.phone)}">${esc(phoneFmt(h.phone))}</a>${h.phone2 ? `<span class="sep"></span><a href="tel:${esc(h.phone2)}">${esc(phoneFmt(h.phone2))}</a>` : ''}<span class="sep"></span>` : `<span class="muted">${L('Δεν έχουμε τηλέφωνο', 'No phone number')}</span><span class="sep"></span>`}<a href="${esc(dir(h))}" target="_blank" rel="noopener">${L('Οδηγίες', 'Directions')}</a></div></li>`;
    };
    const chips = !fixed && clinics.length > 1 ? `<p><label class="pick">${L('Κλινική', 'Specialty')} <select id="clin"><option value="">${L('Όλες οι κλινικές', 'All specialties')}</option>${clinics.map((c) => `<option value="${esc(c)}"${c === pick ? ' selected' : ''}>${esc(cl(c))}</option>`).join('')}</select></label></p>` : '';
    box.innerHTML = `<h2>${L('Σήμερα', 'Today')}, ${dayName(now.slice(0, 10))}</h2>${top}${chips}` +
      (open.length ? `<h3>${L('Εφημερεύουν τώρα', 'On duty now')} <span class="n">${open.length}</span></h3><ul class="phs">${open.map(card).join('')}</ul>` : '') +
      (later.length ? `<h3>${L('Αργότερα', 'Later today')} <span class="n">${later.length}</span></h3><ul class="phs">${later.map(card).join('')}</ul>` : '') +
      (!hs.length ? (fixed ? `<p class="muted">Τώρα δεν βρήκαμε νοσοκομείο που να εφημερεύει για ${esc(fixed.toLowerCase())} εδώ. Δες <a href="../">όλες τις εφημερίες της πόλης</a>. Σε επείγον πάρε <b>166</b>.</p>` : L('<p class="muted">Δεν βρήκαμε εφημερία για αυτή την επιλογή. Σε επείγον πάρε <b>166</b>.</p>', '<p class="muted">No on-duty hospital found for this choice. In an emergency call <b>112</b>.</p>')) : '') +
      (EN ? `<p class="muted small">Source: vrisko.gr and Golden Pages (xo.gr). Last updated ${data.updated ? hm(data.updated) : '–'}. Rotas sometimes change: call before you go. Emergency: <b>112</b> or <b>166</b>.</p>` : `<p class="muted small">Πηγή: vrisko.gr και Χρυσός Οδηγός (xo.gr). Τελευταία ενημέρωση ${data.updated ? hm(data.updated) : '–'}. Οι εφημερίες αλλάζουν καμιά φορά: πάρε τηλέφωνο. Σε επείγον: <b>166</b> ή <b>112</b>.</p>`);
    const cs = box.querySelector('#clin');
    if (cs) cs.onchange = () => { pick = cs.value; render(); box.querySelector('#clin')?.focus(); };
  }
  async function load() {
    try {
      const r = await fetch('/data/hospitals.json?t=' + Math.floor(Date.now() / 36e5), { cache: 'no-store' });
      if (!r.ok) throw new Error(r.status);
      data = await r.json(); render();
    } catch (e) { if (!data && !box.querySelector('.ph')) box.innerHTML = L('<p class="muted">Δεν φόρτωσαν οι εφημερίες. Σε επείγον πάρε <b>166</b>.</p>', '<p class="muted">Could not load the hospitals. In an emergency call <b>112</b>.</p>'); }
  }
  load();
  setInterval(() => { if (document.activeElement?.id !== 'clin') render(); }, 60000); // όχι όσο είναι ανοιχτή η λίστα κλινικών
  setInterval(load, 15 * 60000);
})();
