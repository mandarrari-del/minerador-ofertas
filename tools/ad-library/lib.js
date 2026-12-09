/**
 * Funções comuns das ferramentas que leem o resultado do scrape.js.
 */
const fs = require('fs');
const path = require('path');

// Lê os argumentos: arquivos json (sem --) e opções --nome valor
// booleans: opções que não têm valor (ex.: ['watchlist'])
function parseArgs(booleans = [], argv = process.argv.slice(2)) {
  const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] !== undefined && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
  const flag = k => argv.includes('--' + k);
  const files = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1].startsWith('--') && !booleans.includes(argv[i - 1].slice(2))));
  return { opt, flag, files };
}

// Junta vários arquivos, tira repetidos e filtra por regex se tiver
function loadAds(files, match) {
  const byId = new Map();
  for (const f of files) for (const a of JSON.parse(fs.readFileSync(f, 'utf8')).ads || []) byId.set(a.ad_id, a);
  const all = [...byId.values()];
  const re = match && new RegExp(match, 'i');
  return { all, ads: re ? all.filter(a => re.test(`${a.page_name} ${a.title} ${a.body}`)) : all };
}

// Junta anúncios do mesmo criativo para não contar duas vezes
function collapse(ads) {
  const groups = new Map();
  for (const a of ads) {
    const k = a.collation_id || a.ad_id;
    const g = groups.get(k);
    if (!g || (a.days_running || 0) > (g.days_running || 0)) groups.set(k, { ...a, variants: Math.max(a.variants || 1, g ? g.variants : 1) });
  }
  return [...groups.values()];
}

const score = a => (a.days_running || 0) + Math.min(a.variants || 1, 30) * 2;

// Vencedores (dias suficientes, por nota) e em teste (novos com muitas variações)
function rankAds(ads, { top = 15, minDays = 7, testVariants = 3 } = {}) {
  const list = collapse(ads);
  return {
    list,
    winners: list.filter(a => (a.days_running || 0) >= minDays).sort((a, b) => score(b) - score(a)).slice(0, top),
    testing: list.filter(a => (a.days_running || 0) < minDays && (a.variants || 1) >= testVariants).sort((a, b) => b.variants - a.variants).slice(0, 10),
  };
}

// Ranking dos anunciantes do nicho
function rankPages(ads) {
  const pages = new Map();
  for (const a of ads) {
    const p = pages.get(a.page_id) || { page_id: a.page_id, page_name: a.page_name, ads: 0, creatives: new Set(), new7: 0, max_days: 0, sum_days: 0, formats: {}, ctas: {}, links: new Set() };
    p.ads++;
    p.creatives.add(a.collation_id || a.ad_id);
    if ((a.days_running || 0) <= 7) p.new7++;
    p.max_days = Math.max(p.max_days, a.days_running || 0);
    p.sum_days += a.days_running || 0;
    if (a.format) p.formats[a.format] = (p.formats[a.format] || 0) + 1;
    if (a.cta) p.ctas[a.cta] = (p.ctas[a.cta] || 0) + 1;
    if (a.link_url) { try { p.links.add(new URL(a.link_url).hostname); } catch { /* ignora */ } }
    pages.set(a.page_id, p);
  }
  return [...pages.values()].map(p => ({
    page_id: p.page_id, page_name: p.page_name, ads: p.ads, creatives: p.creatives.size, new_7d: p.new7,
    max_days: p.max_days, avg_days: Math.round(p.sum_days / p.ads),
    top_format: Object.entries(p.formats).sort((a, b) => b[1] - a[1]).map(x => x[0])[0] || '-',
    top_cta: Object.entries(p.ctas).sort((a, b) => b[1] - a[1]).map(x => x[0])[0] || '-',
    sites: [...p.links],
    page_url: 'https://www.facebook.com/' + p.page_id,
    library_url: 'https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=BR&view_all_page_id=' + p.page_id,
  })).sort((a, b) => b.ads - a.ads || b.max_days - a.max_days);
}

const count = (ads, key) => { const o = {}; ads.forEach(a => a[key] && (o[a[key]] = (o[a[key]] || 0) + 1)); return Object.entries(o).sort((a, b) => b[1] - a[1]); };
const short = (s, n = 160) => (s || '').replace(/\s+/g, ' ').trim().slice(0, n);
const slug = s => String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
const outDir = (...p) => { const d = path.join(path.resolve(__dirname, '..', '..'), 'output', ...p); fs.mkdirSync(d, { recursive: true }); return d; };

// Baixa um arquivo; devolve o caminho ou null se falhar (links do Facebook vencem)
async function download(url, file) {
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (!r.ok) return null;
    const ct = r.headers.get('content-type') || '';
    const ext = ct.includes('video') ? '.mp4' : ct.includes('png') ? '.png' : ct.includes('webp') ? '.webp' : '.jpg';
    const f = file + ext;
    fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()));
    return f;
  } catch { return null; }
}

module.exports = { parseArgs, loadAds, collapse, score, rankAds, rankPages, count, short, slug, outDir, download };
