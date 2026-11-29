# Voz de Volta - ponte do olhar.
# Le o olhar direto do motor da Tobii (Tobii Experience) e leva o cursor do mouse para
# onde ela olha. Substitui o Gaze Point, que precisava ser reaberto a mao e as vezes
# ficava aberto sem mover o cursor.
# Tambem conta ao app, por http://127.0.0.1:<porta>/eventos, como esta o rastreador
# (ligado, vendo os olhos, olhando para a tela), para o app avisar na tela e nao
# selecionar nada quando ela olha para fora, e manda o ponto do olhar ja suavizado
# ("ponto", em px da tela): o app escolhe a tecla por ele, sem depender do cursor.
# Nada do olhar e gravado (a licenca da Tobii so permite uso interativo).
# O olhar cede a vez: se alguem mexe no mouse, no teclado ou toca na tela, a ponte
# espera 2,5 segundos antes de voltar a mover o cursor (10 segundos se outra janela
# estiver na frente do Voz de Volta).
# Uso normal: aberto pelo atalho "Voz de Volta" (abrir-voz-de-volta.ps1) e fecha junto com o app.
# Teste:  powershell -ExecutionPolicy Bypass -File olhar-ponte.ps1 -Teste 10 [-SemCursor]
#         (mostra por 10 segundos o que o rastreador esta vendo)
# Autoteste sem ninguem na frente: ... -File olhar-ponte.ps1 -Simular
#         (entrega pontos inventados e confere se o cursor vai atras; nao mexa no mouse)
param(
  [int]$PidApp = 0,
  [int]$Porta = 47821,
  [int]$Teste = 0,
  [switch]$SemCursor,
  [switch]$Simular,
  [switch]$PermitirSimular,
  [string]$PastaDados = ''   # o atalho manda a pasta de dados que o app esta usando
)

$ErrorActionPreference = 'Stop'
$tobii = 'C:\Program Files\Tobii\Tobii EyeX'
if (-not $PastaDados) { $PastaDados = Join-Path $env:LOCALAPPDATA 'VozDeVolta' }
$registro = Join-Path $pastaDados 'ponte-olhar.log'
$padraoPerfil = [regex]::Escape((Join-Path $pastaDados 'perfil'))   # acha a janela do app pelo perfil do Edge

function Write-Registro([string]$texto) {
  try {
    New-Item -ItemType Directory -Force $pastaDados | Out-Null
    if ((Test-Path $registro) -and (Get-Item $registro).Length -gt 200KB) { Remove-Item $registro -Force }
    Add-Content -Path $registro -Value ("{0:yyyy-MM-dd HH:mm:ss} {1}" -f (Get-Date), $texto) -Encoding UTF8
  } catch { }
  if ($Teste) { $texto }
}

if (-not (Test-Path "$tobii\Tobii.Interaction.Net.dll")) {
  Write-Registro "Biblioteca da Tobii nao encontrada em $tobii"
  exit 2
}

# So uma ponte por vez (a anterior pode estar terminando de fechar).
# O autoteste roda ao lado da ponte aberta, sem servidor de estado.
$nomeMutex = 'Local\MinhaVozPonteOlhar'
# Ponte de teste noutra porta (ex.: -Porta 47831 -SemCursor -PermitirSimular) roda ao lado da de uso.
if ($Porta -ne 47821) { $nomeMutex += "-$Porta" }
if ($Simular) { $nomeMutex = 'Local\MinhaVozPonteOlharAutoteste'; $Porta = 0; $Teste = 1 }
$mutex = New-Object System.Threading.Mutex($false, $nomeMutex)
$dono = $false
try { $dono = $mutex.WaitOne(6000) } catch [System.Threading.AbandonedMutexException] { $dono = $true }
if (-not $dono) {
  Write-Registro 'Ja existe uma ponte do olhar aberta; esta nao vai iniciar.'
  exit 0
}

$env:PATH = "$tobii;$env:PATH"
[void][Reflection.Assembly]::LoadFrom("$tobii\Tobii.Interaction.Model.dll")
[void][Reflection.Assembly]::LoadFrom("$tobii\Tobii.Interaction.Net.dll")

$codigo = @'
using System;
using System.Diagnostics;
using System.Net;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using Tobii.Interaction;
using Tobii.Interaction.Framework;

