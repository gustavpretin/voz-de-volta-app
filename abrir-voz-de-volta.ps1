# Abre o Voz de Volta.
# 1) Abre o app em tela cheia no Microsoft Edge, com um perfil proprio.
# 2) Liga a ponte do olhar (olhar-ponte.ps1), que le o olhar direto do motor da Tobii
#    e leva o cursor para onde ela olha. A ponte fecha sozinha quando o app fecha.
#    O Gaze Point e fechado antes, porque ele tambem move o cursor e os dois brigariam.
# 3) Se a ponte nao subir (por exemplo, sem o Tobii Experience instalado), abre o
#    Gaze Point como reserva.
# Uso normal: pelo atalho "Voz de Volta".
#   -Verificar     so mostra como esta tudo, sem abrir nada
#   -GazePoint     usa o Gaze Point em vez da ponte do olhar
#   -SoMudarDados  so leva os dados da pasta antiga (MinhaVoz) para a nova, sem abrir nada
param([switch]$Verificar, [switch]$GazePoint, [switch]$SoMudarDados)

$pasta = Split-Path -Parent $MyInvocation.MyCommand.Path
$exeGazePoint = 'C:\Program Files (x86)\Tobii Dynavox\Gaze Point\TobiiDynavox.GazePoint.exe'
$ponte = Join-Path $pasta 'olhar-ponte.ps1'
$bibliotecaTobii = 'C:\Program Files\Tobii\Tobii EyeX\Tobii.Interaction.Net.dll'
$porta = 47821
$edge = @(
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1
$url = ([Uri](Join-Path $pasta 'index.html')).AbsoluteUri
$usarPonte = (-not $GazePoint) -and (Test-Path $ponte) -and (Test-Path $bibliotecaTobii)

# Ajustes, frases, historico, chave da voz e audios ficam no perfil do Edge desta pasta.
# Ate 28/11/2026 o app se chamava "Minha Voz" e guardava tudo em %LOCALAPPDATA%\MinhaVoz.
$dados = Join-Path $env:LOCALAPPDATA 'VozDeVolta'
$dadosAntigos = Join-Path $env:LOCALAPPDATA 'MinhaVoz'

function Get-PastaDados {
  # A pasta nova; a antiga so enquanto os dados ainda nao mudaram de lugar.
  $perfilNovo = Join-Path $dados 'perfil'
  $perfilAntigo = Join-Path $dadosAntigos 'perfil'
  if (-not (Test-Path -LiteralPath $perfilNovo) -and (Test-Path -LiteralPath $perfilAntigo)) { return $dadosAntigos }
  return $dados
}

function Move-DadosAntigos {
  # Leva o perfil antigo inteiro para a pasta nova (no mesmo disco e so trocar o nome,
  # nao copia nada). Se o Edge ainda estiver segurando algum arquivo, tenta por 10
  # segundos; se nao der, o app abre com a pasta antiga e tenta de novo na proxima vez.
  # Directory.Move e tudo ou nada. Move-Item NAO serve: com um arquivo preso ele move o
  # resto um por um e divide o perfil em duas pastas (testado em 28/11/2026).
  $perfilNovo = Join-Path $dados 'perfil'
  $perfilAntigo = Join-Path $dadosAntigos 'perfil'
  if (-not (Test-Path -LiteralPath $perfilAntigo)) { return }
  if (Test-Path -LiteralPath $perfilNovo) { return }
  New-Item -ItemType Directory -Force $dados | Out-Null
  for ($i = 0; $i -lt 20 -and (Test-Path -LiteralPath $perfilAntigo); $i++) {
    try { [IO.Directory]::Move($perfilAntigo, $perfilNovo) }
    catch { Start-Sleep -Milliseconds 500 }
  }
  if (Test-Path -LiteralPath $perfilAntigo) { return }
  # O resto (registro da ponte) vai junto; a pasta antiga some se ficar vazia.
  Get-ChildItem -LiteralPath $dadosAntigos -Force -ErrorAction SilentlyContinue | ForEach-Object {
    $destino = Join-Path $dados $_.Name
    if (-not (Test-Path -LiteralPath $destino)) {
      try {
        if ($_.PSIsContainer) { [IO.Directory]::Move($_.FullName, $destino) } else { [IO.File]::Move($_.FullName, $destino) }
      } catch { }
    }
  }
  if (-not (Get-ChildItem -LiteralPath $dadosAntigos -Force -ErrorAction SilentlyContinue)) {
    try { Remove-Item -LiteralPath $dadosAntigos -Force -ErrorAction Stop } catch { }
  }
}

function Get-PontesAbertas {
  Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -match 'olhar-ponte\.ps1' -and $_.ProcessId -ne $PID }
}

