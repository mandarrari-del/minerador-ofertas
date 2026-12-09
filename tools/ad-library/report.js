#!/usr/bin/env node
/**
 * Gera relatório HTML com imagens: vencedores, em teste, top anunciantes, formato/botão e a análise do Claude.
 * Abre em qualquer navegador; dá para mandar para cliente (zipe a pasta).
 *   node tools/ad-library/report.js output/<file>.json [file2.json ...] --title "Nicho emagrecimento" [--match "regex"] [--notes analise.md] [--top 12]
 * --notes: markdown com a análise (ganchos, ofertas, brechas, ângulos de teste) escrita pelo Claude.
 * Resultado: output/report-<nome>-<data>/index.html (imagens baixadas em img/ para não vencer).
 */
const fs = require('fs');
const path = require('path');
const { parseArgs, loadAds, rankAds, rankPages, count, short, slug, outDir, download } = require('./lib');
const { opt, files } = parseArgs();
if (!files.length) { console.error('Falta o arquivo json, ex.: node tools/ad-library/report.js output/<arquivo>.json --title "Nicho ..."'); process.exit(1); }

const title = opt('title', 'Relatório de anúncios dos concorrentes');
const { ads } = loadAds(files, opt('match'));
const minDays = parseInt(opt('min-days', '7'), 10);
const { list, winners, testing } = rankAds(ads, { top: parseInt(opt('top', '12'), 10), minDays });
const pages = rankPages(ads).slice(0, 10);
const date = new Date().toISOString().slice(0, 10);
const dir = outDir(`report-${slug(title).slice(0, 40)}-${date}`);
fs.mkdirSync(path.join(dir, 'img'), { recursive: true });

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Markdown simples para a análise: títulos, listas, tabelas e negrito
function md(src) {
  const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '<code>$1</code>');
  const out = []; let list = false, table = null;
  const flush = () => { if (list) { out.push('</ul>'); list = false; } if (table) { out.push('<div class="tbl"><table>' + table.map((r, i) => '<tr>' + r.map(c => i ? `<td>${inline(c)}</td>` : `<th>${inline(c)}</th>`).join('') + '</tr>').join('') + '</table></div>'); table = null; } };
  for (const raw of src.split(/\r?\n/)) {
    const l = raw.trim();
    if (/^\|.*\|$/.test(l)) { if (/^\|[\s:-]+(\|[\s:-]+)*\|$/.test(l)) continue; if (list) { out.push('</ul>'); list = false; } (table = table || []).push(l.slice(1, -1).split('|').map(c => c.trim())); continue; }
    if (table) flush();
    if (/^#{1,4}\s/.test(l)) { flush(); const n = Math.min(l.match(/^#+/)[0].length + 1, 4); out.push(`<h${n}>${inline(l.replace(/^#+\s/, ''))}</h${n}>`); }
    else if (/^[-*]\s/.test(l)) { if (!list) { out.push('<ul>'); list = true; } out.push(`<li>${inline(l.slice(2))}</li>`); }
    else if (!l) flush();
    else { flush(); out.push(`<p>${inline(l)}</p>`); }
  }
  flush();
  return out.join('\n');
}

const bar = (rows, total) => rows.slice(0, 5).map(([k, v]) => `<div class="bar"><span>${esc(k)}</span><i style="width:${Math.max(2, Math.round(v * 100 / total))}%"></i><em>${Math.round(v * 100 / total)}%</em></div>`).join('');

async function thumb(a) {
  const src = (a.images || [])[0] || a.video_preview;
  if (!src) return '';
  const f = await download(src, path.join(dir, 'img', a.ad_id));
  return f ? 'img/' + path.basename(f) : '';
}

async function card(a, tag) {
  const img = await thumb(a);
  return `<article class="card">
  ${img ? `<a href="${esc(a.library_url)}" target="_blank" rel="noopener"><img src="${img}" alt="" loading="lazy"></a>` : '<div class="noimg">Sem imagem</div>'}
  <div class="meta"><b>${esc(a.page_name)}</b>
    <div class="chips"><span class="chip strong">${a.days_running} dias</span><span class="chip">${a.variants} variações</span><span class="chip">${esc(a.format || '?')}</span>${a.cta ? `<span class="chip">${esc(a.cta)}</span>` : ''}${tag ? `<span class="chip warn">${tag}</span>` : ''}</div>
    <p>${esc(short(a.body, 260))}</p>
    <a class="link" href="${esc(a.library_url)}" target="_blank" rel="noopener">Ver na Biblioteca</a>
  </div></article>`;
}

