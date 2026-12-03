<#
.SYNOPSIS
  Tira um print da tela do celular conectado no USB e salva em docs/imagens/<Nome>.png.

.DESCRIPTION
  Usa "adb exec-out screencap -p", que devolve o PNG direto, sem gravar nada no celular.
  Pré-requisitos: adb instalado (winget install --id Google.PlatformTools -e) e a Depuração USB
  ativada no celular.

.PARAMETER Nome
  Nome do arquivo, sem extensão (ex.: 01-rota). Sem nome, usa a data e a hora.

.PARAMETER BarraLimpa
  Deixa a barra de status limpa durante o print (09:00, bateria e sinal cheios, sem
  notificações) e volta ao normal depois.

.PARAMETER SemCompressao
  Guarda o PNG como o celular devolveu. Por padrão, o print passa por scripts/comprimir-png.mjs
  (paleta de até 256 cores, sem perda visível), que exige Node.js e as dependências instaladas.

.PARAMETER Serial
  Número de série do aparelho, se houver mais de um conectado (veja com "adb devices").

.EXAMPLE
  ./scripts/capturar-tela.ps1 -Nome 01-rota -BarraLimpa
#>
[CmdletBinding()]
param(
  [string]$Nome,
  [switch]$BarraLimpa,
  [switch]$SemCompressao,
  [string]$Serial
)

. "$PSScriptRoot/adb-comum.ps1"

$aparelho = Select-Dispositivo $Serial
Assert-TelaLigada $aparelho
$arquivo = Join-Path $PastaDeImagens "$(Resolve-NomeDoArquivo $Nome).png"
New-Item -ItemType Directory -Force $PastaDeImagens | Out-Null

if ($BarraLimpa) { Enter-BarraDeStatusLimpa $aparelho }
try {
  Save-SaidaDoAdb $aparelho @('exec-out', 'screencap', '-p') $arquivo
} finally {
  if ($BarraLimpa) { Exit-BarraDeStatusLimpa $aparelho }
}

# Confere a assinatura do PNG: se o celular estiver bloqueado ou a saída vier corrompida, avisa.
$cabecalho = [System.IO.File]::ReadAllBytes($arquivo) | Select-Object -First 8
$assinaturaPng = [byte[]](0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A)
if (Compare-Object $cabecalho $assinaturaPng) {
  Remove-Item $arquivo
  throw 'O adb não devolveu um PNG válido. Desbloqueie o celular e tente de novo.'
}

if (-not $SemCompressao) {
  node (Join-Path $PSScriptRoot 'comprimir-png.mjs') $arquivo | Out-Null
  if ($LASTEXITCODE -ne 0) { Write-Warning 'Não deu para comprimir o print; ele foi salvo sem compressão.' }
}

$tamanhoKb = [math]::Round((Get-Item $arquivo).Length / 1KB)
Write-Host "Print salvo em $arquivo ($tamanhoKb KB)."
