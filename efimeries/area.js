// Ζωντανές εφημερίες για τη σελίδα μιας περιοχής (/efimeries/<περιοχή>/).
// Τα δεδομένα είναι γραμμένα μέσα στη σελίδα από το scripts/seo.mjs (δες πιο κάτω, «rota»).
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
  const hours = (s) => (s.from.slice(0, 10) < nowStr().slice(0, 10) ? L('από χθες ως ', 'since yesterday, until ') + hm(s.to) : `${hm(s.from)} – ${hm(s.to)}${s.to.slice(0, 10) > s.from.slice(0, 10) ? L(' (επόμενης)', ' (next day)') : ''}`);
  const kind = (t) => (t === 'duty' ? L('Εφημερία', 'On duty') : L('Διευρυμένο', 'Extended hours'));
  const phoneFmt = (t) => { const d = (t || '').replace(/\D/g, ''); return d.length === 10 ? d.slice(0, 4) + ' ' + d.slice(4) : t || ''; };
  // Οδηγίες: με οδό και αριθμό στέλνουμε τη διεύθυνση, ο Google τη βρίσκει καλύτερα από τις συντεταγμένες μας (ίδιο με scripts/dest.mjs)
  function dest(p) {
    const a = (p.address || '').split(',').map((s) => s.trim()).filter(Boolean), s = (a[0] || '').split('&')[0].trim();
    const num = /[^\d\s]\s+\d+\s?[A-Za-zΑ-Ωα-ω]?(\s?[-–/]\s?\d+\s?[A-Za-zΑ-Ωα-ω]?)?$/.test(s) && !/χλμ/.test(s);
    if (a.length > 1 && (p.reg ? p.ap : p.zip && p.r && p.r !== 'patra' && (num || p.ap))) return encodeURIComponent([...new Set([num ? s : a[0], a[a.length - 1].split(' - ')[0]])].join(', ') + (p.zip ? ' ' + p.zip : ''));
    return p.lat != null ? p.lat + ',' + p.lng : encodeURIComponent([p.address, p.town].filter(Boolean).join(', '));
  }
  const dir = (p) => 'https://www.google.com/maps/dir/?api=1&destination=' + dest(p);

  function item(p, slots, now) {
    const open = slots.find((s) => s.from <= now && now < s.to);
    const next = slots.filter((s) => s.from > now).sort((a, b) => a.from.localeCompare(b.from))[0];
    const st = open ? `<span class="st open">${L('Ανοιχτό ως', 'Open until')} <strong>${hm(open.to)}</strong></span>`
      : next ? `<span class="st">${L('Ανοίγει', 'Opens')} ${next.from.slice(0, 10) > now.slice(0, 10) ? dayName(next.from.slice(0, 10)).split(' ')[0] + ' ' : ''}<strong>${hm(next.from)}</strong></span>`
      : `<span class="st">${L('Έκλεισε', 'Closed')}</span>`;
    const addr = [p.address, p.area, many.length ? p.town : ''].filter(Boolean).reduce((a, x) => (a.includes(x) ? a : a ? a + ', ' + x : x), '');
    return `<li class="ph"><div class="t"><b>${esc(p.name)}</b>${st}</div>
<div class="a">${esc(addr)}</div>
<div class="m">${slots.map((s) => `<span class="kb ${s.type === 'duty' ? 'kd' : 'ke'}">${kind(s.type)}</span> ${hours(s)}`).join('<span class="sep"></span>')}${p.phone ? `<span class="sep"></span><a href="tel:${esc(p.phone.replace(/[^\d+]/g, ''))}">${esc(phoneFmt(p.phone))}</a>` : ''}<span class="sep"></span><a href="${esc(dir(p))}" target="_blank" rel="noopener">${L('Οδηγίες', 'Directions')}</a><span class="sep"></span><a class="muted" href="mailto:info@anoixtafarmakeia.gr?subject=${encodeURIComponent(L('Λάθος στο φαρμακείο: ', 'Wrong info: ') + p.name)}&body=${encodeURIComponent(L('Τι είναι λάθος (κλειστό, άλλο ωράριο, λάθος τηλέφωνο ή διεύθυνση);\n\n', 'What is wrong (closed, other hours, wrong phone or address)?\n\n') + location.href)}">${L('Λάθος;', 'Wrong?')}</a></div></li>`;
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
    const ps = data.own ? data.pharmacies : (data.pharmacies || []).filter((p) => set.has(p.r || 'patra') || (p.rs || []).some((x) => set.has(x)));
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
    // Καμία εφημερία εδώ σήμερα: η σελίδα έχει ήδη τα πιο κοντινά που εφημερεύουν, τα αφήνουμε
    if (!todayHtml && box.dataset.near === today) return;
    const mapH = esc(document.querySelector('.cta')?.getAttribute('href') || '/xartis/');
    html += todayHtml || (EN ? `<p class="muted">We don't have today's rota for this area yet. Open the <a href="${mapH}">map</a> to see the nearest open pharmacies.</p>` : `<p class="muted">Δεν έχουμε ακόμα εφημερίες για σήμερα σε αυτή την περιοχή. Δες στον <a href="${mapH}">χάρτη</a> τα πιο κοντινά ανοιχτά φαρμακεία.</p>`);
    const tomHtml = sec(L('Εφημερεύουν', 'On duty'), groups.tduty, 'from') + sec(L('Διευρυμένο ωράριο', 'Extended hours'), groups.text, 'from');
    if (tomHtml) html += `<h2>${L('Αύριο', 'Tomorrow')}, ${dayName(tmrw)}</h2>` + tomHtml;
    // Λίγο μετά τα μεσάνυχτα: φαίνονται μόνο όσα άνοιξαν χθες, το πρόγραμμα της νέας μέρας δεν έχει έρθει
    if (!many.length && todayHtml && data.updated && data.updated.slice(0, 10) < today) html += `<p class="muted">${L('Το πρόγραμμα της νέας μέρας δεν έχει έρθει ακόμα. Ενημερώνεται μέσα στο πρωί.', "The new day's rota is not in yet. It is updated during the morning.")}</p>`;
    html += `<p class="muted small">${upd} ${L('Πάρε τηλέφωνο πριν πας: οι εφημερίες αλλάζουν καμιά φορά τελευταία στιγμή.', 'Call before you go: rotas sometimes change at the last minute.')}</p>`;
    const open = new Set([...box.querySelectorAll('.more[data-done]')].map((b) => b.previousElementSibling.previousElementSibling.textContent));
    box.innerHTML = html;
    box.querySelectorAll('.more').forEach((b) => {
      const show = () => { b.previousElementSibling.querySelectorAll('[hidden]').forEach((li) => (li.hidden = false)); b.hidden = true; b.dataset.done = 1; };
      b.onclick = show;
      if (open.has(b.previousElementSibling.previousElementSibling.textContent)) show(); // μένει ανοιχτό μετά την ανανέωση
    });
  }

  // Οι εφημερίες της περιοχής είναι ήδη γραμμένες μέσα στη σελίδα (<script id="rota">, από το scripts/seo.mjs):
  // φαίνονται αμέσως, χωρίς να κατεβαίνει το data/greece.json (1 MB). Εκείνο μένει για τους μεγάλους νομούς και ως εφεδρεία.
  const fromRota = (txt) => {
    const d = JSON.parse(txt);
    return { own: true, day: d.d, updated: d.u, pharmacies: d.p.map(([name, address, area, phone, lat, lng, town, sl, zip, ap]) => ({ name, address, area, phone, lat, lng, town, zip, ap, r: zip ? 1 : 'patra', slots: sl.map(([from, to, k]) => ({ from, to, type: k ? 'duty' : 'extended' })) })) };
  };
  const today = () => nowStr().slice(0, 10);
  const inPage = document.getElementById('rota');
  let last = null, at = 0;
  async function load() {
    at = Date.now();
    try {
      if (inPage) { // ξαναδιαβάζουμε την ίδια τη σελίδα (λίγα KB)
        const h = await fetch(location.pathname, { cache: 'no-store' }).then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); });
        const m = h.match(/<script type="application\/json" id="rota">([\s\S]*?)<\/script>/), d = m && fromRota(m[1]);
        if (d && d.day === today()) { last = d; render(last); return; }
      }
      const t = '?t=' + Math.floor(Date.now() / 600000);
      const want = [set.has('patra') && '/data/patra.json', [...set].some((x) => x !== 'patra') && '/data/greece.json'].filter(Boolean);
      const got = await Promise.all(want.map((u) => fetch(u + t, { cache: 'no-store' }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })));
      const ph = [], seen = new Set();
      for (const [i, d] of got.entries()) for (const p of d.pharmacies || []) if (!seen.has(p.id)) { seen.add(p.id); ph.push(want[i].includes('patra') ? { ...p, r: 'patra', town: 'Πάτρα' } : p); }
      // πότε ενημερώθηκε αυτή η περιοχή (η Πάτρα κάθε 15', οι άλλες όταν τις διάβασε το greece.mjs)
      const times = [...set].map((s) => (s === 'patra' ? got[want.indexOf('/data/patra.json')]?.updated : got[want.indexOf('/data/greece.json')]?.areas?.[s])).filter(Boolean).sort();
      last = { pharmacies: ph, updated: (many.length ? times.at(-1) : times[0]) || got.map((d) => d.updated).filter(Boolean).sort().at(-1) };
      render(last);
    } catch (e) {
      // χωρίς δίκτυο μένει ό,τι γράφει ήδη η σελίδα· μήνυμα μόνο αν δεν έχει τίποτα
      if (!last && !box.querySelector('.ph')) box.innerHTML = L('<p class="muted">Δεν φόρτωσαν οι εφημερίες. Έλεγξε τη σύνδεση ή άνοιξε τον <a href="/xartis/">χάρτη</a>.</p>', '<p class="muted">Could not load the rotas. Check your connection or open the <a href="/xartis/">map</a>.</p>');
    }
  }
  if (inPage) { try { last = fromRota(inPage.textContent); at = Date.now(); render(last); } catch (e) { last = null; } }
  if (!last || last.day !== today()) load();
  setInterval(() => last && render(last), 60000); // «ανοιχτό τώρα» σωστό κάθε λεπτό
  // ανανέωση μόνο όσο κάποιος κοιτάει τη σελίδα
  const again = () => { if (!document.hidden && Date.now() - at > 10 * 60000) load(); };
  setInterval(again, 60000);
  document.addEventListener('visibilitychange', again);
})();
