<#
.SYNOPSIS
  Converte um vídeo em GIF leve para o README: 360 px de largura, 12 fps e paleta otimizada.

.DESCRIPTION
  Usa o ffmpeg em uma passada: gera uma paleta própria do vídeo (palettegen, priorizando as
  partes que mudam entre os quadros) e aplica com pontilhado leve (paletteuse). Se o GIF passar
  do limite (padrão 5 MB), tenta de novo com menos cores (128, 64, 32). Se ainda assim passar,
  avisa: corte o trecho com -Inicio e -Duracao ou baixe o -Fps.

  Pré-requisito: ffmpeg (winget install --id Gyan.FFmpeg -e, e abra um terminal novo).

.PARAMETER Entrada
  Vídeo de origem (ex.: docs/imagens/videos/a-rota.mp4).

.PARAMETER Saida
  GIF de destino. Padrão: docs/imagens/<nome do vídeo>.gif.

.PARAMETER Inicio
  Segundo do vídeo em que o GIF começa. Padrão: 0.

.PARAMETER Duracao
  Duração do GIF em segundos. Padrão: até o fim do vídeo.

.PARAMETER Largura
  Largura em pixels (a altura acompanha a proporção). Padrão: 360.

.PARAMETER Fps
  Quadros por segundo. Padrão: 12.

.PARAMETER LimiteMB
  Tamanho máximo desejado, em MB. Padrão: 5.

.EXAMPLE
  ./scripts/video-para-gif.ps1 -Entrada docs/imagens/videos/a-rota.mp4 -Inicio 1 -Duracao 12
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory)]
  [string]$Entrada,
  [string]$Saida,
  [ValidateRange(0, 3600)]
  [double]$Inicio = 0,
  [ValidateRange(0, 3600)]
  [double]$Duracao = 0,
  [ValidateRange(120, 1080)]
  [int]$Largura = 360,
  [ValidateRange(1, 30)]
  [int]$Fps = 12,
  [ValidateRange(0.5, 50)]
  [double]$LimiteMB = 5
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$ffmpeg = Get-Command ffmpeg -ErrorAction SilentlyContinue
if (-not $ffmpeg) {
  throw 'ffmpeg não encontrado. Instale com: winget install --id Gyan.FFmpeg -e (e abra um terminal novo).'
}
if (-not (Test-Path $Entrada -PathType Leaf)) { throw "Vídeo não encontrado: $Entrada" }
$Entrada = (Resolve-Path $Entrada).Path

if (-not $Saida) {
  $pastaDeImagens = Join-Path (Split-Path -Parent $PSScriptRoot) 'docs/imagens'
  $Saida = Join-Path $pastaDeImagens "$([System.IO.Path]::GetFileNameWithoutExtension($Entrada)).gif"
}
New-Item -ItemType Directory -Force (Split-Path -Parent ([System.IO.Path]::GetFullPath($Saida))) | Out-Null

# Invariante de cultura: "1.5" e não "1,5" nos tempos passados ao ffmpeg.
$cultura = [System.Globalization.CultureInfo]::InvariantCulture
$corte = @()
if ($Inicio -gt 0) { $corte += @('-ss', $Inicio.ToString($cultura)) }
if ($Duracao -gt 0) { $corte += @('-t', $Duracao.ToString($cultura)) }

$limiteBytes = $LimiteMB * 1MB
foreach ($cores in 128, 64, 32) {
  # lanczos: redução nítida; stats_mode=diff: a paleta favorece o que se move (toques, rolagem);
  # bayer + diff_mode=rectangle: pontilhado discreto e só a área que mudou é redesenhada.
  $filtro = "fps=$Fps,scale=${Largura}:-2:flags=lanczos,split[a][b];" +
    "[a]palettegen=max_colors=${cores}:stats_mode=diff[p];" +
    '[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle'

  & $ffmpeg.Source -hide_banner -loglevel error -y @corte -i $Entrada -filter_complex $filtro -loop 0 $Saida
  if ($LASTEXITCODE -ne 0) { throw "O ffmpeg falhou ao converter $Entrada." }

  $tamanho = (Get-Item $Saida).Length
  $tamanhoMb = [math]::Round($tamanho / 1MB, 2)
  if ($tamanho -le $limiteBytes) {
    Write-Host "GIF salvo em $Saida ($tamanhoMb MB, $cores cores, $Largura px, $Fps fps)."
    return
  }
  Write-Host "Com $cores cores ficou com $tamanhoMb MB (limite: $LimiteMB MB)."
}

Write-Warning ("O GIF passou de $LimiteMB MB mesmo com 32 cores e ficou salvo em $Saida. " +
  'Corte o trecho com -Inicio e -Duracao ou use -Fps 10.')
