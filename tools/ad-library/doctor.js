#!/usr/bin/env node
/**
 * Confere se está tudo pronto: Node, bibliotecas, navegador e acesso à Biblioteca de Anúncios.
 *   npm run doctor
 * Deu erro: mande o print para o Claude ou abra uma issue no GitHub.
 */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const root = path.resolve(__dirname, '..', '..');
let ok = true;
const pass = m => console.log('✅ ' + m);
const fail = (m, fix) => { ok = false; console.log('❌ ' + m + (fix ? '\n   Como resolver: ' + fix : '')); };

console.log(`Checando o Minerador de Ofertas (${root})\n`);

const major = parseInt(process.versions.node, 10);
major >= 18 ? pass(`Node.js ${process.versions.node}`) : fail(`Node.js ${process.versions.node} muito antigo (precisa ser 18 ou mais)`, 'peça ao Claude "instala o Node.js LTS" ou baixe em nodejs.org');

let chromium;
try { ({ chromium } = require(path.join(root, 'node_modules', 'playwright'))); pass('Biblioteca playwright instalada'); }
catch { fail('Bibliotecas não instaladas', `abra o terminal em ${root} e rode: npm install`); }

if (chromium) {
  let exe = '';
  try { exe = chromium.executablePath(); } catch { /* ignora */ }
  exe && fs.existsSync(exe) ? pass('Navegador Chromium baixado') : fail('Chromium não baixado', 'rode: npx playwright install chromium');
}

if (ok) {
  console.log('\nTestando com 3 anúncios da palavra "protetor solar" (uns 30 segundos)...');
  const out = path.join(root, 'output', 'doctor-test.json');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const r = spawnSync(process.execPath, [path.join(__dirname, 'scrape.js'), '--q', 'protetor solar', '--max', '3', '--out', out], { cwd: root, encoding: 'utf8', timeout: 180000 });
  const n = fs.existsSync(out) ? (JSON.parse(fs.readFileSync(out, 'utf8')).total || 0) : 0;
  if (r.status === 0 && n > 0) pass(`Puxou ${n} anúncios da Biblioteca`);
  else if (r.status === 0) fail('Abriu a página mas veio 0 anúncio', 'o Facebook pode ter mudado a página ou bloqueado a rede. Tente de novo em alguns minutos; se continuar, abra uma issue no GitHub');
  else fail('Não abriu a Biblioteca de Anúncios: ' + ((r.stderr || '').trim().split('\n').pop() || 'tempo esgotado'), 'confira a internet (VPN ou Wi-Fi que bloqueia o Facebook) e rode de novo');
  try { fs.unlinkSync(out); } catch { /* ignora */ }
}

console.log(ok ? '\nTudo pronto. Rode ./iniciar.sh ou peça ao Claude: "minera ofertas de <seu nicho>"' : '\nAinda tem erro acima. Resolva e rode de novo: npm run doctor');
process.exit(ok ? 0 : 1);
