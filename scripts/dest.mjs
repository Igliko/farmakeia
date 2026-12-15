// Πού πάει το κουμπί «Οδηγίες»: κείμενο διεύθυνσης ή συντεταγμένες.
// Με οδό και αριθμό, ο Google βρίσκει το σωστό σημείο καλύτερα από τις δικές μας συντεταγμένες: σε 168 φαρμακεία που ξέραμε τη θέση τους από αλλού,
// οι δικές μας ήταν πάνω από 300 μ. έξω στο ένα τρίτο. Το ίδιο και όταν η θέση είναι «κατά προσέγγιση» (ap).
// Όσα δείχνουμε με το κανονικό ωράριο (reg, από το all.json) πάνε με διεύθυνση μόνο όταν η θέση τους είναι «κατά προσέγγιση».
// Συντεταγμένες μένουν στην Πάτρα (ακριβείς θέσεις, οι διευθύνσεις δεν γράφουν την πόλη), χωρίς ταχ. κώδικα και σε «34ο χλμ…».
// Η ίδια συνάρτηση είναι γραμμένη και στα index.html, xartis/index.html, efimeries/area.js, widget/embed.html και στην αγγλική λίστα (seo.mjs).
export function dest(p) {
  const a = (p.address || '').split(',').map((s) => s.trim()).filter(Boolean), s = (a[0] || '').split('&')[0].trim();
  const num = /[^\d\s]\s+\d+\s?[A-Za-zΑ-Ωα-ω]?(\s?[-–/]\s?\d+\s?[A-Za-zΑ-Ωα-ω]?)?$/.test(s) && !/χλμ/.test(s);
  if (a.length > 1 && (p.reg ? p.ap : p.zip && p.r && p.r !== 'patra' && (num || p.ap))) return encodeURIComponent([...new Set([num ? s : a[0], a[a.length - 1].split(' - ')[0]])].join(', ') + (p.zip ? ' ' + p.zip : ''));
  return p.lat != null ? p.lat + ',' + p.lng : encodeURIComponent([p.address, p.town].filter(Boolean).join(', '));
}
export const byText = (p) => !/^[\d.]+,[\d.]+$/.test(dest(p));
