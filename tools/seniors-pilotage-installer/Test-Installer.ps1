param(
    [Parameter(Mandatory = $true)][string]$Installer,
    [Parameter(Mandatory = $true)][string]$PayloadDirectory,
    [Parameter(Mandatory = $true)][string]$WorkDirectory
)

$ErrorActionPreference = 'Stop'
$registration = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\VHR-Seniors-Centre-Pilotage'
$desktop = Join-Path ([Environment]::GetFolderPath('Desktop')) 'VHR Seniors - Centre de pilotage.lnk'
$menu = Join-Path ([Environment]::GetFolderPath('Programs')) 'VHR Seniors - Centre de pilotage'
foreach ($file in @($registration, $desktop, $menu, $WorkDirectory)) {
    if (Test-Path -LiteralPath $file) { throw "Le test refuse d ecraser un emplacement existant : $file" }
}
$net = (Get-ItemProperty -LiteralPath 'HKLM:\SOFTWARE\Microsoft\NET Framework Setup\NDP\v4\Full' -Name Release).Release
if ($net -lt 528040) { throw 'Le test exige .NET Framework 4.8 deja present et n installe aucun prerequis systeme.' }
$webView = @(
    'HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}',
    'HKCU:\Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}'
) | Where-Object { Test-Path -LiteralPath $_ } | ForEach-Object { (Get-ItemProperty -LiteralPath $_ -Name pv).pv }
if (-not ($webView | Where-Object { [version]$_ -gt [version]'0.0.0.0' })) {
    throw 'Le test exige WebView2 deja present et n installe aucun prerequis systeme.'
}
New-Item -ItemType Directory -Path $WorkDirectory | Out-Null
$work = (Resolve-Path -LiteralPath $WorkDirectory).Path
$install = Join-Path $work 'Application avec espaces'
$data = Join-Path $work 'Donnees-isolees'
New-Item -ItemType Directory -Path $data | Out-Null
$runtime = $null

