---
name: minerador-ofertas
description: Minera ofertas de infoproduto que estão vendendo, espionando a Biblioteca de Anúncios do Meta sem login e sem mensalidade (alternativa grátis a ferramentas de spy como AdHeart). Abre um painel no navegador com busca por palavra-chave, nicho, página do concorrente, país, idioma, data, posicionamento, formato, dias ativos, variações, destino, plataforma de venda e botão; ranqueia os anúncios vencedores (dias no ar + 2 × variações), mostra os criativos e as páginas de venda e exporta planilha. Ative em "minerar ofertas", "minerador de ofertas", "spy de ofertas", "espionar anúncios", "biblioteca de anúncios", "o que está vendendo no nicho", "anúncios do concorrente", "ofertas escalando", "/minerador-ofertas".
---

# Minerador de Ofertas

Painel local que lê a **Biblioteca de Anúncios do Meta** (pública, sem login) e mostra as ofertas que estão
rodando há mais tempo e com mais variações, que é o sinal de que estão vendendo.

Pasta desta skill: a mesma deste arquivo (chamada aqui de `RAIZ`). Tudo roda a partir dela.

## Quando a pessoa pedir para minerar ofertas

1. **Confira se está instalado.** Se não existir `RAIZ/node_modules/playwright`, rode `npm install` em `RAIZ`
   (baixa o Chromium, ~150 MB, só na primeira vez). Precisa de Node.js 18+; se faltar, peça para a pessoa
   instalar o LTS de https://nodejs.org (ou instale você, com a permissão dela).
2. **Abra o painel.** Mac/Linux: `bash RAIZ/iniciar.sh`. Windows: `RAIZ\iniciar.bat`.
   O painel fica em http://127.0.0.1:8870. Diga isso à pessoa.
3. **Se ela já disse o nicho ou a palavra**, você pode buscar direto pela API do painel e resumir:
   ```bash
   curl -s -X POST http://127.0.0.1:8870/api/buscar -d '{"q":"emagrecer, secar barriga","country":"BR","lang":"pt","max":"500"}'
   # devolve {"id": "..."}; consulte até status = "pronto" (cada palavra leva ~1 min):
   curl -s http://127.0.0.1:8870/api/job/<id>
   ```
   Campos aceitos: `q` (vírgulas separam buscas), `nicho` (chave de `/api/nichos`), `page` (link ou ID da
   página), `country` (BR, PT, US, ..., ALL), `lang` (pt, en, es...), `dateMin`/`dateMax` (AAAA-MM-DD),
   `media` (all, video, image, meme), `platform` (instagram, facebook, messenger, threads, audience_network),
   `status` (active, all), `sort` (top, new), `max` (10 a 1000, padrão 500), `loose` (true = qualquer palavra).
4. **Analise o resultado** para a pessoa, sem inventar nada que não esteja nos dados:
   - Filtre anúncios com página de venda (link que não é WhatsApp, Instagram, Facebook nem loja de app).
   - Ordene pela nota: `dias_no_ar + 2 × variações` (variações limitadas a 30).
   - Agrupe por anunciante: quem tem mais anúncios no ar está escalando.
   - Para cada oferta forte: anunciante, promessa (do texto), formato, botão, domínio da página, dias e variações.
   - Aponte padrões de gancho e brechas. Diga sempre que a Biblioteca **não mostra gasto**: tempo no ar e
     variações são sinais indiretos.

## Pela linha de comando (sem o painel)

```bash
node tools/ad-library/scrape.js --q "renda extra" --country BR --lang pt --max 500  # salva em output/
node tools/ad-library/rank.js output/<arquivo>.json --top 15                        # vencedores e em teste
node tools/ad-library/pages.js output/<arquivo>.json                                # ranking de anunciantes
node tools/ad-library/lp.js output/<arquivo>.json --top 10                          # lê as páginas de venda
node tools/ad-library/download.js output/<arquivo>.json --top 10                    # baixa os criativos
node tools/ad-library/report.js output/<arquivo>.json --title "Nicho X"              # relatório HTML
node tools/ad-library/watch.js                                                      # monitora (watchlist.json)
npm run doctor                                                                      # diagnóstico
```

## Regras

- Só lê o que é público na Biblioteca de Anúncios. Não faz login, não usa token, não mexe em conta de anúncio.
- Não use `--cdp-port` sem a pessoa pedir: ele se pluga no Chrome dela, com a sessão logada.
- Muitas buscas seguidas podem levar um bloqueio temporário do Facebook. Espere alguns minutos.
- Links de imagem e vídeo dos anúncios vencem em poucos dias; para guardar, use `download.js` na hora.
- Modele a estrutura de uma oferta, nunca copie texto, imagem ou marca de ninguém.
