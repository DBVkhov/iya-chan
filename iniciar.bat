@echo off
cd /d "%~dp0"
where npm >nul 2>nul || (echo Necesitas instalar Node.js LTS desde https://nodejs.org & pause & exit /b 1)
if not exist node_modules (
  echo Instalando Iya-chan por primera vez...
  call npm install || (pause & exit /b 1)
)
start "" /b npx electron .
