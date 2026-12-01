# Sobe o HPVISION no localhost e cria o acesso de admin local.
# Uso: clique direito > "Executar com o PowerShell".
#
# O que sobe: postgres, backend (que serve o site), api de dados e modelo.
# O Assistente (chat) esta adiado — ver docs\ESTADO.md.
# Para subir tambem os containers do chat: docker compose --profile assistente up -d
$ErrorActionPreference = 'Stop'
$env:Path += ";C:\Program Files\Docker\Docker\resources\bin"
Set-Location $PSScriptRoot

# 1. Garante que o Docker Desktop esta rodando
docker info *> $null
if ($LASTEXITCODE -ne 0) {
    Write-Host "Iniciando o Docker Desktop..."
    Start-Process "C:\Program Files\Docker\Docker\Docker Desktop.exe"
    do { Start-Sleep 5; docker info *> $null } until ($LASTEXITCODE -eq 0)
}

# 2. Sobe os servicos (a primeira vez demora: build das imagens)
docker compose up -d --build
if ($LASTEXITCODE -ne 0) { throw "docker compose falhou" }

# 3. Espera o backend responder e cria a conta de admin local
Write-Host "Aguardando o backend..."
do { Start-Sleep 5; try { $ok = (Invoke-WebRequest http://localhost:3001/api/health -UseBasicParsing -TimeoutSec 5).StatusCode -eq 200 } catch { $ok = $false } } until ($ok)
Get-Content deploy\acesso-local.mjs -Raw | docker compose exec -T backend node --input-type=module

# 4. A API pre-calcula as telas padrao ao subir (~30 s). Espera, para a primeira abertura ser rapida.
Write-Host "Aquecendo as telas (cerca de 30 segundos)..."
$i = 0
do { Start-Sleep 5; $i++; $pronto = docker compose logs api 2>&1 | Select-String 'aquecidas' } until ($pronto -or $i -ge 24)

docker compose ps
Write-Host ""
Write-Host "App: http://localhost:3001"
Write-Host "Login: dev@hpvision.test / hpvision-local-2026"
Write-Host "Antes do primeiro login, no console do navegador (F12):"
Write-Host "  localStorage.setItem('hpvision.dispositivo', 'hpvision-dev-navegador-local-0001')"
Start-Process "http://localhost:3001"
