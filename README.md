<p align="center"><img src="app/assets/espiao.png" width="96" alt=""></p>

<h1 align="center">Minerador de Ofertas</h1>

<p align="center"><b>Espione as ofertas que estão vendendo, direto da Biblioteca de Anúncios do Meta.</b><br>
Sem login · sem token · sem mensalidade · roda no seu computador</p>

<p align="center"><img src="docs/painel.jpg" alt="Painel do Minerador de Ofertas" width="900"></p>

## 🆕 Atualizações recentes

| Data | O que chegou | Onde |
|---|---|---|
| 09/12/2026 | **500 anúncios por busca** (padrão; dá para pedir até 1.000) e rolagem mais paciente, que evita busca voltando vazia | [`app/`](app/) · [`scrape.js`](tools/ad-library/scrape.js) |
| 09/12/2026 | **Lançamento:** painel com busca por palavra, nicho, concorrente, país, idioma, data e 12 filtros de oferta, nota de vencedor, janela do anúncio e planilha | [`app/`](app/) · [`SKILL.md`](SKILL.md) |

Histórico completo em [NOVIDADES.md](NOVIDADES.md).

---

## O que ele faz

Você digita uma palavra (ou escolhe um nicho pronto) e ele traz os anúncios que estão no ar agora, com:

- **Nota de vencedor:** dias no ar + 2 × variações do criativo. Anúncio antigo e muito duplicado é anúncio que dá dinheiro.
- **Criativo** (imagem ou vídeo), texto completo, botão, onde roda e **link da página de venda**.
- **Ranking de anunciantes:** quem está com mais anúncios no ar (escalando).
- **Planilha** (CSV) com tudo o que está no filtro.

### Busca (vai direto para o Facebook)

Palavras-chave (várias, separadas por vírgula) · frase exata ou qualquer palavra · página do concorrente (link ou ID) ·
país · idioma do anúncio · data de início (de/até) · posicionamento (Instagram, Facebook, Threads...) · formato ·
ativos ou encerrados · ordem · quantidade · **15 nichos prontos** (emagrecimento, renda extra, saúde masculina,
diabetes, relacionamento, concursos...).

### Filtros de oferta (na hora, sem buscar de novo)

Dias ativos mín./máx. · variações mín. · anúncios do anunciante mín. · destino (página de venda, WhatsApp,
Instagram, app) · plataforma de venda (Naut, Hotmart, Kiwify, Eduzz, Monetizze, Kirvano, Cakto, Perfect Pay,
Ticto, Greenn, Braip, Shopify) · botão do anúncio · domínio do link · tipo de criativo · lançado nos últimos X dias ·
só ofertas fortes · excluir palavras · nome do anunciante · texto do anúncio.

---

## Instalar

Precisa do **Node.js 18 ou mais novo** ([nodejs.org](https://nodejs.org), versão LTS).

### Como skill do Claude Code (recomendado)

```bash
git clone https://github.com/mandarrari-del/minerador-ofertas.git ~/.claude/skills/minerador-ofertas
```

Depois é só pedir ao Claude: **"minera ofertas de emagrecimento"** ou **/minerador-ofertas**. Ele instala o que
faltar, abre o painel e resume o que achou.

### Sem o Claude

1. Baixe: botão verde **Code → Download ZIP** e descompacte (ou `git clone` acima, em qualquer pasta).
2. Abra:
   - **Mac / Linux:** dois cliques em `iniciar.sh` (ou `./iniciar.sh` no Terminal).
   - **Windows:** dois cliques em `iniciar.bat`.
3. O painel abre sozinho em **http://127.0.0.1:8870**.

Na primeira vez ele baixa o navegador Chromium (~150 MB). Deu erro? Rode `npm run doctor` na pasta.

---

## Como ele puxa do Facebook

1. A [Biblioteca de Anúncios](https://www.facebook.com/ads/library) do Meta é pública: qualquer pessoa abre sem login.
2. O painel abre essa página num navegador invisível (Chromium), com os seus filtros no endereço.
3. Ao rolar, o próprio Facebook carrega os anúncios em formato de dados. O painel lê esses dados direto
   (texto, data de início, variações, plataformas, link de destino, imagem e vídeo) em vez de "ler a tela".
4. Ele junta tudo, tira os repetidos e calcula a nota.

**Limites honestos**

- A Biblioteca **não mostra quanto cada anúncio gasta**. Tempo no ar e variações são sinais indiretos.
- Com 500 anúncios, cada palavra leva uns 5 a 8 minutos (100 leva ~1 minuto). Muitas buscas seguidas podem levar um bloqueio de alguns minutos.
- O Facebook às vezes ignora o filtro de data; o painel refiltra do lado dele.
- Links de imagem e vídeo vencem em poucos dias: busque na hora ou use `download.js`.
- O filtro de plataforma de venda só pega quando o link do anúncio vai direto para a plataforma.
- Não traz anúncios do TikTok.

---

## Linha de comando

```bash
node tools/ad-library/scrape.js --q "renda extra" --country BR --lang pt --max 500
node tools/ad-library/rank.js output/<arquivo>.json --top 15
node tools/ad-library/pages.js output/<arquivo>.json
node tools/ad-library/lp.js output/<arquivo>.json --top 10        # lê as páginas de venda
node tools/ad-library/download.js output/<arquivo>.json --top 10  # baixa os criativos
node tools/ad-library/report.js output/<arquivo>.json --title "Nicho X"
node tools/ad-library/watch.js                                    # monitora (copie watchlist.example.json)
```

## Estrutura

```
minerador-ofertas/
├── SKILL.md            ← o que o Claude lê
├── iniciar.sh          ← abre o painel (Mac/Linux)
├── iniciar.bat         ← abre o painel (Windows)
├── app/                ← painel (server.js + index.html + logos)
├── tools/ad-library/   ← motor de busca e análise
├── docs/               ← imagens do README
└── watchlist.example.json
```

---

<p align="center">
<b>Parceiro oficial:</b> <a href="https://navenaut.com">Naut</a>. Rode seus infoprodutos e tenha taxa 0 no Pix.
</p>

## Créditos e licença

MIT. O motor de busca (`tools/ad-library`) é baseado no
[meta-ads-library-skill](https://github.com/cuongbigdigi/meta-ads-library-skill) de Cuong Big (MIT), adaptado para o
Brasil (país, idioma, R$, plataformas daqui) e traduzido. Painel, filtros e skill: este repositório.

Use só para pesquisa de mercado: modele a estrutura de uma oferta, nunca copie texto, imagem ou marca de ninguém.
