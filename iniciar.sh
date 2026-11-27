#!/usr/bin/env bash
cd "$(dirname "$0")"
command -v npm >/dev/null || { echo "Necesitas instalar Node.js LTS desde https://nodejs.org"; exit 1; }
[ -d node_modules ] || { echo "Instalando Iya-chan por primera vez..."; npm install || exit 1; }
nohup npx electron . >/dev/null 2>&1 &
