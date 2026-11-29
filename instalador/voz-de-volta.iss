; Instalador do Voz de Volta (Inno Setup 6).
; Nao compile este arquivo direto: use instalador\montar.ps1, que passa a versao e a pasta de origem.
; Este arquivo e UTF-8 COM BOM (o Inno Setup precisa disso para os acentos das mensagens).
;
; O que ele faz:
;  - instala so para o usuario, sem pedir administrador, em %LOCALAPPDATA%\Programs\Voz de Volta;
;  - cria atalhos na Area de Trabalho e no menu Iniciar, com a logo;
;  - aparece em "Aplicativos instalados", com desinstalador;
;  - numa atualizacao ou desinstalacao, NAO toca em pessoal\ (perfil de quem usa) nem em
;    %LOCALAPPDATA%\VozDeVolta (ajustes, frases, chave da voz e audios guardados);
;  - confere o Edge, a voz do Windows em portugues e o Tobii Experience, e avisa o que faltar.

#ifndef Versao
  #error Use instalador\montar.ps1 (falta a versao).
#endif
#ifndef Origem
  #error Use instalador\montar.ps1 (falta a pasta de origem).
#endif
#ifndef Saida
  #define Saida "saida"
#endif

#define Abrir '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File ""{app}\abrir-voz-de-volta.ps1""'

