#!/usr/bin/env node
/**
 * Baixa imagens e vídeos dos anúncios (os links do Facebook vencem em poucos dias).
 *   node tools/ad-library/download.js output/<file>.json [file2.json ...] [--top 10] [--min-days 7] [--match "regex"]
 *   node tools/ad-library/download.js output/<file>.json --ids 123,456     (baixa só esses)
 * Salva em output/creative/<data>/<ordem>-<pagina>-<ad_id>/ com info.txt (texto e link da Biblioteca).
 */
const fs = require('fs');
const path = require('path');
const { parseArgs, loadAds, rankAds, slug, outDir, download } = require('./lib');
const { opt, files } = parseArgs();
if (!files.length) { console.error('Falta o arquivo json, ex.: node tools/ad-library/download.js output/<arquivo>.json --top 10'); process.exit(1); }

const { all, ads } = loadAds(files, opt('match'));
let pick;
if (opt('ids')) { const ids = new Set(opt('ids').split(',').map(s => s.trim())); pick = all.filter(a => ids.has(a.ad_id)); }
else {
  const r = rankAds(ads, { top: parseInt(opt('top', '10'), 10), minDays: parseInt(opt('min-days', '7'), 10) });
  pick = r.winners.length ? r.winners : r.testing; // nicho sem vencedor ainda: baixa os em teste
}
if (!pick.length) { console.error('Nenhum anúncio para baixar. Tente --min-days menor ou tire o --match.'); process.exit(1); }

(async () => {
  const base = outDir('creative', new Date().toISOString().slice(0, 10));
  let nFiles = 0, nFail = 0;
  for (const [i, a] of pick.entries()) {
    const d = path.join(base, `${String(i + 1).padStart(2, '0')}-${slug(a.page_name).slice(0, 30)}-${a.ad_id}`);
    fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(path.join(d, 'info.txt'), [
      `Page: ${a.page_name}`, `Format: ${a.format} | ${a.days_running} dias | ${a.variants} variações | CTA: ${a.cta || '-'}`,
      `Início: ${a.start_date}`, `Biblioteca: ${a.library_url}`, a.link_url ? `Destino: ${a.link_url}` : '', '', a.title || '', a.body || '',
    ].filter(x => x !== null).join('\n'));
    const urls = [...(a.videos || []).map((u, j) => [u, 'video-' + (j + 1)]), ...(a.images || []).map((u, j) => [u, 'anh-' + (j + 1)])];
    if (!urls.length && a.video_preview) urls.push([a.video_preview, 'anh-bia']);
    for (const [u, name] of urls) (await download(u, path.join(d, name))) ? nFiles++ : nFail++;
    console.error(`[${i + 1}/${pick.length}] ${a.page_name}: ${urls.length} file`);
  }
  console.log(`OK baixados ${nFiles} arquivos de ${pick.length} anúncios -> ${base}${nFail ? `\n${nFail} falharam (link vencido: busque de novo e baixe na hora)` : ''}`);
})();
