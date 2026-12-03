<#
.SYNOPSIS
  Grava a tela do celular conectado no USB e salva em docs/imagens/videos/<Nome>.mp4.

.DESCRIPTION
  Usa "adb shell screenrecord" no próprio celular, com a duração informada, copia o vídeo para
  o computador e apaga a cópia do celular. Depois, converta em GIF com video-para-gif.ps1.
  Os vídeos brutos ficam fora do Git (docs/imagens/videos/ está no .gitignore); só os GIFs vão
  para o repositório.

  Pré-requisitos: adb instalado (winget install --id Google.PlatformTools -e) e a Depuração USB
  ativada no celular.

.PARAMETER Segundos
  Duração da gravação, de 1 a 180 segundos (limite do screenrecord). Padrão: 15.

.PARAMETER Nome
  Nome do arquivo, sem extensão (ex.: a-rota). Sem nome, usa a data e a hora.

.PARAMETER Contagem
  Segundos de contagem regressiva antes de começar, para você se preparar. Padrão: 3.

.PARAMETER SemToques
  Não mostra os toques na tela. Por padrão os toques aparecem como círculos durante a gravação
  (ajuda a entender o GIF) e a opção volta ao valor anterior no fim.

.PARAMETER BarraLimpa
  Deixa a barra de status limpa durante a gravação (09:00, bateria e sinal cheios, sem
  notificações) e volta ao normal no fim.

.PARAMETER Serial
  Número de série do aparelho, se houver mais de um conectado (veja com "adb devices").

.EXAMPLE
  ./scripts/gravar-tela.ps1 -Segundos 20 -Nome a-rota -BarraLimpa
#>
[CmdletBinding()]
param(
  [ValidateRange(1, 180)]
  [int]$Segundos = 15,
  [string]$Nome,
  [ValidateRange(0, 10)]
  [int]$Contagem = 3,
  [switch]$SemToques,
  [switch]$BarraLimpa,
  [string]$Serial
)

. "$PSScriptRoot/adb-comum.ps1"

$aparelho = Select-Dispositivo $Serial
Assert-TelaLigada $aparelho
$pastaDeVideos = Join-Path $PastaDeImagens 'videos'
$arquivo = Join-Path $pastaDeVideos "$(Resolve-NomeDoArquivo $Nome).mp4"
$noCelular = '/sdcard/rotacerta-gravacao.mp4'
New-Item -ItemType Directory -Force $pastaDeVideos | Out-Null

$toquesAntes = $null
try {
  if (-not $SemToques) {
    $toquesAntes = "$(Invoke-Adb $aparelho @('shell', 'settings', 'get', 'system', 'show_touches'))".Trim()
    Invoke-Adb $aparelho @('shell', 'settings', 'put', 'system', 'show_touches', '1') | Out-Null
  }
  if ($BarraLimpa) { Enter-BarraDeStatusLimpa $aparelho }

  for ($i = $Contagem; $i -gt 0; $i--) {
    Write-Host "Começa em $i..."
    Start-Sleep -Seconds 1
  }
  Write-Host "Gravando por $Segundos s. Use o celular normalmente."

  # Taxa de 8 Mbps: boa qualidade para a conversão em GIF, sem arquivo enorme.
  Invoke-Adb $aparelho @(
    'shell', 'screenrecord', '--time-limit', "$Segundos", '--bit-rate', '8000000', $noCelular
  ) | Out-Null

  # O screenrecord fecha o arquivo logo depois de terminar; uma pausa curta evita copiar pela metade.
  Start-Sleep -Seconds 1
  Invoke-Adb $aparelho @('pull', $noCelular, $arquivo) | Out-Null
} finally {
  Invoke-Adb $aparelho @('shell', 'rm', '-f', $noCelular) | Out-Null
  if ($BarraLimpa) { Exit-BarraDeStatusLimpa $aparelho }
  if ($null -ne $toquesAntes) {
    # "null" significa que a opção nunca foi definida no aparelho: volta para desligada.
    $valor = if ($toquesAntes -match '^\d+$') { $toquesAntes } else { '0' }
    Invoke-Adb $aparelho @('shell', 'settings', 'put', 'system', 'show_touches', $valor) | Out-Null
  }
}

$tamanhoMb = [math]::Round((Get-Item $arquivo).Length / 1MB, 1)
Write-Host "Vídeo salvo em $arquivo ($tamanhoMb MB)."
Write-Host "Para virar GIF: ./scripts/video-para-gif.ps1 -Entrada `"$arquivo`""