public static class PonteOlhar {
  [StructLayout(LayoutKind.Sequential)] struct PT { public int X; public int Y; }
  [StructLayout(LayoutKind.Sequential)] struct LII { public uint cbSize; public uint dwTime; }
  [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] static extern bool GetCursorPos(out PT p);
  [DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] static extern bool GetLastInputInfo(ref LII i);
  [DllImport("user32.dll")] static extern int GetSystemMetrics(int n);
  [DllImport("kernel32.dll")] static extern uint GetTickCount();
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);

  const int MARGEM = 90;      // px fora da tela ainda aceitos (o cursor vai para a borda)
  const double SALTO = 130;   // px: acima disto e movimento do olho, nao tremor
  const int CEDE_MS = 2500;   // depois de mouse, teclado ou toque, o olhar espera
  const int CEDE_FORA_MS = 10000; // idem, quando outra janela esta na frente do Voz de Volta
  const int FRESCO_MS = 150;  // sem amostra na tela por mais que isto = nao esta olhando

  public static int PidApp = 0;         // processo do Voz de Volta (0 = desconhecido)
  public static bool Conduzir = true;   // false = so observa, nao move o cursor
  public static bool PermitirSimular = false;   // true = aceita pontos inventados em /simular (so teste)

  static readonly Stopwatch relogio = Stopwatch.StartNew();
  static Host host;
  static EngineStateObserver<EyeTrackingDeviceStatus> obsAparelho;
  static EngineStateObserver<UserPresence> obsPresenca;
  static EngineStateObserver<string> obsPerfil;
  static GazePointDataStream fluxo;

  static double fx, fy, candX, candY;
  static bool temFiltro, temCand, temPosto;
  static PT posto;
  static long ultimaNaTela = -100000, cedeAte, semEstadoDesde = -1, amostras, movimentos;
  // Ultimo ponto do olhar ja suavizado, para o app (px da tela; pode passar ate MARGEM da borda)
  static int olharX, olharY;
  static long olharEm = -100000, olharN;
  static int largura = 1920, altura = 1080;
  static volatile bool rodando;
  static TcpListener escuta;

  public static string Iniciar(int porta) {
    SetProcessDPIAware();
    MedirTela();
    Conectar();
    rodando = true;
    string servidor = "sem servidor de estado";
    for (int i = 0; i < 6 && porta > 0; i++) {
      try {
        escuta = new TcpListener(IPAddress.Loopback, porta);
        escuta.Start();
        var t = new Thread(Escutar); t.IsBackground = true; t.Start();
        servidor = "estado em http://127.0.0.1:" + porta + "/eventos";
        break;
      } catch (Exception) { escuta = null; Thread.Sleep(500); }
    }
    return "Ponte iniciada. Tela " + largura + "x" + altura + ", " + servidor;
  }

  public static void Parar() {
    rodando = false;
    try { if (escuta != null) escuta.Stop(); } catch (Exception) { }
    Desconectar();
  }

  /* Chamado a cada 2 segundos: confere a tela e refaz a ligacao se o motor sumiu. */
  public static string Cuidar() {
    MedirTela();
    bool valido = false;
    try { valido = obsAparelho != null && obsAparelho.CurrentValue.IsValid; } catch (Exception) { }
    long agora = relogio.ElapsedMilliseconds;
    if (valido) { semEstadoDesde = -1; return null; }
    if (semEstadoDesde < 0) { semEstadoDesde = agora; return null; }
    if (agora - semEstadoDesde < 20000) return null;
    semEstadoDesde = -1;
    try { Desconectar(); Conectar(); return "Sem resposta do motor da Tobii por 20 s; ligacao refeita."; }
    catch (Exception e) { return "Falha ao refazer a ligacao: " + e.Message; }
  }

  public static string Resumo() {
    PT c; GetCursorPos(out c);
    return "amostras=" + Interlocked.Exchange(ref amostras, 0) + " movimentos=" + Interlocked.Exchange(ref movimentos, 0) +
      " cursor=" + c.X + "," + c.Y + " " + Estado();
  }

  static void MedirTela() {
    int w = GetSystemMetrics(0), h = GetSystemMetrics(1);
    if (w > 0 && h > 0) { largura = w; altura = h; }
  }

  static void Conectar() {
    host = new Host(null);
    obsAparelho = host.States.CreateEyeTrackingDeviceStatusObserver();
    obsPresenca = host.States.CreateUserPresenceObserver();
    obsPerfil = host.States.CreateUserProfileNameObserver();
    fluxo = host.Streams.CreateGazePointDataStream(GazePointDataMode.LightlyFiltered, true);
    fluxo.Next += AoOlhar;
  }

  static void Desconectar() {
    try { if (fluxo != null) { fluxo.Next -= AoOlhar; fluxo.IsEnabled = false; } } catch (Exception) { }
    try { if (obsAparelho != null) obsAparelho.Dispose(); } catch (Exception) { }
    try { if (obsPresenca != null) obsPresenca.Dispose(); } catch (Exception) { }
    try { if (obsPerfil != null) obsPerfil.Dispose(); } catch (Exception) { }
    try { if (host != null) { host.DisableConnection(); host.Dispose(); } } catch (Exception) { }
    fluxo = null; obsAparelho = null; obsPresenca = null; obsPerfil = null; host = null;
    temFiltro = false; temCand = false; temPosto = false;
  }

  static uint ParadoMs() {
    LII li = new LII(); li.cbSize = 8;
    if (!GetLastInputInfo(ref li)) return uint.MaxValue;
    return GetTickCount() - li.dwTime;
  }

  /* Quanto o olhar espera depois de alguem usar mouse, teclado ou toque.
     Com o Voz de Volta na frente, pouco. Com outra janela na frente (alguem usando o
     notebook para outra coisa), mais, para o cursor nao sair andando enquanto a pessoa le. */
  static int CedeMs() {
    if (PidApp == 0) return CEDE_MS;
    IntPtr h = GetForegroundWindow();
    if (h == IntPtr.Zero) return CEDE_MS;
    uint pid; GetWindowThreadProcessId(h, out pid);
    return pid == (uint)PidApp ? CEDE_MS : CEDE_FORA_MS;
  }

  static double Dist(double ax, double ay, double bx, double by) {
    double dx = ax - bx, dy = ay - by;
    return Math.Sqrt(dx * dx + dy * dy);
  }

  static void AoOlhar(object remetente, StreamData<GazePointData> e) {
    Processar(e.Data.X, e.Data.Y);
  }

  /* Entrega um ponto de olhar inventado, como se viesse do rastreador (autoteste). */
  public static string Simular(double x, double y) {
    Processar(x, y);
    PT c; GetCursorPos(out c);
    return "olhar=(" + x + "," + y + ") cursor=(" + c.X + "," + c.Y + ") cedendo=" + (relogio.ElapsedMilliseconds < cedeAte);
  }

  static void Processar(double x, double y) {
    try {
      if (double.IsNaN(x) || double.IsNaN(y)) return;
      long agora = relogio.ElapsedMilliseconds;
      Interlocked.Increment(ref amostras);

      bool dentro = x >= -MARGEM && x < largura + MARGEM && y >= -MARGEM && y < altura + MARGEM;
      if (!dentro) { temFiltro = false; temCand = false; return; }
      Interlocked.Exchange(ref ultimaNaTela, agora);

      // Mouse, teclado ou toque em uso: o olhar espera.
      uint parado = ParadoMs();
      int cede = CedeMs();
      if (parado < cede) cedeAte = agora + (cede - parado);
      if (Conduzir) {
        PT c; GetCursorPos(out c);
        if (temPosto && (Math.Abs(c.X - posto.X) > 2 || Math.Abs(c.Y - posto.Y) > 2)) cedeAte = Math.Max(cedeAte, agora + cede);
      }
      if (agora < cedeAte) { temPosto = false; temFiltro = false; temCand = false; return; }

      // Suaviza o tremor natural do olho; um salto grande so vale se a amostra seguinte confirmar.
      if (!temFiltro) { fx = x; fy = y; temFiltro = true; temCand = false; }
      else {
        double d = Dist(x, y, fx, fy);
        if (d > SALTO) {
          if (temCand && Dist(x, y, candX, candY) < SALTO) { fx = (x + candX) / 2; fy = (y + candY) / 2; temCand = false; }
          else { candX = x; candY = y; temCand = true; }
        } else {
          temCand = false;
          double a = d < 25 ? 0.12 : (d < 70 ? 0.28 : 0.55);
          fx += a * (x - fx); fy += a * (y - fy);
        }
      }

      // O app recebe este ponto direto (em /eventos) e escolhe a tecla por ele.
      olharX = (int)Math.Round(fx); olharY = (int)Math.Round(fy);
      Interlocked.Exchange(ref olharEm, agora);
      Interlocked.Increment(ref olharN);
      if (!Conduzir) return;

      int cx = Math.Max(0, Math.Min(largura - 1, (int)Math.Round(fx)));
      int cy = Math.Max(0, Math.Min(altura - 1, (int)Math.Round(fy)));
      if (!temPosto || cx != posto.X || cy != posto.Y) {
        SetCursorPos(cx, cy);
        GetCursorPos(out posto);
        temPosto = true;
        Interlocked.Increment(ref movimentos);
      }
    } catch (Exception) { }
  }

  static string Esc(string s) {
    var sb = new StringBuilder();
    foreach (char ch in s) {
      if (ch == '"' || ch == '\\') sb.Append('\\').Append(ch);
      else if (ch < ' ') sb.Append(' ');
      else sb.Append(ch);
    }
    return sb.ToString();
  }

  static string Estado() {
    long agora = relogio.ElapsedMilliseconds;
    string aparelho = "?", presenca = "?", perfil = "";
    try { var v = obsAparelho.CurrentValue; if (v.IsValid) aparelho = v.Value.ToString(); } catch (Exception) { }
    try { var v = obsPresenca.CurrentValue; if (v.IsValid) presenca = v.Value.ToString(); } catch (Exception) { }
    try { var v = obsPerfil.CurrentValue; if (v.IsValid && v.Value != null) perfil = v.Value; } catch (Exception) { }
    bool olhando = agora - Interlocked.Read(ref ultimaNaTela) <= FRESCO_MS;
    bool cedendo = agora < cedeAte || ParadoMs() < CedeMs();
    // Ponto do olhar (px da tela, ja suavizado) enquanto for recente; senao null.
    string ponto = "null";
    if (olhando && agora - Interlocked.Read(ref olharEm) <= FRESCO_MS)
      ponto = "{\"x\":" + olharX + ",\"y\":" + olharY + ",\"n\":" + Interlocked.Read(ref olharN) +
        ",\"w\":" + largura + ",\"h\":" + altura + "}";
    return "{\"aparelho\":\"" + aparelho + "\",\"presenca\":\"" + presenca + "\",\"olhando\":" + (olhando ? "true" : "false") +
      ",\"cedendo\":" + (cedendo ? "true" : "false") + ",\"conduz\":" + (Conduzir ? "true" : "false") +
      ",\"perfil\":\"" + Esc(perfil) + "\",\"ponto\":" + ponto + "}";
  }

  static void Escutar() {
    while (rodando) {
      TcpClient cliente = null;
      try { cliente = escuta.AcceptTcpClient(); }
      catch (Exception) { if (!rodando) break; Thread.Sleep(200); continue; }
      var t = new Thread(Atender); t.IsBackground = true; t.Start(cliente);
    }
  }

  static void Escrever(NetworkStream s, string texto) {
    byte[] b = Encoding.UTF8.GetBytes(texto);
    s.Write(b, 0, b.Length);
    s.Flush();
  }

  static void Atender(object o) {
    using (var cliente = (TcpClient)o) {
      try {
        cliente.NoDelay = true; cliente.ReceiveTimeout = 3000; cliente.SendTimeout = 3000;
        var s = cliente.GetStream();
        var buf = new byte[4096]; int n = 0; string pedido = "";
        while (n < buf.Length) {
          int r = s.Read(buf, n, buf.Length - n);
          if (r <= 0) break;
          n += r;
          pedido = Encoding.ASCII.GetString(buf, 0, n);
          if (pedido.IndexOf("\r\n\r\n") >= 0) break;
        }
        const string cors = "Access-Control-Allow-Origin: *\r\nAccess-Control-Allow-Private-Network: true\r\nCache-Control: no-store\r\n";
        if (pedido.StartsWith("OPTIONS ")) {
          Escrever(s, "HTTP/1.1 204 No Content\r\n" + cors + "Access-Control-Allow-Methods: GET\r\nAccess-Control-Allow-Headers: *\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
        } else if (pedido.StartsWith("GET /eventos")) {
          Escrever(s, "HTTP/1.1 200 OK\r\nContent-Type: text/event-stream; charset=utf-8\r\n" + cors + "Connection: keep-alive\r\n\r\nretry: 2000\n\n");
          // A cada 15 ms confere o estado e manda quando muda (o olhar chega ~33 vezes por
          // segundo, entao cada ponto novo sai logo); sem mudanca, repete a cada 0,5 s.
          string ultimo = null; long enviadoEm = 0;
          while (rodando) {
            string e = Estado(); long agora = relogio.ElapsedMilliseconds;
            if (e != ultimo || agora - enviadoEm >= 500) { Escrever(s, "data: " + e + "\n\n"); ultimo = e; enviadoEm = agora; }
            Thread.Sleep(15);
          }
        } else if (PermitirSimular && pedido.StartsWith("GET /simular?")) {
          // So para teste (ponte aberta com -PermitirSimular): /simular?x=400&y=300
          double x = double.NaN, y = double.NaN;
          string q = pedido.Substring(13); int fim = q.IndexOf(' '); if (fim >= 0) q = q.Substring(0, fim);
          foreach (string par in q.Split('&')) {
            string[] kv = par.Split('=');
            if (kv.Length != 2) continue;
            double v;
            if (!double.TryParse(kv[1], System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out v)) continue;
            if (kv[0] == "x") x = v; else if (kv[0] == "y") y = v;
          }
          byte[] corpo = Encoding.UTF8.GetBytes(Simular(x, y));
          Escrever(s, "HTTP/1.1 200 OK\r\nContent-Type: text/plain; charset=utf-8\r\n" + cors + "Content-Length: " + corpo.Length + "\r\nConnection: close\r\n\r\n");
          s.Write(corpo, 0, corpo.Length); s.Flush();
        } else if (pedido.StartsWith("GET /estado")) {
          byte[] corpo = Encoding.UTF8.GetBytes(Estado());
          Escrever(s, "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\n" + cors + "Content-Length: " + corpo.Length + "\r\nConnection: close\r\n\r\n");
          s.Write(corpo, 0, corpo.Length); s.Flush();
        } else {
          Escrever(s, "HTTP/1.1 404 Not Found\r\n" + cors + "Content-Length: 0\r\nConnection: close\r\n\r\n");
        }
      } catch (Exception) { }
    }
  }
}
'@

