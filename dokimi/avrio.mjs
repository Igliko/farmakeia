// Προσωρινή δοκιμή: δίνει το vrisko.gr το ΑΥΡΙΑΝΟ πρόγραμμα μιας περιοχής όταν πατηθεί το φίλτρο «αύριο»;
// Ανοίγει μία φορά τη σελίδα της περιοχής και στέλνει μία φορά τη φόρμα των φίλτρων. Γράφει μόνο περίληψη (dokimi/apantisi.txt).
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { parseList, merge } from '../scripts/parse.mjs';
const AREA = 'kalampaka', URL0 = `https://www.vrisko.gr/efimeries-farmakeion/${AREA}/`, JAR = '/tmp/cookies.txt', out = [];
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';
const curl = (...a) => { const s = execFileSync('curl', ['-sS', '-L', '--compressed', '--max-time', '40', '-A', UA, '-H', 'Accept-Language: el-GR,el;q=0.9,en;q=0.8', '-b', JAR, '-c', JAR, '-w', '\n%{http_code} %{content_type}', ...a], { maxBuffer: 3e7 }).toString(); const i = s.lastIndexOf('\n'); return [s.slice(0, i), s.slice(i + 1)]; };
const say = (t) => { out.push(t); console.log(t); };
const show = (label, html) => {
  const ps = merge(parseList(html));
  say(`${label}: ${html.length} χαρακτήρες, ${(html.match(/class="DutiesResult"/g) || []).length} αποτελέσματα, μέρες ${JSON.stringify([...new Set([...html.matchAll(/(\d{1,2}\/\d{1,2}\/20\d\d)/g)].map((m) => m[1]))])}`);
  for (const p of ps) say(`   ${p.name}: ${p.slots.map((s) => `${s.type} ${s.from}–${s.to}`).join(', ')}`);
};
const [a, sa] = curl(URL0); say('Σελίδα: ' + sa); show('ΣΗΜΕΡΑ', a);
const [b, sb] = curl('https://www.vrisko.gr/efimeries-farmakeion/ApplyFilters', '-H', 'X-Requested-With: XMLHttpRequest', '-H', 'Origin: https://www.vrisko.gr', '-e', URL0, '--data', 'Dates=Tomorrow&X-Requested-With=XMLHttpRequest');
say('Φίλτρο «αύριο»: ' + sb);
let html = b; try { const j = JSON.parse(b); say('JSON με πεδία: ' + Object.entries(j).map(([k, v]) => `${k}(${typeof v}${typeof v === 'string' ? ' ' + v.length : ''})`).join(', ')); html = Object.values(j).filter((v) => typeof v === 'string').join('\n'); } catch { say('Δεν είναι JSON. Αρχή: ' + b.replace(/\s+/g, ' ').slice(0, 200)); }
show('ΑΥΡΙΟ', html);
writeFileSync(new URL('./apantisi.txt', import.meta.url), out.join('\n') + '\n');
