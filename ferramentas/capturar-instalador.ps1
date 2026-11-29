# Captura as telas do instalador para a pagina do projeto (docs\img\instalador-*.png).
# Uso (so no computador de desenvolvimento, depois de instalador\montar.ps1):
#   powershell -ExecutionPolicy Bypass -File ferramentas\capturar-instalador.ps1
# Ele INSTALA o app de verdade neste computador, clicando nas telas, e abre o app no fim.
# Por isso se recusa a rodar se ja houver uma instalacao ou dados do Voz de Volta aqui.
# O atalho da Area de Trabalho e desmarcado depois da primeira foto: se ela fica no OneDrive,
# um atalho criado ali e copiado para os outros computadores da mesma conta.
# Depois de conferir, desinstale em Configuracoes > Aplicativos.
# (arquivo so com ASCII; os textos com acento sao procurados com ? no lugar da letra)
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$exe = Join-Path $raiz 'instalador\saida\VozDeVolta-Instalador.exe'
$destino = Join-Path $raiz 'docs\img'
$app = Join-Path $env:LOCALAPPDATA 'Programs\Voz de Volta'
$dados = Join-Path $env:LOCALAPPDATA 'VozDeVolta'
if (-not (Test-Path -LiteralPath $exe)) { throw 'Monte o instalador antes: instalador\montar.ps1' }
if ((Test-Path -LiteralPath $app) -or (Test-Path -LiteralPath $dados)) { throw 'Ja existe instalacao ou dados do Voz de Volta neste computador. Nao vou mexer.' }

Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, System.Drawing
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class VdvJanela {
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr hdc, uint flags);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr h, int attr, out RECT r, int size);
  [DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr h, uint msg, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint msg, IntPtr w, IntPtr l);
  public struct RECT { public int L, T, R, B; }
}
"@
[VdvJanela]::SetProcessDPIAware() | Out-Null
New-Item -ItemType Directory -Force $destino | Out-Null

$AE = [System.Windows.Automation.AutomationElement]
$raizTela = $AE::RootElement
$condJanela = New-Object System.Windows.Automation.PropertyCondition($AE::ClassNameProperty, 'TWizardForm')

function Get-Visiveis {
  $script:janela.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition) |
    Where-Object { -not $_.Current.IsOffscreen }
}
function Wait-Texto($padrao, $segundos) {
  for ($i = 0; $i -lt ($segundos * 4); $i++) {
    if (Get-Visiveis | Where-Object { $_.Current.Name -like $padrao }) { Start-Sleep -Milliseconds 700; return }
    Start-Sleep -Milliseconds 250
  }
  throw "A tela com '$padrao' nao apareceu."
}
function Save-Foto($nome) {
  $h = [IntPtr]$script:janela.Current.NativeWindowHandle
  $r = New-Object VdvJanela+RECT
  [VdvJanela]::GetWindowRect($h, [ref]$r) | Out-Null
  $bmp = New-Object System.Drawing.Bitmap(($r.R - $r.L), ($r.B - $r.T))
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $hdc = $g.GetHdc()
  [VdvJanela]::PrintWindow($h, $hdc, 2) | Out-Null
  $g.ReleaseHdc($hdc); $g.Dispose()
  # Corta a borda invisivel da janela (ela sai preta na foto).
  $v = New-Object VdvJanela+RECT
  if ([VdvJanela]::DwmGetWindowAttribute($h, 9, [ref]$v, 16) -eq 0) {
    $corte = New-Object System.Drawing.Rectangle(($v.L - $r.L), ($v.T - $r.T), ($v.R - $v.L), ($v.B - $v.T))
    $limpo = $bmp.Clone($corte, $bmp.PixelFormat); $bmp.Dispose(); $bmp = $limpo
  }
  $arquivo = Join-Path $destino "instalador-$nome.png"
  $bmp.Save($arquivo, [System.Drawing.Imaging.ImageFormat]::Png)
  "instalador-$nome.png  $($bmp.Width)x$($bmp.Height)"
  $bmp.Dispose()
}
function Invoke-Botao($padrao) {
  $b = Get-Visiveis | Where-Object { $_.Current.ClassName -eq 'TNewButton' -and $_.Current.Name -like $padrao } | Select-Object -First 1
  if (-not $b) { throw "Botao '$padrao' nao encontrado." }
  [VdvJanela]::PostMessage([IntPtr]$b.Current.NativeWindowHandle, 0x00F5, [IntPtr]::Zero, [IntPtr]::Zero) | Out-Null   # BM_CLICK
}

Start-Process -FilePath $exe | Out-Null
$script:janela = $null
for ($i = 0; $i -lt 60 -and -not $script:janela; $i++) { Start-Sleep -Milliseconds 500; $script:janela = $raizTela.FindFirst([System.Windows.Automation.TreeScope]::Children, $condJanela) }
if (-not $script:janela) { throw 'A janela do instalador nao apareceu.' }

# 1) Opcoes: a foto mostra o atalho marcado (o padrao); depois ele e desmarcado.
Wait-Texto 'Selecionar Tarefas*' 20
Save-Foto '1-opcoes'
$lista = Get-Visiveis | Where-Object { $_.Current.ClassName -eq 'TNewCheckListBox' } | Select-Object -First 1
$hLista = [IntPtr]$lista.Current.NativeWindowHandle
[VdvJanela]::SendMessage($hLista, 0x0186, [IntPtr]::Zero, [IntPtr]::Zero) | Out-Null   # LB_SETCURSEL 0
[VdvJanela]::SendMessage($hLista, 0x0100, [IntPtr]0x20, [IntPtr]::Zero) | Out-Null     # WM_KEYDOWN espaco
[VdvJanela]::SendMessage($hLista, 0x0101, [IntPtr]0x20, [IntPtr]::Zero) | Out-Null     # WM_KEYUP espaco
Start-Sleep -Milliseconds 500
Save-Foto 'conferir-desmarcado'
Invoke-Botao 'Avan?ar'

# 2) Pronto para instalar.
Wait-Texto 'Pronto p*ra Instalar*' 20
Save-Foto '2-pronto'
Invoke-Botao 'Instalar'

# 3) Conferencia do computador (so aparece quando falta alguma coisa).
Wait-Texto 'Confer?ncia deste computador*' 120
Save-Foto '3-conferencia'
Invoke-Botao 'Avan?ar'

# 4) Fim, com "Abrir o Voz de Volta agora" marcado.
Wait-Texto 'Concluir' 20
Save-Foto '4-fim'
Invoke-Botao 'Concluir'

Start-Sleep -Seconds 2
"Atalho na Area de Trabalho foi criado: $(Test-Path -LiteralPath (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Voz de Volta.lnk'))"