(async () => {
  const winCards = []; for (const a of winners) winCards.push(await card(a));
  const testCards = []; for (const a of testing) testCards.push(await card(a, 'em teste'));
  const notes = opt('notes') && fs.existsSync(opt('notes')) ? md(fs.readFileSync(opt('notes'), 'utf8')) : '';
  const fmt = count(ads, 'format'), cta = count(ads, 'cta');

  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<style>
:root{--bg:#f6f4f1;--card:#fff;--ink:#1d1b19;--mute:#6b665f;--line:#e6e1da;--accent:#9b2335;--soft:#f5e6e8;--warn:#a86b00;--warnbg:#fbf0d9}
@media (prefers-color-scheme:dark){:root{--bg:#161514;--card:#211f1d;--ink:#f1ede8;--mute:#a49d94;--line:#34302c;--accent:#e0687a;--soft:#3a2328;--warn:#f0b34a;--warnbg:#3a2e17}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
main{max-width:1100px;margin:0 auto;padding:32px 16px 64px}h1{font-size:30px;margin:0 0 4px}h2{font-size:21px;margin:40px 0 4px}h3,h4{margin:22px 0 6px}
.sub{color:var(--mute);margin:0 0 16px}.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-top:20px}
.stat{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px 16px}.stat b{display:block;font-size:26px;color:var(--accent)}.stat span{color:var(--mute);font-size:13px}
.notes{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:8px 20px 16px;margin-top:16px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px;margin-top:14px}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;overflow:hidden;display:flex;flex-direction:column}
.card img{width:100%;aspect-ratio:1;object-fit:cover;display:block;background:var(--line)}.noimg{aspect-ratio:1;display:grid;place-items:center;color:var(--mute);background:var(--line)}
.meta{padding:12px 14px 14px;display:flex;flex-direction:column;gap:8px;flex:1}.meta p{margin:0;color:var(--mute);font-size:14px;flex:1}
.chips{display:flex;flex-wrap:wrap;gap:6px}.chip{font-size:12px;padding:2px 8px;border-radius:99px;background:var(--bg);border:1px solid var(--line)}
.chip.strong{background:var(--soft);color:var(--accent);border-color:transparent;font-weight:600}.chip.warn{background:var(--warnbg);color:var(--warn);border-color:transparent}
.link{color:var(--accent);font-size:13px}.two{display:grid;grid-template-columns:1fr 1fr;gap:14px}@media(max-width:700px){.two{grid-template-columns:1fr}}
.box{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px 16px}
.bar{display:grid;grid-template-columns:120px 1fr 44px;align-items:center;gap:8px;font-size:13px;margin:6px 0}.bar i{height:8px;border-radius:4px;background:var(--accent)}.bar em{font-style:normal;color:var(--mute);text-align:right}
.tbl{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:14px}th,td{text-align:left;padding:8px 10px;border-bottom:1px solid var(--line);vertical-align:top}th{color:var(--mute);font-weight:600}
td a{color:var(--accent)}code{background:var(--bg);padding:1px 5px;border-radius:4px}footer{margin-top:40px;color:var(--mute);font-size:13px}
</style></head><body><main>
<h1>${esc(title)}</h1>
<p class="sub">Dados da Biblioteca de Anúncios do Meta, coletados em ${date}. A Biblioteca não mostra o gasto: "muito tempo no ar e muitas variações" é o sinal indireto de anúncio que está vendendo.</p>
<div class="stats">
<div class="stat"><b>${ads.length}</b><span>anúncios</span></div>
<div class="stat"><b>${list.length}</b><span>criativos diferentes</span></div>
<div class="stat"><b>${rankPages(ads).length}</b><span>anunciantes</span></div>
<div class="stat"><b>${ads.filter(a => (a.days_running || 0) >= minDays).length}</b><span>no ar há ${minDays}+ dias</span></div>
</div>
${notes ? `<h2>Análise</h2><div class="notes">${notes}</div>` : ''}
<h2>Anúncios vencedores</h2><p class="sub">Ordem: dias no ar + 2 × variações. Clique na imagem para abrir o anúncio.</p>
${winCards.length ? `<div class="grid">${winCards.join('')}</div>` : `<p class="box">Nenhum anúncio com ${minDays}+ dias: o nicho está testando muito, veja abaixo.</p>`}
${testCards.length ? `<h2>Em teste</h2><p class="sub">Anúncios novos já duplicados em várias variações: o concorrente está testando.</p><div class="grid">${testCards.join('')}</div>` : ''}
<h2>Concorrentes com mais anúncios</h2>
<div class="tbl box"><table><tr><th>Página</th><th>Anúncios</th><th>Novos em 7 dias</th><th>Mais antigo</th><th>Formato / botão</th></tr>
${pages.map(p => `<tr><td><a href="${esc(p.library_url)}" target="_blank" rel="noopener">${esc(p.page_name)}</a></td><td>${p.ads}</td><td>${p.new_7d}</td><td>${p.max_days} dias</td><td>${esc(p.top_format)} · ${esc(p.top_cta)}</td></tr>`).join('')}
</table></div>
<div class="two" style="margin-top:14px"><div class="box"><h3>Formato</h3>${bar(fmt, ads.length)}</div><div class="box"><h3>Botão</h3>${bar(cta, ads.length)}</div></div>
<footer>Minerador de Ofertas · baseado em github.com/cuongbigdigi/meta-ads-library-skill (MIT)</footer>
</main></body></html>`;
  const file = path.join(dir, 'index.html');
  fs.writeFileSync(file, html);
  console.log(`OK relatório -> ${file}`);
})();
