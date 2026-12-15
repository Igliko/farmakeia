# Εφημερίες Φαρμακείων

Ποια φαρμακεία είναι ανοιχτά **τώρα** σε όλη την Ελλάδα, σε χάρτη: https://anoixtafarmakeia.gr/

## Τι υπάρχει εδώ

| Φάκελος / αρχείο | Τι κάνει |
|---|---|
| `index.html` | Αρχική σελίδα: «Βρες τα πιο κοντινά μου», αναζήτηση πόλης, κείμενο για τη Google. |
| `xartis/index.html` | Ο χάρτης (MapLibre + λίστα), στο /xartis/. Δεν έχει build, είναι ένα αρχείο. |
| `data/` | Τα δεδομένα. Γράφονται αυτόματα, μην τα αλλάζεις με το χέρι. |
| `scripts/update.mjs` | Εφημερίες Πάτρας από το vrisko.gr → `data/patra.json` (κάθε 15′). |
| `scripts/greece.mjs` | Εφημερίες υπόλοιπης Ελλάδας από το vrisko.gr → `data/greece.json`, `data/towns.json` (κάθε ~2 ώρες, 120 περιοχές τη φορά). |
| `scripts/osm.mjs`, `scripts/overture.py`, `scripts/merge.mjs` | Όλα τα φαρμακεία (και όσα δεν εφημερεύουν) από OpenStreetMap + Overture Maps → `data/all.json` (μία φορά την εβδομάδα). |
| `scripts/sanity.mjs`, `scripts/positions.mjs`, `scripts/match.mjs`, `scripts/fixpos.mjs` | Θέσεις στον χάρτη: βρίσκουν τις λάθος ή αβέβαιες (άλλη πόλη, θέση άλλου φαρμακείου, μόνο ο δρόμος), τις διορθώνουν από OpenStreetMap/Overture/vrisko ή τις γράφουν «κατά προσέγγιση». Τρέχουν μετά από κάθε ενημέρωση της Ελλάδας. |
| `scripts/dest.mjs` | Πού πάει το κουμπί «Οδηγίες»: στη διεύθυνση (αν έχει οδό και αριθμό) ή στις συντεταγμένες. |
| `efimeries/`, `scripts/seo.mjs` | Μία σελίδα για κάθε περιοχή (`/efimeries/patra/` κ.λπ.) για να βρίσκει το σάιτ η Google. Οι εφημερίες της ημέρας φορτώνονται ζωντανά (`efimeries/area.js`). Ξαναγράφει και το `sitemap.xml`. |
| `scripts/pages.py` | Σελίδες κειμένου (Σχετικά, Απόρρητο, Οδηγός) με το email από τη μεταβλητή `CONTACT_EMAIL`. |
| `bot/` | Το Telegram bot (Cloudflare Worker). Διαβάζει τα `data/*.json` από το σάιτ. |

## Αυτόματες εργασίες (καρτέλα Actions)

- **Αυτόματη ενημέρωση (συνεχής)** (`loop.yml`): τρέχει ~5 ώρες και στο τέλος ξεκινάει την επόμενη. Κάνει όλες τις ενημερώσεις. Αν σταματήσει, πάτα **Run workflow**.
- **Όλα τα φαρμακεία (OpenStreetMap / Overture Maps)**: χειροκίνητη ανανέωση της μεγάλης λίστας.
- **Σελίδες περιοχών (για τη Google)** (`seo.yml`): μία φορά την εβδομάδα, ή όταν αλλάζει το `scripts/seo.mjs`.
- **Σελίδες κειμένου** (`pages-text.yml`): όταν αλλάζει το `scripts/pages.py`.
- **Telegram bot**: ξαναστήνει το bot όταν αλλάζει κάτι στο `bot/`. Θέλει τα secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `TELEGRAM_TOKEN`.

## Πηγές

Εφημερίες: vrisko.gr (Φαρμακευτικοί Σύλλογοι) · Φαρμακεία: © OpenStreetMap contributors (ODbL), © Overture Maps Foundation (CDLA-Permissive-2.0) · Χάρτης: OpenFreeMap · Δορυφόρος: Esri World Imagery.
