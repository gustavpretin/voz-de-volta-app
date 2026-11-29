# Monta o instalador do Voz de Volta: instalador\saida\VozDeVolta-Instalador.exe
# Uso (so no computador de desenvolvimento):
#   powershell -ExecutionPolicy Bypass -File instalador\montar.ps1
# Precisa do Inno Setup 6:  winget install --id JRSoftware.InnoSetup -e --scope user
#
# O instalador e montado a partir do ULTIMO COMMIT, e nao da pasta de trabalho. Assim nada
# que esteja so no computador (rascunhos, e principalmente a pasta pessoal\) entra no .exe.
# (arquivo so com ASCII: o PowerShell 5.1 estraga acentos em .ps1 sem BOM)

$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)

$iscc = @(
  "$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe",
  "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe",
  "$env:ProgramFiles\Inno Setup 6\ISCC.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $iscc) { throw 'Inno Setup 6 nao encontrado. Instale com: winget install --id JRSoftware.InnoSetup -e --scope user' }

# A versao vem de js\sobre.js, a mesma que a tela "Sobre" mostra.
$achado = Select-String -LiteralPath (Join-Path $raiz 'js\sobre.js') -Pattern "MV\.VERSAO = '([0-9]+\.[0-9]+\.[0-9]+)'" | Select-Object -First 1
if (-not $achado) { throw 'Nao achei a versao em js\sobre.js (linha MV.VERSAO).' }
$versao = $achado.Matches[0].Groups[1].Value

$pendente = git -C $raiz status --porcelain
if ($pendente) { throw "Ha mudancas sem commit. Faca o commit antes de montar o instalador:`n$($pendente -join "`n")" }

$temp = Join-Path $env:TEMP ('vdv-instalador-' + [guid]::NewGuid().ToString('N'))
$origem = Join-Path $temp 'origem'
New-Item -ItemType Directory -Force $temp | Out-Null
try {
  $zip = Join-Path $temp 'origem.zip'
  git -C $raiz archive --format=zip -o $zip HEAD
  if ($LASTEXITCODE -ne 0) { throw 'O git archive falhou.' }
  Expand-Archive -LiteralPath $zip -DestinationPath $origem

  # Trava: dados pessoais nunca entram no instalador.
  if (Test-Path -LiteralPath (Join-Path $origem 'pessoal')) { throw 'A pasta pessoal\ apareceu na origem. Nada foi montado.' }

  $destino = Join-Path $raiz 'instalador\saida'
  & $iscc '/Q' "/DVersao=$versao" "/DOrigem=$origem" "/DSaida=$destino" (Join-Path $raiz 'instalador\voz-de-volta.iss')
  if ($LASTEXITCODE -ne 0) { throw 'O Inno Setup nao conseguiu montar o instalador.' }

  $exe = Get-Item -LiteralPath (Join-Path $destino 'VozDeVolta-Instalador.exe')
  "Instalador pronto: $($exe.FullName)"
  "Versao $versao, $([math]::Round($exe.Length / 1MB, 1)) MB, commit $(git -C $raiz rev-parse --short HEAD)"
}
finally {
  Remove-Item -LiteralPath $temp -Recurse -Force -ErrorAction SilentlyContinue
}
