// Εφημερεύοντα νοσοκομεία: ζωντανή λίστα από το data/hospitals.json (το γράφει το scripts/hospitals.mjs).
// Η σελίδα λέει ποια πόλη θέλει με data-city="athina" (κωδικός του vrisko), ή καμία για όλες.
(() => {
  const box = document.getElementById('live');
  if (!box) return;
  const city = document.body.dataset.city || '';
  const ATH = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Athens', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const nowStr = () => { const o = {}; for (const p of ATH.formatToParts(new Date())) o[p.type] = p.value; return `${o.year}-${o.month}-${o.day}T${o.hour}:${o.minute}`; };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hm = (s) => s.slice(11, 16);
  const dayName = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('el-GR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  const when = (s, now) => (s.slice(0, 10) === now.slice(0, 10) ? '' : s.slice(0, 10) > now.slice(0, 10) ? 'αύριο ' : '') + hm(s);
  const phoneFmt = (t) => { const d = (t || '').replace(/\D/g, ''); return d.length === 10 ? d.slice(0, 4) + ' ' + d.slice(4) : t || ''; };
  const dir = (h) => 'https://www.google.com/maps/dir/?api=1&destination=' + (h.lat != null ? h.lat + ',' + h.lng : encodeURIComponent(h.name + ', ' + h.address + ', ' + h.town));
  const norm = (x) => (x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  // «ΠΑΤΡΑ» -> «Πάτρα» (με τόνο) όταν είναι η πόλη της σελίδας
  const townName = (h) => { const c = data.cities && data.cities[h.city]; return c && norm(c) === norm(h.town) ? c : h.town ? h.town.charAt(0) + h.town.slice(1).toLowerCase() : ''; };
  let data = null, pick = '';

  function render() {
    if (!data) return;
    const now = nowStr();
    let hs = (data.hospitals || []).filter((h) => !city || h.city === city).map((h) => ({ ...h, slots: h.slots.filter((s) => s.to > now) })).filter((h) => h.slots.length);
    const clinics = [...new Set(hs.flatMap((h) => h.slots.flatMap((s) => s.clinics)))].sort((a, b) => a.localeCompare(b, 'el'));
    if (pick && !clinics.includes(pick)) pick = '';
    if (pick) hs = hs.map((h) => ({ ...h, slots: h.slots.filter((s) => s.clinics.includes(pick)) })).filter((h) => h.slots.length);
    const open = hs.filter((h) => h.slots.some((s) => s.from <= now)), later = hs.filter((h) => !h.slots.some((s) => s.from <= now));
    const card = (h) => {
      const cur = h.slots.find((s) => s.from <= now && now < s.to);
      const st = cur ? `<span class="st open">Εφημερεύει ως ${when(cur.to, now)}</span>` : `<span class="st">Από ${when(h.slots[0].from, now)}</span>`;
      const rows = (h.daily ? h.slots.slice(0, 1) : h.slots).map((s) => `<div class="m"><b>${hm(s.from)} – ${hm(s.to)}${s.to.slice(0, 10) > s.from.slice(0, 10) ? ' (επόμενης)' : ''}</b><span class="sep"></span>${esc(s.clinics.join(', ') || 'Γενική εφημερία')}</div>`).join('');
      return `<li class="ph"><div class="t"><b>${esc(h.name)}</b>${st}</div><div class="a">${esc([h.address, townName(h)].filter(Boolean).join(', '))}${!city && data.cities ? '<span class="sep"></span>' + esc(data.cities[h.city] || '') : ''}</div>${rows}
${h.daily ? `<div class="m">${esc(h.note || 'Εφημερεύει κάθε μέρα (το νοσοκομείο της περιοχής). Για συγκεκριμένη κλινική πάρε τηλέφωνο.')}</div>` : ''}<div class="m">${h.phone ? `<a href="tel:${esc(h.phone)}">${esc(phoneFmt(h.phone))}</a><span class="sep"></span>` : ''}<a href="${esc(dir(h))}" target="_blank" rel="noopener">Οδηγίες</a></div></li>`;
    };
    const chips = clinics.length > 1 ? `<div class="chips clin"><button type="button" data-c="" class="${pick ? '' : 'on'}">Όλες οι κλινικές</button>${clinics.map((c) => `<button type="button" data-c="${esc(c)}" class="${c === pick ? 'on' : ''}">${esc(c)}</button>`).join('')}</div>` : '';
    box.innerHTML = `<h2>Σήμερα, ${dayName(now.slice(0, 10))}</h2>${chips}` +
      (open.length ? `<h3>Εφημερεύουν τώρα <span class="n">${open.length}</span></h3><ul class="phs">${open.map(card).join('')}</ul>` : '') +
      (later.length ? `<h3>Αργότερα <span class="n">${later.length}</span></h3><ul class="phs">${later.map(card).join('')}</ul>` : '') +
      (!hs.length ? '<p class="muted">Δεν βρήκαμε εφημερία για αυτή την επιλογή. Σε επείγον πάρε <b>166</b>.</p>' : '') +
      `<p class="muted small">Πηγή: vrisko.gr και Χρυσός Οδηγός (xo.gr). Τελευταία ενημέρωση ${data.updated ? hm(data.updated) : '–'}. Οι εφημερίες αλλάζουν καμιά φορά: πάρε τηλέφωνο. Σε επείγον: <b>166</b> ή <b>112</b>.</p>`;
    box.querySelectorAll('.clin button').forEach((b) => (b.onclick = () => { pick = b.dataset.c; render(); }));
  }
  async function load() {
    try {
      const r = await fetch('/data/hospitals.json?t=' + Math.floor(Date.now() / 60000), { cache: 'no-store' });
      if (!r.ok) throw new Error(r.status);
      data = await r.json(); render();
    } catch (e) { if (!data) box.innerHTML = '<p class="muted">Δεν φόρτωσαν οι εφημερίες. Σε επείγον πάρε <b>166</b>.</p>'; }
  }
  load();
  setInterval(render, 60000);
  setInterval(load, 15 * 60000);
})();