function Test-PontePronta {
  try {
    $c = New-Object System.Net.Sockets.TcpClient
    $c.Connect('127.0.0.1', $porta)
    $ok = $c.Connected
    $c.Close()
    return $ok
  } catch { return $false }
}

if ($Verificar) {
  "Edge: $edge"
  "App: $url"
  "Dados: $(Get-PastaDados)"
  "Biblioteca da Tobii (ponte do olhar): $(Test-Path $bibliotecaTobii)"
  "Ponte do olhar aberta agora: $([bool](Get-PontesAbertas))"
  "Gaze Point aberto agora: $([bool](Get-Process -Name 'TobiiDynavox.GazePoint' -ErrorAction SilentlyContinue))"
  if (Test-PontePronta) {
    try { "Rastreador: " + (New-Object System.Net.WebClient).DownloadString("http://127.0.0.1:$porta/estado") } catch { "Rastreador: a ponte nao respondeu" }
  } else {
    "Rastreador: sem resposta (a ponte so fica aberta com o Voz de Volta aberto)"
  }
  return
}

if ($SoMudarDados) {
  Move-DadosAntigos
  "Dados: $(Get-PastaDados)"
  return
}

# Se o app ja estiver aberto (com o nome novo ou o antigo), fecha antes de abrir de novo.
$padraoPerfis = '(' + [regex]::Escape((Join-Path $dados 'perfil')) + '|' + [regex]::Escape((Join-Path $dadosAntigos 'perfil')) + ')'
Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" -ErrorAction SilentlyContinue |
  Where-Object { $_.CommandLine -match $padraoPerfis } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
Get-PontesAbertas | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
Start-Sleep -Milliseconds 500

Move-DadosAntigos
$pastaDados = Get-PastaDados
$perfil = Join-Path $pastaDados 'perfil'

if ($usarPonte) {
  Get-Process -Name 'TobiiDynavox.GazePoint' -ErrorAction SilentlyContinue |
    Stop-Process -Force -ErrorAction SilentlyContinue
} elseif (Test-Path $exeGazePoint) {
  # Sem a ponte: reabre o Gaze Point, que nao se reconecta sozinho ao rastreador.
  Get-Process -Name 'TobiiDynavox.GazePoint' -ErrorAction SilentlyContinue |
    Stop-Process -Force -ErrorAction SilentlyContinue
  Start-Sleep -Seconds 2
  Start-Process -FilePath $exeGazePoint
}

New-Item -ItemType Directory -Force $perfil | Out-Null
$argumentos = @(
  "--app=`"$url`"",
  "--user-data-dir=`"$perfil`"",
  '--start-fullscreen',
  '--no-first-run',
  '--no-default-browser-check',
  '--hide-crash-restore-bubble',
  '--autoplay-policy=no-user-gesture-required'
)
$app = Start-Process -FilePath $edge -ArgumentList $argumentos -PassThru

if ($usarPonte) {
  $powershell = Join-Path $PSHOME 'powershell.exe'
  $argsPonte = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', "`"$ponte`"", '-PidApp', $app.Id, '-Porta', $porta, '-PastaDados', "`"$pastaDados`"")
  Start-Process -FilePath $powershell -ArgumentList $argsPonte -WindowStyle Hidden

  # Confere se a ponte subiu; se nao, o Gaze Point entra como reserva.
  $pronta = $false
  for ($i = 0; $i -lt 24 -and -not $pronta; $i++) {
    Start-Sleep -Milliseconds 500
    $pronta = Test-PontePronta
  }
  if (-not $pronta -and (Test-Path $exeGazePoint)) {
    Get-PontesAbertas | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    Start-Process -FilePath $exeGazePoint
  }
}
