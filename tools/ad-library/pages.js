#!/usr/bin/env node
/**
 * Ranking dos anunciantes do nicho: quem roda mais anúncios, quem sobe anúncio novo sempre, quem tem anúncio antigo no ar.
 *   node tools/ad-library/pages.js output/<file>.json [file2.json ...] [--top 15] [--match "regex"] [--watchlist]
 * --watchlist: imprime também o JSON para colar no watchlist.json e monitorar essas páginas.
 */
const { parseArgs, loadAds, rankPages } = require('./lib');
const { opt, flag, files } = parseArgs(['watchlist']);
if (!files.length) { console.error('Falta o arquivo json, ex.: node tools/ad-library/pages.js output/<arquivo>.json'); process.exit(1); }
const top = parseInt(opt('top', '15'), 10);
const { ads } = loadAds(files, opt('match'));
const pages = rankPages(ads).slice(0, top);

console.log(`# Top ${pages.length} anunciantes em ${ads.length} anúncios\n`);
console.log('Anúncios = quantos estão no ar | Novos 7 dias = subiram na última semana (está escalando) | Mais antigo = anúncio há mais tempo no ar\n');
pages.forEach((p, i) => {
  console.log(`${i + 1}. ${p.page_name} (page_id ${p.page_id})`);
  console.log(`   ${p.ads} anúncios, ${p.creatives} criativos | novos 7 dias: ${p.new_7d} | mais antigo: ${p.max_days} dias, média ${p.avg_days} dias | ${p.top_format} | CTA: ${p.top_cta}${p.sites.length ? ' | web: ' + p.sites.join(', ') : ''}`);
  console.log(`   ${p.library_url}`);
});
if (flag('watchlist')) {
  console.log('\n# Cole em "pages" no watchlist.json:');
  console.log(JSON.stringify(pages.map(p => ({ id: p.page_id, name: p.page_name })), null, 2));
}