function Assert-True([bool]$Condition, [string]$Message) {
    if (-not $Condition) { throw $Message }
}
function Snapshot([string]$Directory) {
    $hashes = @{}
    if (Test-Path -LiteralPath $Directory) {
        foreach ($file in Get-ChildItem -LiteralPath $Directory -File -Recurse) {
            $hashes[$file.FullName] = (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash
        }
    }
    return $hashes
}
function Assert-Snapshot($Hashes) {
    foreach ($file in $Hashes.Keys) {
        Assert-True (Test-Path -LiteralPath $file) 'Un fichier de donnees a disparu.'
        Assert-True ((Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash -eq $Hashes[$file]) 'Un fichier de donnees a change.'
    }
}
function Run-Setup {
    $process = Start-Process -FilePath $Installer -ArgumentList @('/S', "/D=$install") -Wait -PassThru
    return $process.ExitCode
}
function Stop-TestRuntime {
    if ($script:runtime -and -not $script:runtime.HasExited) {
        Stop-Process -Id $script:runtime.Id -Force
        $script:runtime.WaitForExit()
    }
}
function Uninstall-Test {
    $uninstaller = Join-Path $install 'Desinstaller.exe'
    if (Test-Path -LiteralPath $uninstaller) {
        $process = Start-Process -FilePath $uninstaller -ArgumentList '/S' -Wait -PassThru
        Assert-True ($process.ExitCode -eq 0) "Desinstallation echouee : $($process.ExitCode)"
    }
}

$existing = @{}
$profile = Join-Path $env:LOCALAPPDATA 'VHR Seniors Officiel\Pilotage'
if (Test-Path -LiteralPath $profile) {
    foreach ($file in Get-ChildItem -LiteralPath $profile -File -Filter '*.json') {
        $existing[$file.FullName] = (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash
    }
    $security = Snapshot (Join-Path $profile 'securite')
    foreach ($file in $security.Keys) { $existing[$file] = $security[$file] }
}

try {
    Assert-True ((Run-Setup) -eq 0) 'Installation initiale echouee.'
    $files = Get-ChildItem -LiteralPath $PayloadDirectory -File -Recurse
    foreach ($file in $files) {
        $relative = $file.FullName.Substring($PayloadDirectory.TrimEnd('\').Length + 1)
        $installed = Join-Path $install $relative
        Assert-True (Test-Path -LiteralPath $installed) "Composant absent : $relative"
        Assert-True ((Get-FileHash -LiteralPath $installed -Algorithm SHA256).Hash -eq
            (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash) "Composant different : $relative"
    }
    Assert-True (-not (Test-Path -LiteralPath (Join-Path $install 'Jouer'))) 'Le jeu Windows ne doit pas etre installe.'
    Assert-True (-not (Test-Path -LiteralPath (Join-Path $install 'Quest'))) 'Aucun APK Quest ne doit etre installe.'
    $entry = Get-ItemProperty -LiteralPath $registration
    Assert-True ($entry.InstallLocation -eq $install -and $entry.Publisher -eq 'VHR Dashboard') 'Enregistrement Windows incorrect.'
    $shell = New-Object -ComObject WScript.Shell
    foreach ($shortcut in @($desktop, (Join-Path $menu 'Centre de pilotage.lnk'))) {
        Assert-True (Test-Path -LiteralPath $shortcut) 'Raccourci absent.'
        $link = $shell.CreateShortcut($shortcut)
        Assert-True ($link.TargetPath -eq (Join-Path $install 'VHR Seniors Pilotage.exe')) 'Cible du raccourci incorrecte.'
        Assert-True ($link.IconLocation -like '*VHR-Seniors-logo.ico*') 'Logo officiel absent du raccourci.'
    }
    'INSTALLATION=PASS'
    'PAYLOAD_FILES_VERIFIED=' + $files.Count
    'SHORTCUTS_AND_UNINSTALL_REGISTRATION=PASS'

    $listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, 0)
    $listener.Start()
    $port = $listener.LocalEndpoint.Port
    $listener.Stop()
    $env:VHR_SENIORS_PORT = [string]$port
    $env:VHR_SENIORS_TLS_PORT = '0'
    $env:VHR_SENIORS_LOOPBACK_ONLY = '1'
    $env:VHR_SENIORS_STATE_FILE = Join-Path $data 'sessions.json'
    $env:VHR_SENIORS_SECURITY_DIR = Join-Path $data 'securite'
    [System.IO.File]::WriteAllText($env:VHR_SENIORS_STATE_FILE, '{"sessions":[],"assignments":[]}', (New-Object System.Text.UTF8Encoding($false)))
    $runtime = Start-Process -FilePath (Join-Path $install 'Pilotage\vendor\node.exe') `
        -ArgumentList ('"' + (Join-Path $install 'Pilotage\server.js') + '"') `
        -WorkingDirectory (Join-Path $install 'Pilotage') -WindowStyle Hidden -PassThru `
        -RedirectStandardOutput (Join-Path $work 'runtime.stdout.log') `
        -RedirectStandardError (Join-Path $work 'runtime.stderr.log')
    $health = $null
    $lastError = ''
    for ($attempt = 0; $attempt -lt 80 -and -not $runtime.HasExited; $attempt++) {
        try { $health = Invoke-RestMethod -Uri "http://127.0.0.1:$port/health" -TimeoutSec 2; break }
        catch [System.Net.WebException] { $lastError = $_.Exception.Message; Start-Sleep -Milliseconds 250 }
    }
    Assert-True ($null -ne $health) "Serveur local non disponible : $lastError"
    Assert-True ($health.service -eq 'vhr-seniors' -and $health.edition -eq 'official' -and $health.release -eq '1.9.17') 'Le serveur demarre ne correspond pas au paquet officiel.'
    $page = Invoke-WebRequest -Uri "http://127.0.0.1:$port/" -UseBasicParsing
    Assert-True ($page.StatusCode -eq 200 -and $page.Content -match 'VHR Seniors') 'Interface locale indisponible.'
    'OFFICIAL_LOCAL_SERVER_AND_UI=PASS'
    'LOCAL_SERVER_RELEASE=' + $health.release

    Assert-True ((Run-Setup) -ne 0) 'Une mise a jour silencieuse ne doit pas arreter une seance active sans accord.'
    Assert-True (-not $runtime.HasExited) 'La mise a jour a arrete le processus sans accord.'
    'RUNNING_SESSION_NOT_TERMINATED_SILENTLY=PASS'
    Stop-TestRuntime
    $preserved = Snapshot $data
    $personal = Join-Path $install 'Fichier-personnel-temoin.txt'
    [System.IO.File]::WriteAllText($personal, 'Synthetic preservation fixture; no personal data.')
    Assert-True ((Run-Setup) -eq 0) 'Reinstallation dans le meme dossier echouee.'
    Assert-Snapshot $preserved
    Assert-True (Test-Path -LiteralPath $personal) 'La mise a jour a supprime un fichier personnel.'
    'UPDATE_PRESERVES_DATA=PASS'

    Uninstall-Test
    Assert-Snapshot $preserved
    Assert-Snapshot $existing
    Assert-True (-not (Test-Path -LiteralPath $registration)) 'Entree de desinstallation non supprimee.'
    Assert-True (-not (Test-Path -LiteralPath $desktop)) 'Raccourci du bureau non supprime.'
    Assert-True (-not (Test-Path -LiteralPath $menu)) 'Dossier du menu Demarrer non supprime.'
    $remaining = @(Get-ChildItem -LiteralPath $install -File -Recurse)
    Assert-True ($remaining.Count -eq 1 -and $remaining[0].FullName -eq $personal) 'Des composants subsistent apres la desinstallation.'
    'UNINSTALL_PRESERVES_DATA_AND_PERSONAL_FILES=PASS'
    'EXISTING_STATE_FILES_UNCHANGED=' + $existing.Count

    Remove-Item -LiteralPath $personal
    Remove-Item -LiteralPath $install
    Remove-Item -LiteralPath $data -Recurse
    Remove-Item -LiteralPath (Join-Path $work 'runtime.stdout.log')
    Remove-Item -LiteralPath (Join-Path $work 'runtime.stderr.log')
    Remove-Item -LiteralPath $work
    'TEST_CLEANUP=PASS'
}
finally {
    Stop-TestRuntime
    if (Test-Path -LiteralPath $registration) { Uninstall-Test }
}
