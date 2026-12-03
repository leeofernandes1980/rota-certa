<#
  Funções comuns dos scripts de captura (capturar-tela.ps1 e gravar-tela.ps1).
  Não rode este arquivo direto: ele é carregado pelos outros com ". $PSScriptRoot/adb-comum.ps1".
#>

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$script:RaizDoProjeto = Split-Path -Parent $PSScriptRoot
$script:PastaDeImagens = Join-Path $script:RaizDoProjeto 'docs/imagens'

function Get-Adb {
  $adb = Get-Command adb -ErrorAction SilentlyContinue
  if (-not $adb) {
    throw 'adb não encontrado. Instale com: winget install --id Google.PlatformTools -e (e abra um terminal novo).'
  }
  return $adb.Source
}

<#
  Devolve o número de série do celular a usar. Com um só aparelho conectado, usa ele; com vários,
  exige -Serial. Explica o que fazer quando o celular não aparece ou não autorizou a depuração.
#>
function Select-Dispositivo([string]$Serial) {
  $adb = Get-Adb
  $linhas = & $adb devices | Select-Object -Skip 1 | Where-Object { $_.Trim() }
  $aparelhos = foreach ($linha in $linhas) {
    $partes = $linha -split '\s+'
    [pscustomobject]@{ Serial = $partes[0]; Estado = $partes[1] }
  }

  if ($Serial) {
    $escolhido = $aparelhos | Where-Object Serial -EQ $Serial
    if (-not $escolhido) { throw "O aparelho '$Serial' não está conectado. Veja a lista com: adb devices" }
  } else {
    $escolhido = @($aparelhos)
    if ($escolhido.Count -eq 0) {
      throw 'Nenhum celular conectado. Ligue o cabo USB e ative a Depuração USB (Opções do desenvolvedor).'
    }
    if ($escolhido.Count -gt 1) {
      $lista = ($escolhido | ForEach-Object Serial) -join ', '
      throw "Há mais de um aparelho conectado ($lista). Escolha um com -Serial."
    }
    $escolhido = $escolhido[0]
  }

  if ($escolhido.Estado -eq 'unauthorized') {
    throw 'O celular ainda não autorizou este computador. Desbloqueie a tela e toque em "Permitir" na janela de depuração USB.'
  }
  if ($escolhido.Estado -ne 'device') {
    throw "O aparelho está no estado '$($escolhido.Estado)'. Reconecte o cabo e tente de novo."
  }
  return $escolhido.Serial
}

<# Roda um comando do adb no aparelho e falha com a mensagem do adb se ele der erro. #>
function Invoke-Adb([string]$Serial, [string[]]$Argumentos) {
  $adb = Get-Adb
  $saida = & $adb -s $Serial @Argumentos 2>&1
  if ($LASTEXITCODE -ne 0) { throw "adb $($Argumentos -join ' ') falhou: $saida" }
  return $saida
}

<#
  Grava em arquivo a saída BINÁRIA de um comando do adb (ex.: exec-out screencap -p), byte a byte,
  sem passar pelo pipeline de texto do PowerShell, que corromperia a imagem.
#>
function Save-SaidaDoAdb([string]$Serial, [string[]]$Argumentos, [string]$Destino) {
  $info = [System.Diagnostics.ProcessStartInfo]::new((Get-Adb))
  $info.ArgumentList.Add('-s')
  $info.ArgumentList.Add($Serial)
  foreach ($argumento in $Argumentos) { $info.ArgumentList.Add($argumento) }
  $info.RedirectStandardOutput = $true
  $info.RedirectStandardError = $true
  $info.UseShellExecute = $false

  $processo = [System.Diagnostics.Process]::Start($info)
  $erros = $processo.StandardError.ReadToEndAsync()
  $arquivo = [System.IO.File]::Create($Destino)
  try {
    $processo.StandardOutput.BaseStream.CopyTo($arquivo)
  } finally {
    $arquivo.Dispose()
  }
  $processo.WaitForExit()
  if ($processo.ExitCode -ne 0) {
    Remove-Item $Destino -ErrorAction SilentlyContinue
    throw "adb $($Argumentos -join ' ') falhou: $($erros.Result)"
  }
}

<#
  Com a tela apagada, o screencap devolve uma imagem preta e o screenrecord falha
  (INVALID_LAYER_STACK). Confere antes, pelo estado de energia do aparelho.
#>
function Assert-TelaLigada([string]$Serial) {
  $estado = Invoke-Adb $Serial @('shell', 'dumpsys', 'power') |
    Select-String -Pattern 'mWakefulness=(\w+)' |
    Select-Object -First 1
  if ($estado -and $estado.Matches[0].Groups[1].Value -ne 'Awake') {
    throw 'A tela do celular está apagada. Acenda e desbloqueie a tela, abra o app e tente de novo.'
  }
}

<#
  Nome de arquivo seguro: letras, números, hífen e sublinhado. Sem nome, usa a data e a hora.
#>
function Resolve-NomeDoArquivo([string]$Nome) {
  if (-not $Nome) { return Get-Date -Format 'yyyyMMdd-HHmmss' }
  if ($Nome -notmatch '^[\w-]+$') {
    throw "Nome inválido: '$Nome'. Use só letras, números, hífen e sublinhado, sem extensão."
  }
  return $Nome
}

<#
  Barra de status "limpa" para os prints: relógio em 09:00, bateria cheia, Wi-Fi conectado com
  sinal cheio, sem dados móveis e sem ícones de notificação, pelo modo de demonstração da interface do Android. Alguns fabricantes
  ignoram parte dos comandos; nesse caso a barra fica como está.
#>
function Enter-BarraDeStatusLimpa([string]$Serial) {
  Invoke-Adb $Serial @('shell', 'settings', 'put', 'global', 'sysui_demo_allowed', '1') | Out-Null
  $comandos = @(
    @('-e', 'command', 'enter'),
    @('-e', 'command', 'clock', '-e', 'hhmm', '0900'),
    @('-e', 'command', 'battery', '-e', 'level', '100', '-e', 'plugged', 'false'),
    # "fully true": Wi-Fi com internet; sem isso o ícone aparece com "!" (sem conexão).
    @('-e', 'command', 'network', '-e', 'wifi', 'show', '-e', 'level', '4', '-e', 'fully', 'true'),
    @('-e', 'command', 'network', '-e', 'mobile', 'hide'),
    @('-e', 'command', 'notifications', '-e', 'visible', 'false')
  )
  foreach ($extra in $comandos) {
    Invoke-Adb $Serial (@('shell', 'am', 'broadcast', '-a', 'com.android.systemui.demo') + $extra) | Out-Null
  }
  # Espera a barra redesenhar. Em alguns aparelhos (ex.: Motorola), a troca do estado da bateria
  # dispara a animação de carregamento: um selo de porcentagem e um véu com as cores do papel de
  # parede sobre a tela inteira, que somem em 4 a 5 s. Com espera curta, o print sai com esse véu.
  Start-Sleep -Seconds 8
}

function Exit-BarraDeStatusLimpa([string]$Serial) {
  Invoke-Adb $Serial @('shell', 'am', 'broadcast', '-a', 'com.android.systemui.demo', '-e', 'command', 'exit') |
    Out-Null
}
