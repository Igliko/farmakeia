// «Βάλε το στο κινητό σου»: εικονίδιο στην αρχική οθόνη που ανοίγει κατευθείαν την πόλη.
// Κάθε πόλη έχει δικό της app.webmanifest (το φτιάχνει το scripts/seo.mjs), γι' αυτό το εικονίδιο ξέρει ποια σελίδα να ανοίξει.
(() => {
  const EN = document.documentElement.lang === 'en', L = (el, en) => (EN ? en : el);
  const ua = navigator.userAgent;
  const ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const touch = matchMedia('(hover:none) and (pointer:coarse)').matches;
  const app = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const inApp = /FBAN|FBAV|FB_IAB|Instagram|Viber|Line\/|MicroMessenger|TikTok|musical_ly/i.test(ua); // browser μέσα σε άλλη εφαρμογή: εκεί δεν γίνεται
  // Μέτρηση χωρίς cookies: ανοίγει κρυφά μια άδεια σελίδα /metrisi/…/ και το Cloudflare μετράει την προβολή της
  const count = (what) => { try { const f = document.createElement('iframe'); f.src = '/metrisi/' + what + '/'; f.hidden = true; f.title = ''; f.setAttribute('aria-hidden', 'true'); document.body.append(f); setTimeout(() => f.remove(), 20000); } catch (e) {} };

  if (app) {
    let first = true;
    try { first = !sessionStorage.getItem('app'); sessionStorage.setItem('app', '1'); } catch (e) {}
    if (first) count('anoigma');
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {}); // χωρίς ίντερνετ δείχνει την τελευταία λίστα
  }

  const box = document.getElementById('kinito');
  if (box && app) box.style.display = 'none';
  if (!box || app) return;
  const btn = box.querySelector('button'), how = box.querySelector('.how');
  let bip = null;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); bip = e; });
  addEventListener('appinstalled', () => { count('egkatastasi'); how.hidden = false; how.innerHTML = L('<b>Έτοιμο!</b> Θα το βρεις στο κινητό σου με τον πράσινο σταυρό.', '<b>Done!</b> Look for the green cross on your phone.'); btn.hidden = true; });

  function steps() {
    const here = location.host + location.pathname;
    how.innerHTML = !touch && !ios ? L(`Άνοιξε αυτή τη σελίδα από το κινητό σου και πάτα «Βάλε το στο κινητό σου»: <b>${here}</b>`, `Open this page on your phone and tap “Add to your phone”: <b>${here}</b>`)
      : inApp ? L(`Είσαι μέσα σε άλλη εφαρμογή και από εδώ δεν γίνεται. Άνοιξε πρώτα τη σελίδα στο ${ios ? 'Safari' : 'Chrome'}, από το μενού με τις τρεις τελίτσες.`, `This does not work inside another app. First open the page in ${ios ? 'Safari' : 'Chrome'}, from the menu with the three dots.`)
      : ios ? L('<ol><li>Πάτα <b>Κοινή χρήση</b>, το τετράγωνο με το βελάκι προς τα πάνω. Αν δεν το βλέπεις, πάτα πρώτα τις τρεις τελίτσες.</li><li>Κατέβα λίγο και διάλεξε <b>«Προσθήκη στην οθόνη Αφετηρίας»</b>.</li><li>Πάτα <b>Προσθήκη</b>.</li></ol>', '<ol><li>Tap <b>Share</b>, the square with the arrow pointing up. If you don’t see it, tap the three dots first.</li><li>Scroll down and choose <b>Add to Home Screen</b>.</li><li>Tap <b>Add</b>.</li></ol>')
      : L('<ol><li>Πάτα το μενού του browser, τις <b>τρεις τελίτσες</b>.</li><li>Διάλεξε <b>«Προσθήκη στην αρχική οθόνη»</b> ή «Εγκατάσταση εφαρμογής».</li></ol>', '<ol><li>Tap the browser menu, the <b>three dots</b>.</li><li>Choose <b>Add to Home screen</b> or “Install app”.</li></ol>');
    how.hidden = false;
  }
  btn.onclick = () => {
    count('patima');
    try { gtag('event', 'install_click'); } catch (e) {}
    if (!bip) return steps();
    const p = bip; bip = null;
    p.prompt();
  };
  // Από το /widget/ έρχεται με #kinito: δείξε το κουμπί και, όπου χρειάζονται, τα βήματα
  if (location.hash === '#kinito') { box.classList.add('on'); if (!touch || ios || inApp) steps(); if (!touch) btn.hidden = true; box.scrollIntoView({ block: 'center' }); }
})();
