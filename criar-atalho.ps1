# Cria o atalho "Voz de Volta".
# O atalho roda abrir-voz-de-volta.ps1, que abre o app em tela cheia no Microsoft Edge
# e liga a ponte do olhar (olhar -> cursor).
# Uso: clique com o botao direito > Executar com o PowerShell
# (ou: powershell -ExecutionPolicy Bypass -File criar-atalho.ps1)
# Opcional: -AreaDeTrabalho  tambem coloca o atalho na Area de Trabalho.
# O atalho antigo "Minha Voz" (nome anterior do app) e apagado onde existir.
param([switch]$AreaDeTrabalho)

$ErrorActionPreference = 'Stop'
$pasta = Split-Path -Parent $MyInvocation.MyCommand.Path
$abrir = Join-Path $pasta 'abrir-voz-de-volta.ps1'
if (-not (Test-Path $abrir)) { throw 'abrir-voz-de-volta.ps1 nao encontrado nesta pasta.' }

$edge = @(
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { throw 'Microsoft Edge nao encontrado.' }

# Icone do atalho: a logo do app. Sem o arquivo (copia antiga da pasta), fica o do Edge.
$icone = Join-Path $pasta 'marca\voz-de-volta.ico'
$icone = if (Test-Path -LiteralPath $icone) { "$icone,0" } else { "$edge,0" }

$powershell = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$argumentos = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$abrir`""

# (no PowerShell, $desktop e $AreaDeTrabalho nao podem ter o mesmo nome: maiusculas nao contam)
$desktop = [Environment]::GetFolderPath('Desktop')
$pastas = @($pasta)
# Na Area de Trabalho: se pedido, ou se ja havia o atalho antigo la.
if ($AreaDeTrabalho -or (Test-Path -LiteralPath (Join-Path $desktop 'Minha Voz.lnk'))) { $pastas += $desktop }

$shell = New-Object -ComObject WScript.Shell
foreach ($p in $pastas) {
  $destino = Join-Path $p 'Voz de Volta.lnk'
  $atalho = $shell.CreateShortcut($destino)
  $atalho.TargetPath = $powershell
  $atalho.Arguments = $argumentos
  $atalho.WorkingDirectory = $pasta
  $atalho.WindowStyle = 7
  $atalho.IconLocation = $icone
  $atalho.Description = 'Voz de Volta - comunicacao pelo olhar, com a propria voz'
  $atalho.Save()
  "Atalho criado: $destino"
}

# Atalhos antigos apontam para um script que nao existe mais.
foreach ($p in @($pasta, $desktop)) {
  $antigo = Join-Path $p 'Minha Voz.lnk'
  if (Test-Path -LiteralPath $antigo) {
    Remove-Item -LiteralPath $antigo -Force
    "Atalho antigo apagado: $antigo"
  }
}
