#!/usr/bin/env node
/**
 * Puxa anúncios da Biblioteca de Anúncios do Meta.
 * A API oficial não devolve anúncios comerciais fora da União Europeia, então a ferramenta abre a página como uma pessoa
 * và bắt dữ liệu trang tự tải về. Không cần đăng nhập Facebook, không cần token.
 *
 * Uso:
 *   node tools/ad-library/scrape.js --q "emagrecer" --max 60
 *   node tools/ad-library/scrape.js --page-id 123456789 --max 100
 *   node tools/ad-library/scrape.js --page https://www.facebook.com/ten.page   (cola o link, descobre o ID sozinho)
 * Opções:
 *   --country BR (padrão) | --status active (padrão) | --lang pt | --date-min AAAA-MM-DD | --date-max AAAA-MM-DD | --platform instagram
 *   --media all|image|video | --out arquivo.json | --headed (mostra o navegador)
 *   --sort top|new (top: mais vistos primeiro; new: mais novos primeiro)
 *   --loose (qualquer uma das palavras em vez da frase exata: traz mais, mas com mais coisa fora do tema)
 *   --cdp-port 9222 (usa um Chrome já aberto com --remote-debugging-port; só se for bloqueado. Atenção: usa a sessão desse Chrome)
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const flag = (k) => argv.includes('--' + k);

const q = arg('q');
let pageId = arg('page-id') || arg('page'); // aceita o número ou o link facebook.com/... (converte para o ID)
const country = arg('country', 'BR'), status = arg('status', 'active'), media = arg('media', 'all');
const max = parseInt(arg('max', '50'), 10), cdpPort = arg('cdp-port');
if (!q && !pageId) { console.error('Falta --q "palavra-chave" ou --page-id <id>'); process.exit(1); }

function buildUrl() {
  const params = new URLSearchParams({ active_status: status, ad_type: 'all', country, media_type: media });
  // Filtros extras da Biblioteca (versão BR): idioma do anúncio, data de início e plataforma
  if (arg('lang')) params.set('content_languages[0]', arg('lang'));
  if (arg('date-min')) params.set('start_date[min]', arg('date-min'));
  if (arg('date-max')) params.set('start_date[max]', arg('date-max'));
  if (arg('platform')) params.set('publisher_platforms[0]', arg('platform'));
  if (pageId) { params.set('view_all_page_id', pageId); params.set('search_type', 'page'); }
  // Padrão é a frase exata: o --loose traz anúncio que só tem uma das palavras, com muita coisa fora do tema
  else if (flag('loose')) { params.set('q', q); params.set('search_type', 'keyword_unordered'); }
  else { params.set('q', `"${q.replace(/"/g, '')}"`); params.set('search_type', 'keyword_exact_phrase'); }
  // --sort top (padrão): mais impressões primeiro, aparecem os antigos e vencedores.
  // --sort new: mais novos primeiro, para pegar o que o concorrente acabou de subir.
  const sort = arg('sort', 'top') === 'new' ? '&sort_data[direction]=desc&sort_data[mode]=relevancy_monthly_grouped' : '&sort_data[direction]=desc&sort_data[mode]=total_impressions';
  const url = 'https://www.facebook.com/ads/library/?' + params.toString() + sort;
  return url;
}

const ads = new Map();

// Dados em várias camadas: percorre tudo; objeto com ad_archive_id + snapshot é um anúncio
function walk(node) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) return node.forEach(walk);
  if (node.ad_archive_id && node.snapshot) addAd(node);
  for (const k in node) walk(node[k]);
}

const imgUrl = (x) => (typeof x === 'string' ? x : x && (x.original_image_url || x.resized_image_url || x.watermarked_resized_image_url)) || null;

function addAd(a) {
  const s = a.snapshot || {};
  const cards = s.cards || [];
  const c0 = cards[0] || {};
  const id = String(a.ad_archive_id);
  const prev = ads.get(id);
  const startMs = a.start_date ? a.start_date * 1000 : null;
  const endMs = a.end_date && !a.is_active ? a.end_date * 1000 : null;
  const days = startMs ? Math.max(1, Math.round(((endMs || Date.now()) - startMs) / 86400000)) : null;
  const row = {
    ad_id: id,
    library_url: 'https://www.facebook.com/ads/library/?id=' + id,
    page_id: String(a.page_id || s.page_id || ''),
    page_name: a.page_name || s.page_name || '',
    is_active: a.is_active,
    start_date: startMs ? new Date(startMs).toISOString().slice(0, 10) : null,
    end_date: endMs ? new Date(endMs).toISOString().slice(0, 10) : null,
    days_running: days,
    variants: a.collation_count || 1,           // quantas variações do mesmo criativo
    collation_id: a.collation_id || null,
    platforms: a.publisher_platform || [],
    format: s.display_format || null,           // IMAGE / VIDEO / MULTI_IMAGES / DCO
    body: (s.body && s.body.text) || c0.body || '',
    title: s.title || c0.title || '',
    cta: s.cta_text || c0.cta_text || '',
    link_url: s.link_url || c0.link_url || '',
    link_caption: s.caption || c0.caption || '',
    images: [...new Set([...(s.images || []), ...cards].map(imgUrl).filter(Boolean))],
    videos: [...new Set([...(s.videos || []), ...cards].map(v => v.video_hd_url || v.video_sd_url).filter(Boolean))],
    video_preview: (s.videos && s.videos[0] && s.videos[0].video_preview_image_url) || c0.video_preview_image_url || null,
    card_count: cards.length,
  };
  // não deixa uma leitura incompleta apagar o que já tinha
  if (prev) for (const k in row) if (row[k] == null || row[k] === '' || (Array.isArray(row[k]) && !row[k].length)) row[k] = prev[k];
  ads.set(id, row);
}

function parseText(t) {
  if (!t || !t.includes('ad_archive_id')) return;
  for (const line of t.replace(/^for \(;;\);/, '').split('\n')) {
    try { walk(JSON.parse(line)); } catch { /* não é JSON puro */ }
  }
}

