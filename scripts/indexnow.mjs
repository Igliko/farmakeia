// IndexNow: λέει στη Bing (και Yandex, Seznam, Naver κ.ά.) ότι άλλαξαν οι σελίδες, για να τις ξαναδιαβάσουν γρήγορα.
// Τρέχει δύο φορές τη μέρα από το loop.yml και όταν αλλάζει ο κώδικας των σελίδων από το seo.yml. Το κλειδί είναι δημόσιο: το αρχείο 28f599be4c0119fb2f057f41e605e772.txt στη ρίζα του site.
import { readFile } from 'node:fs/promises';
const KEY = '28f599be4c0119fb2f057f41e605e772', HOST = 'anoixtafarmakeia.gr';
const xml = await readFile(new URL('../sitemap.xml', import.meta.url), 'utf8');
const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).filter((u) => u.startsWith('https://' + HOST + '/'));
const r = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'content-type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList: urls.slice(0, 10000) }),
});
// 200 ή 202 = εντάξει. 403 = δεν βρήκε το αρχείο-κλειδί, 422 = λάθος διευθύνσεις, 429 = πολλές φορές
console.log(`IndexNow: ${r.status} για ${urls.length} σελίδες`);
if (r.status >= 400) console.log(await r.text().catch(() => ''));
