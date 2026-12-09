#!/bin/bash
# Minerador de Ofertas: abre o painel em http://127.0.0.1:8870
# Mac/Linux: dê dois cliques ou rode ./iniciar.sh
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "Falta o Node.js (versão 18 ou mais). Baixe em https://nodejs.org e rode de novo."; exit 1
fi
if [ ! -d node_modules/playwright ]; then
  echo "Primeira vez: instalando (baixa o navegador Chromium, ~150 MB)..."
  npm install --no-audit --no-fund || { echo "Falhou o npm install. Confira a internet e rode de novo."; exit 1; }
fi
mkdir -p output
pkill -f "app/server.js" 2>/dev/null
nohup node app/server.js > output/painel.log 2>&1 &
sleep 2
URL="http://127.0.0.1:8870"
echo "Painel aberto em $URL"
if command -v open >/dev/null 2>&1; then open "$URL"; elif command -v xdg-open >/dev/null 2>&1; then xdg-open "$URL"; fi
