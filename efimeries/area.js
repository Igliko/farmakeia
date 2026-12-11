// Ζωντανές εφημερίες για τη σελίδα μιας περιοχής (/efimeries/<περιοχή>/).
// Ίδια δεδομένα με τον χάρτη: data/patra.json (Πάτρα, κάθε 15') ή data/greece.json (υπόλοιπη Ελλάδα).
(() => {
  // Μία περιοχή (data-slug) ή όλος ο νομός (data-slugs="a,b,c")
  const slug = document.body.dataset.slug;
  const many = (document.body.dataset.slugs || '').split(',').filter(Boolean), set = new Set(many.length ? many : [slug]);
  const box = document.getElementById('live');
  if ((!slug && !many.length) || !box) return;
  // Αγγλική σελίδα (/en/pharmacies/...): ίδια λίστα, αγγλικό κείμενο
  const EN = document.documentElement.lang === 'en', L = (el, en) => (EN ? en : el);
  const ATH = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Athens', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const nowStr = () => { const o = {}; for (const p of ATH.formatToParts(new Date())) o[p.type] = p.value; return `${o.year}-${o.month}-${o.day}T${o.hour}:${o.minute}`; };
  const addDay = (d, n) => { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
  const dayName = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString(EN ? 'en-GB' : 'el-GR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hm = (s) => s.slice(11, 16);
  const hours = (s) => `${hm(s.from)} – ${hm(s.to)}${s.to.slice(0, 10) > s.from.slice(0, 10) ? L(' (επόμενης)', ' (next day)') : ''}`;
  const kind = (t) => (t === 'duty' ? L('Εφημερία', 'On duty') : L('Διευρυμένο', 'Extended hours'));
  const phoneFmt = (t) => { const d = (t || '').replace(/\D/g, ''); return d.length === 10 ? d.slice(0, 4) + ' ' + d.slice(4) : t || ''; };
  const dir = (p) => 'https://www.google.com/maps/dir/?api=1&destination=' + (p.lat != null ? p.lat + ',' + p.lng : encodeURIComponent(p.address + ', ' + (p.zip || '') + ' ' + (p.town || '')));

  function item(p, slots, now) {
    const open = slots.find((s) => s.from <= now && now < s.to);
    const next = slots.filter((s) => s.from > now).sort((a, b) => a.from.localeCompare(b.from))[0];
    const st = open ? `<span class="st open">${L('Ανοιχτό ως', 'Open until')} ${hm(open.to)}</span>`
      : next ? `<span class="st">${L('Ανοίγει', 'Opens')} ${next.from.slice(0, 10) > now.slice(0, 10) ? dayName(next.from.slice(0, 10)).split(' ')[0] + ' ' : ''}${hm(next.from)}</span>`
      : `<span class="st">${L('Έκλεισε', 'Closed')}</span>`;
    const addr = [p.address, p.area, many.length ? p.town : ''].filter(Boolean).reduce((a, x) => (a.includes(x) ? a : a ? a + ', ' + x : x), '');
    return `<li class="ph"><div class="t"><b>${esc(p.name)}</b>${st}</div>
<div class="a">${esc(addr)}</div>
<div class="m">${slots.map((s) => `<span class="kb ${s.type === 'duty' ? 'kd' : 'ke'}">${kind(s.type)}</span> ${hours(s)}`).join('<span class="sep"></span>')}${p.phone ? `<span class="sep"></span><a href="tel:${esc(p.phone.replace(/[^\d+]/g, ''))}">${esc(phoneFmt(p.phone))}</a>` : ''}<span class="sep"></span><a href="${esc(dir(p))}" target="_blank" rel="noopener">${L('Οδηγίες', 'Directions')}</a></div></li>`;
  }

  // Κείμενο περίληψης: ίδιο με το sumTxt του scripts/seo.mjs
  function sumTxt(duty, night, ext) {
    const n = (k, one, many) => (k === 1 ? one : many.replace('#', k));
    const nt = !night ? '' : night === duty ? (duty === 1 ? ' (ανοιχτό και μετά τα μεσάνυχτα)' : ' (και τα ' + duty + ' ανοιχτά και μετά τα μεσάνυχτα)') : n(night, ' (το 1 ανοιχτό και μετά τα μεσάνυχτα)', ' (τα # ανοιχτά και μετά τα μεσάνυχτα)');
    if (!duty) return `δεν εφημερεύει κανένα φαρμακείο, αλλά ${n(ext, '1 έχει', '# έχουν')} διευρυμένο ωράριο.`;
    return `${n(duty, 'εφημερεύει 1 φαρμακείο', 'εφημερεύουν # φαρμακεία')}${nt}.${ext ? n(ext, ' Άλλο 1 έχει διευρυμένο ωράριο.', ' Άλλα # έχουν διευρυμένο ωράριο.') : ''}`;
  }

  function render(data) {
    const now = nowStr(), today = now.slice(0, 10), tmrw = addDay(today, 1);
    const ps = (data.pharmacies || []).filter((p) => set.has(p.r || 'patra'));
    const groups = { open: [], duty: [], ext: [], tduty: [], text: [] };
    for (const p of ps) {
      const slots = (p.slots || []).filter((s) => s.to > now);
      const openNow = slots.filter((s) => s.from <= now);
      const tod = slots.filter((s) => s.from.slice(0, 10) === today && s.from > now);
      const tom = slots.filter((s) => s.from.slice(0, 10) === tmrw);
      if (openNow.length) groups.open.push([p, [...openNow, ...tod]]);
      else if (tod.length) (tod.some((s) => s.type === 'duty') ? groups.duty : groups.ext).push([p, tod]);
      if (tom.length) (tom.some((s) => s.type === 'duty') ? groups.tduty : groups.text).push([p, tom]);
    }
    const by = (k) => (a, b) => (a[1][0][k] || '').localeCompare(b[1][0][k] || '') || a[0].name.localeCompare(b[0].name, 'el');
    // Μεγάλες λίστες (π.χ. Αθήνα): τα πρώτα 25 και κουμπί «Δες και τα άλλα»
    const sec = (title, arr, sortKey) => arr.length ? `<h3>${title} <span class="n">${arr.length}</span></h3><ul class="phs">${arr.sort(by(sortKey)).map(([p, s], i) => item(p, s, now).replace('<li class="ph">', i < 25 ? '<li class="ph">' : '<li class="ph" hidden>')).join('')}</ul>${arr.length > 25 ? `<button type="button" class="more">${L('Δες και τα άλλα', 'Show')} ${arr.length - 25}${L('', ' more')}</button>` : ''}` : '';
    const upd = data.updated ? (EN ? `Last updated: ${dayName(data.updated.slice(0, 10))}, ${hm(data.updated)}. Source: the rota of the local Pharmacists' Association (via vrisko.gr).` : `Τελευταία ενημέρωση${many.length ? '' : ' για αυτή την περιοχή'}: ${dayName(data.updated.slice(0, 10))}, ${hm(data.updated)}. Πηγή: πρόγραμμα του Φαρμακευτικού Συλλόγου (μέσω vrisko.gr).`) : '';
    let html = `<h2>${L('Σήμερα', 'Today')}, ${dayName(today)}</h2>`;
    // Περίληψη της ημέρας (ίδια με αυτή που γράφει το scripts/seo.mjs στη σελίδα)
    const where = document.body.dataset.where;
    if (where && !EN) {
      const pt = ps.map((p) => (p.slots || []).filter((s) => s.from.slice(0, 10) === today)).filter((sl) => sl.length);
      const duty = pt.filter((sl) => sl.some((s) => s.type === 'duty')), ext = pt.length - duty.length;
      const night = duty.filter((sl) => sl.some((s) => s.type === 'duty' && s.to.slice(0, 10) > today)).length;
      if (pt.length) html = `<p class="sum">${esc(`Σήμερα ${where} ` + sumTxt(duty.length, night, pt.length - duty.length))}</p>` + html;
    }
    const todayHtml = sec(L('Ανοιχτά τώρα', 'Open now'), groups.open, 'to') + sec(L('Εφημερεύουν αργότερα σήμερα', 'On duty later today'), groups.duty, 'from') + sec(L('Διευρυμένο ωράριο αργότερα σήμερα', 'Extended hours later today'), groups.ext, 'from');
    const mapH = esc(document.querySelector('.cta')?.getAttribute('href') || '/xartis/');
    html += todayHtml || (EN ? `<p class="muted">We don't have today's rota for this area yet. Open the <a href="${mapH}">map</a> to see the nearest open pharmacies.</p>` : `<p class="muted">Δεν έχουμε ακόμα εφημερίες για σήμερα σε αυτή την περιοχή. Δες στον <a href="${mapH}">χάρτη</a> τα πιο κοντινά ανοιχτά φαρμακεία.</p>`);
    const tomHtml = sec(L('Εφημερεύουν', 'On duty'), groups.tduty, 'from') + sec(L('Διευρυμένο ωράριο', 'Extended hours'), groups.text, 'from');
    if (tomHtml) html += `<h2>${L('Αύριο', 'Tomorrow')}, ${dayName(tmrw)}</h2>` + tomHtml;
    html += `<p class="muted small">${upd} ${L('Πάρε τηλέφωνο πριν πας: οι εφημερίες αλλάζουν καμιά φορά τελευταία στιγμή.', 'Call before you go: rotas sometimes change at the last minute.')}</p>`;
    const open = new Set([...box.querySelectorAll('.more[data-done]')].map((b) => b.previousElementSibling.previousElementSibling.textContent));
    box.innerHTML = html;
    box.querySelectorAll('.more').forEach((b) => {
      const show = () => { b.previousElementSibling.querySelectorAll('[hidden]').forEach((li) => (li.hidden = false)); b.hidden = true; b.dataset.done = 1; };
      b.onclick = show;
      if (open.has(b.previousElementSibling.previousElementSibling.textContent)) show(); // μένει ανοιχτό μετά την ανανέωση
    });
  }

  let last = null;
  async function load() {
    try {
      const t = '?t=' + Math.floor(Date.now() / 60000);
      const want = [set.has('patra') && '/data/patra.json', [...set].some((x) => x !== 'patra') && '/data/greece.json'].filter(Boolean);
      const got = await Promise.all(want.map((u) => fetch(u + t, { cache: 'no-store' }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })));
      const ph = [], seen = new Set();
      for (const [i, d] of got.entries()) for (const p of d.pharmacies || []) if (!seen.has(p.id)) { seen.add(p.id); ph.push(want[i].includes('patra') ? { ...p, r: 'patra', town: 'Πάτρα' } : p); }
      // πότε ενημερώθηκε αυτή η περιοχή (η Πάτρα κάθε 15', οι άλλες όταν τις διάβασε το greece.mjs)
      const times = [...set].map((s) => (s === 'patra' ? got[want.indexOf('/data/patra.json')]?.updated : got[want.indexOf('/data/greece.json')]?.areas?.[s])).filter(Boolean).sort();
      last = { pharmacies: ph, updated: (many.length ? times.at(-1) : times[0]) || got.map((d) => d.updated).filter(Boolean).sort().at(-1) };
      render(last);
    } catch (e) {
      if (!last) box.innerHTML = L('<p class="muted">Δεν φόρτωσαν οι εφημερίες. Έλεγξε τη σύνδεση ή άνοιξε τον <a href="/xartis/">χάρτη</a>.</p>', '<p class="muted">Could not load the rotas. Check your connection or open the <a href="/xartis/">map</a>.</p>');
    }
  }
  load();
  setInterval(() => last && render(last), 60000); // «ανοιχτό τώρα» σωστό κάθε λεπτό
  setInterval(load, 10 * 60000);
})();