[Setup]
; O AppId nunca muda: e por ele que o Windows sabe que uma versao nova atualiza a antiga.
AppId={{AF8AA9A2-AEF4-4188-905B-6A26C2EE1EC9}
AppName=Voz de Volta
AppVersion={#Versao}
AppVerName=Voz de Volta {#Versao}
AppPublisher=Zeliane
VersionInfoVersion={#Versao}
SourceDir={#Origem}
OutputDir={#Saida}
OutputBaseFilename=VozDeVolta-Instalador
SetupIconFile=marca\voz-de-volta.ico
UninstallDisplayIcon={app}\marca\voz-de-volta.ico
UninstallDisplayName=Voz de Volta
DefaultDirName={localappdata}\Programs\Voz de Volta
PrivilegesRequired=lowest
; Modo de 64 bits: assim o atalho e a abertura no fim usam o PowerShell de 64 bits,
; o mesmo do atalho feito por criar-atalho.ps1 (a ponte do olhar carrega a biblioteca da Tobii).
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
DisableDirPage=yes
DisableProgramGroupPage=yes
ShowLanguageDialog=no
CloseApplications=no
WizardStyle=modern
Compression=lzma2
SolidCompression=yes

[Languages]
Name: "ptbr"; MessagesFile: "compiler:Languages\BrazilianPortuguese.isl"

[Files]
; Lista fechada, de proposito: so entra o que esta escrito aqui. A pasta pessoal\ nunca entra.
Source: "index.html"; DestDir: "{app}"; Flags: ignoreversion
Source: "LICENSE"; DestDir: "{app}"; Flags: ignoreversion
Source: "README.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "abrir-voz-de-volta.ps1"; DestDir: "{app}"; Flags: ignoreversion
Source: "olhar-ponte.ps1"; DestDir: "{app}"; Flags: ignoreversion
Source: "criar-atalho.ps1"; DestDir: "{app}"; Flags: ignoreversion
Source: "css\*"; DestDir: "{app}\css"; Flags: ignoreversion recursesubdirs
Source: "js\*"; DestDir: "{app}\js"; Flags: ignoreversion recursesubdirs
Source: "exemplo-pessoal\*"; DestDir: "{app}\exemplo-pessoal"; Flags: ignoreversion recursesubdirs
Source: "ferramentas\gerar-palavras.ps1"; DestDir: "{app}\ferramentas"; Flags: ignoreversion
Source: "ferramentas\palavras-gerais.txt"; DestDir: "{app}\ferramentas"; Flags: ignoreversion
Source: "marca\voz-de-volta.ico"; DestDir: "{app}\marca"; Flags: ignoreversion
Source: "marca\voz-de-volta-icone.svg"; DestDir: "{app}\marca"; Flags: ignoreversion

[Tasks]
; Ja vem marcado. Existe para dar para desmarcar: se a Area de Trabalho fica no OneDrive,
; o atalho e copiado para os outros computadores da mesma conta, onde ele nao funciona.
; Nos testes, instale com /MERGETASKS="!atalhodesktop" para nao mexer na Area de Trabalho.
Name: "atalhodesktop"; Description: "Criar um atalho na Área de Trabalho"

[Icons]
Name: "{autoprograms}\Voz de Volta"; Filename: "{sys}\WindowsPowerShell\v1.0\powershell.exe"; Parameters: "{#Abrir}"; WorkingDir: "{app}"; IconFilename: "{app}\marca\voz-de-volta.ico"; Comment: "Voz de Volta: comunicação com a própria voz"
Name: "{autodesktop}\Voz de Volta"; Filename: "{sys}\WindowsPowerShell\v1.0\powershell.exe"; Parameters: "{#Abrir}"; WorkingDir: "{app}"; IconFilename: "{app}\marca\voz-de-volta.ico"; Comment: "Voz de Volta: comunicação com a própria voz"; Tasks: atalhodesktop

[Run]
Filename: "{sys}\WindowsPowerShell\v1.0\powershell.exe"; Parameters: "{#Abrir}"; WorkingDir: "{app}"; Description: "Abrir o Voz de Volta agora"; Flags: postinstall nowait skipifsilent runhidden

[Code]
var
  PaginaConferencia: TOutputMsgWizardPage;
  FaltaAlgo: Boolean;

function TemEdge(): Boolean;
begin
  Result := FileExists(ExpandConstant('{commonpf32}\Microsoft\Edge\Application\msedge.exe'));
  if (not Result) and IsWin64 then
    Result := FileExists(ExpandConstant('{commonpf64}\Microsoft\Edge\Application\msedge.exe'));
end;

// Procura uma voz em portugues do Brasil entre as vozes instaladas no Windows.
function TemVozEm(Chave: String): Boolean;
var
  Nomes: TArrayOfString;
  I: Integer;
  Nome: String;
begin
  Result := False;
  if RegGetSubkeyNames(HKLM, Chave, Nomes) then
    for I := 0 to GetArrayLength(Nomes) - 1 do
    begin
      Nome := Uppercase(Nomes[I]);
      StringChangeEx(Nome, '-', '', True);
      if Pos('PTBR', Nome) > 0 then
        Result := True;
    end;
end;

function TemVozPortugues(): Boolean;
begin
  Result := TemVozEm('SOFTWARE\Microsoft\Speech_OneCore\Voices\Tokens') or
            TemVozEm('SOFTWARE\Microsoft\Speech\Voices\Tokens');
end;

function TemTobii(): Boolean;
begin
  Result := IsWin64 and FileExists(ExpandConstant('{commonpf64}\Tobii\Tobii EyeX\Tobii.Interaction.Net.dll'));
end;

procedure InitializeWizard();
var
  Texto: String;
begin
  Texto := '';
  FaltaAlgo := False;

  if TemEdge() then
    Texto := Texto + 'Microsoft Edge: encontrado.' + #13#10#13#10
  else
  begin
    FaltaAlgo := True;
    Texto := Texto + 'Microsoft Edge: NÃO ENCONTRADO.' + #13#10 +
      'O Voz de Volta abre dentro do Edge. Sem ele, o app não abre. Instale o Edge pelo site microsoft.com/edge e abra o Voz de Volta de novo.' + #13#10#13#10;
  end;

  if TemVozPortugues() then
    Texto := Texto + 'Voz do Windows em português: encontrada.' + #13#10#13#10
  else
  begin
    FaltaAlgo := True;
    Texto := Texto + 'Voz do Windows em português: NÃO ENCONTRADA.' + #13#10 +
      'Ela é a voz reserva, usada quando não há internet ou a voz da pessoa ainda não foi configurada. Para instalar: Configurações do Windows > Hora e idioma > Fala > Adicionar vozes > Português (Brasil).' + #13#10#13#10;
  end;

  if TemTobii() then
    Texto := Texto + 'Tobii Experience (rastreador de olhos): encontrado.'
  else
  begin
    FaltaAlgo := True;
    Texto := Texto + 'Tobii Experience (rastreador de olhos): não encontrado.' + #13#10 +
      'Isso só importa para quem usa o rastreador de olhos da Tobii. Com mouse, toque ou mouse de cabeça, o Voz de Volta funciona sem ele.';
  end;

  PaginaConferencia := CreateOutputMsgPage(wpInfoAfter,
    'Conferência deste computador',
    'O app já está instalado. Veja o que ele usa e o que encontrei aqui.',
    Texto);
end;

// A pagina de conferencia so aparece quando falta alguma coisa.
function ShouldSkipPage(PageID: Integer): Boolean;
begin
  Result := (PageID = PaginaConferencia.ID) and (not FaltaAlgo);
end;

// Ao desinstalar, os dados de quem usa ficam. Avisa onde estao, para a pessoa decidir.
procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
begin
  if (CurUninstallStep = usPostUninstall) and (not UninstallSilent) then
    MsgBox('O Voz de Volta foi removido.' + #13#10#13#10 +
      'Os ajustes, as frases, a chave da voz e os áudios guardados NÃO foram apagados. Eles continuam em:' + #13#10 +
      ExpandConstant('{localappdata}\VozDeVolta') + #13#10#13#10 +
      'Se houver um perfil pessoal, ele também continua em:' + #13#10 +
      ExpandConstant('{app}\pessoal') + #13#10#13#10 +
      'Se você instalar de novo, tudo volta como estava. Para remover tudo de vez, apague essas duas pastas.',
      mbInformation, MB_OK);
end;
