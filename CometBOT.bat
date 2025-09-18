@echo off
:: Limpa a tela e define a cor (fundo preto, texto verde)
cls
color 0A

:: Título do script
echo ============================================
echo           INICIANDO COMET BOT
echo ============================================

:: Mensagem de boas-vindas
echo Bem-vindo ao Comet Bot!
echo Este script ira configurar e iniciar todos os servicos necessarios.
echo Aguarde enquanto preparamos o ambiente...

:: Define o diretório do projeto
set PROJECT_PATH=C:\Users\wande\OneDrive\Desktop\CometBOT-3.0

:: Verifica se o diretório do projeto existe
if not exist "%PROJECT_PATH%" (
    echo [ERRO] Diretorio do projeto nao encontrado: "%PROJECT_PATH%"
    echo Certifique-se de que o projeto esta localizado em "C:\Users\wande\OneDrive\Desktop\CometBOT-3.0".
    pause
    exit /B 1
)

:: Verifica se o Node.js está instalado
echo [DEBUG] Verificando se o Node.js está instalado...
node -v >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo [ERRO] Node.js nao foi encontrado no sistema.
    echo Certifique-se de que o Node.js está instalado e adicionado ao PATH.
    pause
    exit /B 1
)
echo [INFO] Node.js encontrado: versao %node -v%

:: Navega para o diretório do projeto
cd /d "%PROJECT_PATH%"
if %ERRORLEVEL% neq 0 (
    echo [ERRO] Falha ao acessar o diretorio do projeto.
    pause
    exit /B 1
)

:: Instala as dependências do projeto principal
echo [INFO] Instalando dependencias do projeto principal...
call npm install
if %ERRORLEVEL% neq 0 (
    echo [ERRO] Falha ao instalar as dependencias do projeto principal.
    echo Logs detalhados podem estar disponiveis acima.
    pause
    exit /B 1
)
echo [INFO] Dependencias do projeto principal instaladas com sucesso.

:: Navega para o diretório do backend
echo [INFO] Navegando para o diretorio do backend...
cd /d "%PROJECT_PATH%\backend"
if %ERRORLEVEL% neq 0 (
    echo [ERRO] Diretorio do backend nao encontrado.
    pause
    exit /B 1
)

:: Instala as dependências do backend
echo [INFO] Instalando dependencias do backend...
call npm install
if %ERRORLEVEL% neq 0 (
    echo [ERRO] Falha ao instalar as dependencias do backend.
    echo Logs detalhados podem estar disponiveis acima.
    pause
    exit /B 1
)
echo [INFO] Dependencias do backend instaladas com sucesso.

:: Volta para o diretório principal
cd /d "%PROJECT_PATH%"

:: Inicia o servidor backend em segundo plano
echo [INFO] Iniciando o servidor backend (http://localhost:3000)...
start /B cmd /c "cd /d %PROJECT_PATH%\backend && npm start"

:: Aguarda alguns segundos para o backend subir (ajuste conforme necessário)
timeout /T 5 >nul

:: Inicia o servidor frontend em segundo plano
echo [INFO] Iniciando o servidor frontend (http://localhost:8080)...
start /B cmd /c "cd /d %PROJECT_PATH% && npm run dev"

:: Aguarda alguns segundos para o frontend subir (ajuste conforme necessário)
timeout /T 5 >nul

:: Abre o navegador com o frontend do Comet Bot
echo [INFO] Abrindo o Comet Bot no navegador...
start http://localhost:8080

:: Mensagem final
echo ============================================
echo           COMET BOT INICIADO!
echo ============================================
echo Backend rodando em: http://localhost:3000
echo Frontend rodando em: http://localhost:8080
echo Pressione Ctrl+C para encerrar os servidores.
:keep_alive
timeout /T 60 >nul
goto keep_alive