try {
  Add-Type -TypeDefinition $codigo -ReferencedAssemblies @("$tobii\Tobii.Interaction.Net.dll", "$tobii\Tobii.Interaction.Model.dll", 'System.Core', 'System')
  if ($SemCursor) { [PonteOlhar]::Conduzir = $false }
  if ($PermitirSimular) { [PonteOlhar]::PermitirSimular = $true }
  [PonteOlhar]::PidApp = $PidApp
  Write-Registro ([PonteOlhar]::Iniciar($Porta))
} catch {
  Write-Registro ("Falha ao iniciar a ponte: " + $_.Exception.Message)
  exit 3
}

try {
  if ($Simular) {
    'Fixando perto de (400,300):'
    [PonteOlhar]::Simular(400, 300)
    foreach ($i in 1..12) { Start-Sleep -Milliseconds 33; $r = [PonteOlhar]::Simular(400 + (($i * 7) % 15), 300 + (($i * 5) % 11)) }
    $r
    'Um ponto isolado longe (nao deve mover):'
    [PonteOlhar]::Simular(1500, 800)
    'Segundo ponto perto dele (agora deve saltar):'
    Start-Sleep -Milliseconds 33
    [PonteOlhar]::Simular(1506, 806)
    'Olhar fora da tela (nao deve mover):'
    Start-Sleep -Milliseconds 33
    [PonteOlhar]::Simular(3000, 3000)
  } elseif ($Teste) {
    for ($i = 0; $i -lt $Teste; $i++) { Start-Sleep -Seconds 1; [PonteOlhar]::Resumo() }
  } else {
    $semJanela = 0
    while ($true) {
      Start-Sleep -Seconds 2
      $aviso = [PonteOlhar]::Cuidar()
      if ($aviso) { Write-Registro $aviso }
      if ($PidApp) {
        $app = Get-Process -Id $PidApp -ErrorAction SilentlyContinue
        if ($app -and $app.MainWindowHandle -ne [IntPtr]::Zero) { $semJanela = 0 } else { $semJanela++ }
        if (-not $app -or $semJanela -ge 5) {
          # O Edge pode ter passado a janela para outro processo do mesmo perfil.
          $outro = Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" -ErrorAction SilentlyContinue |
            Where-Object { $_.CommandLine -match $padraoPerfil -and $_.CommandLine -notmatch '--type=' } |
            ForEach-Object { Get-Process -Id $_.ProcessId -ErrorAction SilentlyContinue } |
            Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero } | Select-Object -First 1
          if (-not $outro) { break }
          $PidApp = $outro.Id
          [PonteOlhar]::PidApp = $PidApp
          $semJanela = 0
        }
      }
    }
  }
} finally {
  [PonteOlhar]::Parar()
  Write-Registro 'Ponte encerrada.'
  try { $mutex.ReleaseMutex() } catch { }
}
