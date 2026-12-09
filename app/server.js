#!/usr/bin/env node
/**
 * Minerador de Ofertas — painel local.
 * Abre em http://127.0.0.1:8870 . Cada busca roda o tools/ad-library/scrape.js
 * (lê a Biblioteca de Anúncios pública do Meta, sem login) e devolve os anúncios.
 *   node app/server.js
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const PORT = parseInt(process.env.PORT || '8870', 10);
const OUT = path.join(ROOT, 'output', 'painel');
fs.mkdirSync(OUT, { recursive: true });

// Nichos prontos: cada um vira várias buscas e o resultado é juntado
const NICHOS = {
  emagrecimento: ['emagrecer', 'perder barriga', 'secar barriga', 'dieta', 'emagrecimento'],
  'renda-extra': ['renda extra', 'ganhar dinheiro', 'trabalhar de casa', 'renda online'],
  'saude-masculina': ['ereção', 'próstata', 'testosterona', 'disfunção erétil'],
  'saude-mulher': ['menopausa', 'assoalho pélvico', 'incontinência urinária', 'libido feminina'],
  diabetes: ['diabetes', 'glicose alta', 'resistência à insulina'],
  'dor-articulacao': ['dor no joelho', 'artrose', 'dor nas costas', 'fibromialgia'],
  relacionamento: ['reconquistar', 'relacionamento', 'conquistar homem', 'sedução'],
  beleza: ['skincare', 'queda de cabelo', 'rugas', 'flacidez'],
  'idiomas': ['aprender inglês', 'falar inglês', 'curso de inglês'],
  concursos: ['concurso público', 'passar em concurso', 'enem'],
  culinaria: ['receitas', 'confeitaria', 'bolo caseiro', 'marmita'],
  'maes-bebes': ['amamentação', 'sono do bebê', 'introdução alimentar'],
  pets: ['adestramento', 'cachorro', 'gato'],
  espiritualidade: ['lei da atração', 'oração', 'manifestação', 'ansiedade'],
  'marketing-digital': ['marketing digital', 'tráfego pago', 'lançamento', 'infoproduto'],
};

const jobs = new Map(); // id -> { status, log[], ads[], done, total }

// Só deixa passar valores simples para os argumentos do scrape (sem shell, mas validado mesmo assim)
const clean = (v, re) => (typeof v === 'string' && re.test(v) ? v : null);
const RE = {
  q: /^[\p{L}\p{N} '"\-.,!?&]{1,80}$/u,
  country: /^(ALL|[A-Z]{2})$/,
  lang: /^[a-z]{2}$/,
  date: /^\d{4}-\d{2}-\d{2}$/,
  media: /^(all|image|video|meme|none)$/,
  platform: /^(facebook|instagram|messenger|audience_network|threads)$/,
  sort: /^(top|new)$/,
  status: /^(active|inactive|all)$/,
  page: /^(\d{5,20}|https:\/\/(www\.)?facebook\.com\/[\w.\-/?=&]+)$/,
};

function runScrape(job, label, args) {
  return new Promise((resolve) => {
    const out = path.join(OUT, `${job.id}-${job.step}.json`);
    job.log.push(`Buscando ${label}...`);
    const p = spawn(process.execPath, [path.join(ROOT, 'tools/ad-library/scrape.js'), ...args, '--out', out], { cwd: ROOT });
    p.stderr.on('data', (d) => {
      const m = String(d).match(/\.\.\. (\d+) ads/);
      if (m) job.log[job.log.length - 1] = `Buscando ${label}... ${m[1]} anúncios`;
    });
    const t = setTimeout(() => p.kill('SIGKILL'), 4 * 60 * 1000);
    p.on('close', () => {
      clearTimeout(t);
      try {
        const ads = JSON.parse(fs.readFileSync(out, 'utf8')).ads || [];
        ads.forEach((a) => { a.busca = label; });
        // a Biblioteca às vezes ignora a data; garante aqui pelo dia em que o anúncio começou
        const { dateMin, dateMax } = job.filtros || {};
        const keep = ads.filter((a) => !a.start_date || ((!dateMin || a.start_date >= dateMin) && (!dateMax || a.start_date <= dateMax)));
        if (keep.length !== ads.length) job.log.push(`(${ads.length - keep.length} fora do período foram descartados)`);
        ads.length = 0; ads.push(...keep);
        job.log[job.log.length - (job.log[job.log.length-1].startsWith('(') ? 2 : 1)] = `${label}: ${ads.length} anúncios`;
        resolve(ads);
      } catch {
        job.log[job.log.length - 1] = `${label}: falhou (o Facebook pode ter bloqueado; tente de novo em alguns minutos)`;
        resolve([]);
      }
    });
  });
}

async function startJob(body) {
  const id = Date.now().toString(36);
  const job = { id, status: 'rodando', log: [], ads: [], step: 0, criado: new Date().toISOString() };
  jobs.set(id, job);

  const country = clean(body.country, RE.country) || 'BR';
  const max = Math.min(Math.max(parseInt(body.max, 10) || 500, 10), 1000);
  const base = ['--country', country, '--max', String(max)];
  const add = (k, v, re) => { const c = clean(v, re); if (c) base.push('--' + k, c); };
  job.filtros = { dateMin: clean(body.dateMin, RE.date), dateMax: clean(body.dateMax, RE.date) };
  add('lang', body.lang, RE.lang);
  add('date-min', body.dateMin, RE.date);
  add('date-max', body.dateMax, RE.date);
  add('media', body.media, RE.media);
  add('platform', body.platform, RE.platform);
  add('sort', body.sort, RE.sort);
  add('status', body.status, RE.status);
  if (body.loose) base.push('--loose');

  const buscas = [];
  const page = clean((body.page || '').trim(), RE.page);
  if (page) buscas.push({ label: 'página ' + page, args: ['--page-id', page] });
  for (const k of String(body.q || '').split(',').map((s) => s.trim()).filter(Boolean).slice(0, 8)) {
    const q = clean(k, RE.q);
    if (q) buscas.push({ label: `"${q}"`, args: ['--q', q] });
  }
  if (body.nicho && NICHOS[body.nicho]) for (const q of NICHOS[body.nicho]) buscas.push({ label: `"${q}"`, args: ['--q', q] });
  if (!buscas.length) { job.status = 'erro'; job.log.push('Digite uma palavra-chave, escolha um nicho ou cole uma página.'); return id; }

  (async () => {
    const byId = new Map();
    for (const b of buscas) {
      job.step++;
      for (const a of await runScrape(job, b.label, [...b.args, ...base])) {
        if (!byId.has(a.ad_id)) byId.set(a.ad_id, a);
      }
      job.ads = [...byId.values()];
      if (job.step < buscas.length) await new Promise((r) => setTimeout(r, 4000 + Math.random() * 4000)); // pausa para não ser bloqueado
    }
    job.status = 'pronto';
    fs.writeFileSync(path.join(OUT, `${id}-tudo.json`), JSON.stringify({ filtros: body, ads: job.ads }, null, 2));
  })();
  return id;
}

const send = (res, code, data, type = 'application/json') => {
  res.writeHead(code, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(type === 'application/json' ? JSON.stringify(data) : data);
};

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
    return send(res, 200, fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8'), 'text/html');
  }
  // arquivos da pasta assets (logos)
  const am = url.pathname.match(/^\/assets\/([\w.-]+\.(svg|png))$/);
  if (req.method === 'GET' && am) {
    const f = path.join(__dirname, 'assets', am[1]);
    if (fs.existsSync(f)) return send(res, 200, fs.readFileSync(f), am[2] === 'svg' ? 'image/svg+xml' : 'image/png');
  }
  if (req.method === 'GET' && url.pathname === '/api/nichos') return send(res, 200, NICHOS);
  if (req.method === 'POST' && url.pathname === '/api/buscar') {
    let raw = '';
    req.on('data', (c) => { raw += c; if (raw.length > 10000) req.destroy(); });
    req.on('end', async () => {
      try { send(res, 200, { id: await startJob(JSON.parse(raw || '{}')) }); } catch (e) { send(res, 400, { erro: e.message }); }
    });
    return;
  }
  const m = url.pathname.match(/^\/api\/job\/(\w+)$/);
  if (req.method === 'GET' && m) {
    const j = jobs.get(m[1]);
    return j ? send(res, 200, j) : send(res, 404, { erro: 'busca não encontrada' });
  }
  send(res, 404, { erro: 'não encontrado' });
}).listen(PORT, '127.0.0.1', () => console.log(`Minerador de Ofertas: http://127.0.0.1:${PORT}`));