(async () => {
  if (pageId && !/^\d+$/.test(pageId)) {
    console.error('Buscando o ID da página pelo link:', pageId);
    const [r] = await require('./find-page').resolvePages([pageId], { country });
    if (!r || !r.matched) {
      const list = r && r.candidates.length ? r.candidates.map(c => `  ${c.name} | page_id ${c.page_id} | ${c.fb_url}`).join('\n') : '';
      console.error(`Não deu para identificar a página "${pageId}". ` + (list ? 'Páginas parecidas; escolha o page_id certo e rode de novo:\n' + list : 'Confira o link da página.'));
      process.exit(1);
    }
    console.error(`Page: ${r.matched.name} | UID ${r.matched.page_id}`);
    pageId = r.matched.page_id;
  }
  const url = buildUrl();
  const browser = cdpPort
    ? await chromium.connectOverCDP(`http://127.0.0.1:${cdpPort}`)
    : await chromium.launch({ headless: !flag('headed'), args: ['--disable-blink-features=AutomationControlled'] });
  const ctx = cdpPort ? browser.contexts()[0] : await browser.newContext({ locale: 'pt-BR', viewport: { width: 1366, height: 900 } });
  const page = await ctx.newPage();

  page.on('response', async (r) => {
    try {
      if (r.url().includes('/api/graphql')) parseText(await r.text());
    } catch { /* resposta cancelada */ }
  });

  console.error('Abrindo:', url);
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(4000);

  // O primeiro lote de anúncios já vem no HTML, não pelo graphql
  const scripts = await page.$$eval('script[type="application/json"]', els => els.map(e => e.textContent).filter(t => t.includes('ad_archive_id')));
  for (const s of scripts) { try { walk(JSON.parse(s)); } catch { /* ignora */ } }

  // Rola para carregar mais; para quando juntar o pedido ou várias rolagens sem nada novo
  // (mais paciência no começo, quando o Facebook ainda está carregando, e em buscas grandes)
  let stale = 0, last = -1;
  const limite = () => (ads.size === 0 ? 12 : max > 200 ? 10 : 6);
  while (ads.size < max && stale < limite()) {
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(2500);
    if (ads.size === last) stale++; else { stale = 0; last = ads.size; }
    console.error('...', ads.size, 'ads');
  }

  const out = [...ads.values()].slice(0, max);
  const dir = path.join(__dirname, '..', '..', 'output'); // sempre salva em output/ da pasta principal
  fs.mkdirSync(dir, { recursive: true });
  const name = pageId ? 'page-' + pageId : (q || '').replace(/[^\p{L}\p{N}]+/gu, '-');
  const file = arg('out', path.join(dir, `${name}-${country}-${new Date().toISOString().slice(0, 10)}.json`));
  fs.writeFileSync(file, JSON.stringify({ query: { q, pageId, country, status, media, lang: arg('lang'), dateMin: arg('date-min'), dateMax: arg('date-max'), platform: arg('platform') }, scraped_at: new Date().toISOString(), total: out.length, ads: out }, null, 2));
  console.log(`OK ${out.length} ads -> ${file}`);

  await page.close();
  if (!cdpPort) await browser.close(); // se usou o Chrome da pessoa, não fecha
  process.exit(0);
})().catch(e => { console.error('LỖI:', e.message); process.exit(1); });
