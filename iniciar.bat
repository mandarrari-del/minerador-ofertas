@echo off
rem Minerador de Ofertas (Windows): de dois cliques neste arquivo.
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul || (echo Falta o Node.js 18+. Baixe em https://nodejs.org e rode de novo. & pause & exit /b 1)
if not exist "node_modules\playwright" (
  echo Primeira vez: instalando ^(baixa o navegador Chromium, ~150 MB^)...
  call npm install --no-audit --no-fund || (echo Falhou o npm install. Confira a internet. & pause & exit /b 1)
)
if not exist output mkdir output
start "" http://127.0.0.1:8870
echo Painel em http://127.0.0.1:8870 . Deixe esta janela aberta enquanto usa.
node app\server.js
pause
