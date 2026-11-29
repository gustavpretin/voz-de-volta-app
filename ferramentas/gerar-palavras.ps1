# Monta o vocabulario pessoal (pessoal\palavras.js) pela frequencia com que a pessoa usa
# cada palavra. Veja exemplo-pessoal\LEIA.md.
# Entradas, todas em pessoal\material\ (nao vao para o repositorio):
#   vocabulario*.md          contagem das palavras dela: uma linha "eu:123 que:98 nao:87 ..."
#   ajustes-palavras.txt     cabeca, atual, jeito, antes, maiusculas, fora e fim
#   cabecalho-palavras.txt   comentario do topo do arquivo gerado (com acentos)
# e ferramentas\palavras-gerais.txt (palavras comuns que entram no fim da lista).
# O arquivo pessoal\palavras.js e reescrito inteiro a cada vez; as combinacoes de palavras
# ficam em pessoal\bigramas.js, escrito a mao.
# Uso: powershell -ExecutionPolicy Bypass -File ferramentas\gerar-palavras.ps1 [-SoMostrar]
param([switch]$SoMostrar, [int]$Topo = 120, [int]$PorLinha = 16, [string]$Vocabulario = '')

$ErrorActionPreference = 'Stop'
$aqui = Split-Path -Parent $MyInvocation.MyCommand.Path
$raiz = Split-Path -Parent $aqui
$pessoal = Join-Path $raiz 'pessoal'
$material = Join-Path $pessoal 'material'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$arquivoJs = Join-Path $pessoal 'palavras.js'

if (-not $Vocabulario) {
  $Vocabulario = Get-ChildItem -Path $material -Filter 'vocabulario*.md' -ErrorAction SilentlyContinue |
    Select-Object -First 1 -ExpandProperty FullName
}
if (-not $Vocabulario -or -not (Test-Path -LiteralPath $Vocabulario)) { throw "Nao achei o vocabulario em $material (vocabulario*.md)." }
$texto = [IO.File]::ReadAllText($Vocabulario, $utf8)
$linhaA = ($texto -split "`n" | Where-Object { $_ -match '^eu:\d+ ' } | Select-Object -First 1)
if (-not $linhaA) { throw "Nao achei a contagem (linha que comeca com ""eu:"") em $Vocabulario" }
$dela = @($linhaA.Trim() -split '\s+' | ForEach-Object { ($_ -split ':')[0] } | Where-Object { $_ })

$ajustes = @{}
$arquivoAjustes = Join-Path $material 'ajustes-palavras.txt'
if (Test-Path -LiteralPath $arquivoAjustes) {
  [IO.File]::ReadAllText($arquivoAjustes, $utf8) -split "`n" | ForEach-Object {
    $l = $_.Trim()
    if ($l -and -not $l.StartsWith('#') -and $l -match '^(\w+):\s*(.*)$') { $ajustes[$Matches[1]] = @($Matches[2] -split '\s+' | Where-Object { $_ }) }
  }
}
foreach ($chave in 'cabeca', 'atual', 'jeito', 'antes', 'maiusculas', 'fora', 'fim') { if (-not $ajustes.ContainsKey($chave)) { $ajustes[$chave] = @() } }

# Palavras gerais (dia a dia e cuidado) que entram no fim, na ordem do arquivo.
$antigas = @([IO.File]::ReadAllText((Join-Path $aqui 'palavras-gerais.txt'), $utf8) -split "`n" |
  Where-Object { $_.Trim() -and -not $_.Trim().StartsWith('#') } |
  ForEach-Object { $_.Trim() -split '\s+' } | Where-Object { $_ })

$forma = @{}
foreach ($p in $ajustes['maiusculas']) { $forma[$p.ToLowerInvariant()] = $p }
$fora = @{}; foreach ($p in $ajustes['fora']) { $fora[$p.ToLowerInvariant()] = $true }
$fim = @{}; foreach ($p in $ajustes['fim']) { $fim[$p.ToLowerInvariant()] = $true }

# "antes: nova>existente" poe a palavra nova imediatamente antes da existente.
$inserirAntes = @{}
foreach ($par in $ajustes['antes']) {
  $ab = $par -split '>'
  if ($ab.Count -eq 2) { $inserirAntes[$ab[1].ToLowerInvariant()] = $ab[0] }
}

$vistas = New-Object 'System.Collections.Generic.HashSet[string]'
$saida = New-Object 'System.Collections.Generic.List[string]'
function Add-Palavra([string]$p) {
  $k = $p.ToLowerInvariant()
  if ($fora.ContainsKey($k)) { return }
  if ($inserirAntes.ContainsKey($k) -and -not $vistas.Contains($k)) { Add-Palavra $inserirAntes[$k] }
  if ($vistas.Add($k)) {
    if ($forma.ContainsKey($k)) { $saida.Add($forma[$k]) } else { $saida.Add($p) }
  }
}

foreach ($p in $ajustes['cabeca']) { Add-Palavra $p }
$n = 0; $resto = New-Object 'System.Collections.Generic.List[string]'
foreach ($p in $dela) {
  if ($fim.ContainsKey($p.ToLowerInvariant())) { continue }
  if ($n -lt $Topo) { $antes = $saida.Count; Add-Palavra $p; if ($saida.Count -gt $antes) { $n++ } }
  else { $resto.Add($p) }
}
$marcaAtual = $saida.Count
foreach ($p in $ajustes['atual']) { Add-Palavra $p }
foreach ($p in $ajustes['jeito']) { Add-Palavra $p }
$marcaResto = $saida.Count
foreach ($p in $resto) { Add-Palavra $p }
foreach ($p in $ajustes['fim']) { Add-Palavra $p }
$marcaAntigas = $saida.Count
foreach ($p in $antigas) { Add-Palavra $p }

$linhas = New-Object 'System.Collections.Generic.List[string]'
for ($i = 0; $i -lt $saida.Count; $i += $PorLinha) {
  $linhas.Add(($saida.GetRange($i, [Math]::Min($PorLinha, $saida.Count - $i)) -join ' '))
}
"Palavras da pessoa: $($dela.Count). Lista final: $($saida.Count) (cabeca+topo ate $marcaAtual, vida atual ate $marcaResto, resto ate $marcaAntigas, gerais depois)."
if ($SoMostrar) { $linhas | Select-Object -First 14; return }

# O cabecalho com acentos fica num arquivo de texto (este script e so ASCII).
$arquivoCabecalho = Join-Path $material 'cabecalho-palavras.txt'
if (Test-Path -LiteralPath $arquivoCabecalho) { $cabecalho = [IO.File]::ReadAllText($arquivoCabecalho, $utf8).TrimEnd() }
else { $cabecalho = "/* Voz de Volta - vocabulario pessoal. GERADO por ferramentas/gerar-palavras.ps1. */" }
$novo = $cabecalho + "`n" + "window.MV = window.MV || {};" + "`n`n" + "MV.PALAVRAS = ``" + "`n" + ($linhas -join "`n") + "`n" + "``;" + "`n"
[IO.File]::WriteAllText($arquivoJs, $novo, $utf8)
"Gravado: $arquivoJs"
