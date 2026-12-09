#!/usr/bin/env node
/**
 * Ranking dos vencedores a partir do scrape.js: muito tempo no ar + muitas variações = tem dinheiro investido.
 *   node tools/ad-library/rank.js output/<file>.json [file2.json ...] [--top 15] [--min-days 7] [--match "emagrec|barriga"]
 * Passe vários arquivos (palavras do mesmo nicho) para juntar; repetidos contam uma vez.
 */
const fs = require('fs');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const files = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1].startsWith('--')));
const top = parseInt(opt('top', '15'), 10);
const minDays = parseInt(opt('min-days', '7'), 10);           // anúncio com menos de N dias ainda não é sinal de vencedor
const testVariants = parseInt(opt('test-variants', '3'), 10); // anúncio novo com N+ variações = em teste
const match = opt('match') && new RegExp(opt('match'), 'i');  // filtra por página / título / texto
if (!files.length) { console.error('Falta o arquivo json, ex.: node tools/ad-library/rank.js output/<arquivo>.json'); process.exit(1); }
const byId = new Map();
for (const f of files) for (const a of JSON.parse(fs.readFileSync(f, 'utf8')).ads || []) byId.set(a.ad_id, a);
const all = [...byId.values()];
const ads = match ? all.filter(a => match.test(`${a.page_name} ${a.title} ${a.body}`)) : all;

// junta pelo criativo para não contar duas vezes
const groups = new Map();
for (const a of ads) {
  const k = a.collation_id || a.ad_id;
  const g = groups.get(k);
  if (!g || (a.days_running || 0) > (g.days_running || 0)) groups.set(k, { ...a, variants: Math.max(a.variants || 1, g ? g.variants : 1) });
}
const score = a => (a.days_running || 0) + Math.min(a.variants || 1, 30) * 2;
const list = [...groups.values()];
const ranked = list.filter(a => (a.days_running || 0) >= minDays).sort((a, b) => score(b) - score(a)).slice(0, top);
// novo e muito duplicado = concorrente testando, ainda não é vencedor
const testing = list.filter(a => (a.days_running || 0) < minDays && (a.variants || 1) >= testVariants).sort((a, b) => b.variants - a.variants).slice(0, 10);

console.log(`Lidos ${files.length} arquivo(s), ${all.length} anúncios, ${ads.length} depois do filtro, ${list.length} criativos diferentes.
`);
console.log(`# Anúncios vencedores (nota = dias no ar + 2×variações, a partir de ${minDays} dias)\n`);
if (!ranked.length) console.log('(Nenhum anúncio com dias suficientes: o nicho está testando muito. Veja "Em teste" abaixo, ou use --min-days 3.)');
ranked.forEach((a, i) => {
  console.log(`${i + 1}. [${a.page_name}] ${a.format} | ${a.days_running}d | ${a.variants} variações | CTA: ${a.cta || '-'}`);
  console.log(`   Hook: ${(a.body || '').replace(/\s+/g, ' ').slice(0, 160)}`);
  console.log(`   ${a.library_url}`);
});
if (testing.length) {
  console.log('\n# Em teste (menos de ' + minDays + ' dias, várias variações)');
  testing.forEach(a => console.log(`- [${a.page_name}] ${a.format} | ${a.days_running}d | ${a.variants} variações | ${(a.body || '').replace(/\s+/g, ' ').slice(0, 100)}\n  ${a.library_url}`));
}
const fmt = {}; ads.forEach(a => fmt[a.format] = (fmt[a.format] || 0) + 1);
const cta = {}; ads.forEach(a => a.cta && (cta[a.cta] = (cta[a.cta] || 0) + 1));
console.log('\nFormato:', JSON.stringify(fmt), '\nBotão:', JSON.stringify(cta));
