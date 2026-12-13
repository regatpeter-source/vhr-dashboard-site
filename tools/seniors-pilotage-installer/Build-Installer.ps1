param(
    [Parameter(Mandatory = $true)][string]$SourceDirectory,
    [Parameter(Mandatory = $true)][string]$LogoPath,
    [Parameter(Mandatory = $true)][string]$PrerequisitesDirectory,
    [Parameter(Mandatory = $true)][string]$OutputDirectory,
    [string]$MakeNsis = "$env:LOCALAPPDATA\electron-builder\Cache\nsis\nsis-3.0.4.1\makensis.exe"
)

$ErrorActionPreference = 'Stop'
$source = (Resolve-Path -LiteralPath $SourceDirectory).Path
$release = Get-Content -LiteralPath (Join-Path $source 'release.json') -Raw | ConvertFrom-Json
if ($release.edition -ne 'OFFICIEL' -or $release.version -notmatch '^\d+\.\d+\.\d+$') {
    throw 'Un paquet commercial OFFICIEL avec une version valide est requis.'
}
if (-not (Test-Path -LiteralPath (Join-Path $source 'Pilotage\edition-officielle.txt'))) {
    throw 'Le marqueur de l edition officielle est absent.'
}

$prerequisites = @(
    (Join-Path $PrerequisitesDirectory 'MicrosoftEdgeWebView2RuntimeInstallerX64.exe'),
    (Join-Path $PrerequisitesDirectory 'ndp48-x86-x64-allos-enu.exe')
)
foreach ($file in $prerequisites) {
    $signature = Get-AuthenticodeSignature -LiteralPath $file
    if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.GetNameInfo('SimpleName', $false) -ne 'Microsoft Corporation') {
        throw "Signature Microsoft invalide : $file"
    }
}

New-Item -ItemType Directory -Force -Path $OutputDirectory | Out-Null
$output = (Resolve-Path -LiteralPath $OutputDirectory).Path
$stage = Join-Path $output 'Payload'
if (Test-Path -LiteralPath $stage) {
    throw "Le staging existe deja : $stage. Recompiler avec le fichier Compile-Arguments.json ou choisir un nouveau dossier de sortie."
}
New-Item -ItemType Directory -Path $stage | Out-Null

$rootFiles = @(
    'VHR Seniors Pilotage.exe', 'VHR Seniors Pilotage.exe.config',
    'Microsoft.Web.WebView2.Core.dll', 'Microsoft.Web.WebView2.WinForms.dll',
    'WebView2Loader.dll', 'VHR-Seniors-jaquette.ico', 'VHR-Seniors-jaquette.jpg',
    'VHR-Seniors-raccourci.ico', 'release.json'
)
$copied = @()
foreach ($name in $rootFiles) {
    $copied += Get-Item -LiteralPath (Join-Path $source $name)
}
foreach ($directory in @('Pilotage', 'Licences')) {
    $copied += Get-ChildItem -LiteralPath (Join-Path $source $directory) -File -Recurse
}
$sourceHashes = @()
foreach ($file in $copied) {
    $relative = $file.FullName.Substring($source.Length + 1)
    if ($relative -match '(^|\\)(\.env[^\\]*|DoNotShip|tests?|__tests__|sessions\.json|headset-pairings\.json|security\.json)(\\|$)' -or
        $relative -match '\.(apk|pfx|p12|pem|key|keystore|pdb|cs|csproj|log)$') {
        throw "Fichier interdit dans le paquet : $relative"
    }
    $destination = Join-Path $stage $relative
    New-Item -ItemType Directory -Force -Path (Split-Path -Parent $destination) | Out-Null
    $before = (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash
    Copy-Item -LiteralPath $file.FullName -Destination $destination
    if ((Get-FileHash -LiteralPath $destination -Algorithm SHA256).Hash -ne $before) {
        throw "La copie differe de l original : $relative"
    }
    $sourceHashes += [pscustomobject]@{ File = $relative; SHA256 = $before }
}

Add-Type -AssemblyName System.Drawing
$logo = [System.Drawing.Image]::FromFile((Resolve-Path -LiteralPath $LogoPath).Path)
try {
    if ($logo.Width -ne 256 -or $logo.Height -ne 256) { throw 'Le logo officiel 256 x 256 est requis.' }
    $iconPath = Join-Path $stage 'VHR-Seniors-logo.ico'
    $bitmap = New-Object System.Drawing.Bitmap(256, 256)
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    try {
        $graphics.DrawImageUnscaled($logo, 0, 0)
        $handle = $bitmap.GetHicon()
        $icon = [System.Drawing.Icon]::FromHandle($handle)
        $stream = [System.IO.File]::Create($iconPath)
        try { $icon.Save($stream) } finally { $stream.Dispose(); $icon.Dispose() }
        Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public static class IconResources { [DllImport("user32.dll")] public static extern bool DestroyIcon(IntPtr icon); }'
        [IconResources]::DestroyIcon($handle) | Out-Null
    } finally { $graphics.Dispose(); $bitmap.Dispose() }
    $header = New-Object System.Drawing.Bitmap(150, 57, ([System.Drawing.Imaging.PixelFormat]::Format24bppRgb))
    $graphics = [System.Drawing.Graphics]::FromImage($header)
    try {
        $graphics.Clear([System.Drawing.Color]::White)
        $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $graphics.DrawImage($logo, 100, 3, 50, 50)
        $header.Save((Join-Path $output 'Header.bmp'), [System.Drawing.Imaging.ImageFormat]::Bmp)
    } finally { $graphics.Dispose(); $header.Dispose() }
} finally { $logo.Dispose() }

$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
& $compiler /nologo /target:exe /platform:x64 /optimize+ /r:System.Management.dll "/win32icon:$iconPath" "/out:$(Join-Path $stage 'Maintenance-Pilotage.exe')" (Join-Path $PSScriptRoot 'Maintenance.cs')
if ($LASTEXITCODE -ne 0) { throw 'Echec de compilation de l auxiliaire de maintenance (aucune application recompilee).' }
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'Informations.txt') -Destination (Join-Path $stage 'Lire-moi-Centre-de-pilotage.txt')

$manifest = [ordered]@{
    Product = 'VHR Seniors - Centre de pilotage'
    Version = $release.version
    Edition = 'OFFICIEL'
    IncludesGame = $false
    IncludesQuestApk = $false
    OriginalFiles = $sourceHashes
}
$manifest | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $stage 'Payload-Manifest.json') -Encoding UTF8

function Escape-Nsis([string]$text) { return $text.Replace('$', '$$').Replace('"', '$\"') }
$install = New-Object System.Collections.Generic.List[string]
$uninstall = New-Object System.Collections.Generic.List[string]
$files = Get-ChildItem -LiteralPath $stage -File -Recurse | Sort-Object FullName
foreach ($file in $files) {
    $relative = $file.FullName.Substring($stage.Length + 1)
    $directory = Split-Path -Parent $relative
    if ($directory) { $install.Add(('SetOutPath "$INSTDIR\{0}"' -f (Escape-Nsis $directory))) }
    else { $install.Add('SetOutPath "$INSTDIR"') }
    $install.Add(('File "{0}"' -f (Escape-Nsis $file.FullName)))
    if ($relative -ne 'Maintenance-Pilotage.exe') {
        $uninstall.Add(('!insertmacro RemoveOwnedFile "{0}"' -f (Escape-Nsis $relative)))
    }
}
$directories = Get-ChildItem -LiteralPath $stage -Directory -Recurse | Sort-Object { $_.FullName.Length } -Descending
foreach ($directory in $directories) {
    $relative = $directory.FullName.Substring($stage.Length + 1)
    $uninstall.Add(('RMDir "$INSTDIR\{0}"' -f (Escape-Nsis $relative)))
}
$installFile = Join-Path $output 'Install-Files.nsh'
$uninstallFile = Join-Path $output 'Uninstall-Files.nsh'
$install | Set-Content -LiteralPath $installFile -Encoding UTF8
$uninstall | Set-Content -LiteralPath $uninstallFile -Encoding UTF8

$installer = Join-Path $output ("VHR-Seniors-Centre-Pilotage-Setup-{0}.exe" -f $release.version)
$arguments = @(
    '/INPUTCHARSET', 'UTF8', '/V3',
    "/DVERSION=$($release.version)", "/DPAYLOAD=$stage", "/DOUTPUT=$installer",
    "/DHEADER_BITMAP=$(Join-Path $output 'Header.bmp')",
    "/DINFORMATION=$(Join-Path $PSScriptRoot 'Informations.txt')",
    "/DDOTNET_RUNTIME=$($prerequisites[1])", "/DWEBVIEW_RUNTIME=$($prerequisites[0])",
    "/DINSTALL_FILES=$installFile", "/DUNINSTALL_FILES=$uninstallFile",
    (Join-Path $PSScriptRoot 'Pilotage.nsi')
)
@{ Compiler = $MakeNsis; Arguments = $arguments } | ConvertTo-Json -Depth 3 |
    Set-Content -LiteralPath (Join-Path $output 'Compile-Arguments.json') -Encoding UTF8
& $MakeNsis @arguments
if ($LASTEXITCODE -ne 0) { throw 'Echec de compilation NSIS.' }

foreach ($entry in $sourceHashes) {
    if ((Get-FileHash -LiteralPath (Join-Path $source $entry.File) -Algorithm SHA256).Hash -ne $entry.SHA256) {
        throw "La source a change pendant la preparation : $($entry.File)"
    }
}
$result = [ordered]@{
    Installer = $installer
    Bytes = (Get-Item -LiteralPath $installer).Length
    SHA256 = (Get-FileHash -LiteralPath $installer -Algorithm SHA256).Hash
    Authenticode = (Get-AuthenticodeSignature -LiteralPath $installer).Status.ToString()
    OriginalFilesPreserved = $sourceHashes.Count
    PayloadFiles = $files.Count
    MicrosoftPrerequisites = $prerequisites | ForEach-Object {
        @{ File = Split-Path -Leaf $_; SHA256 = (Get-FileHash -LiteralPath $_ -Algorithm SHA256).Hash; Authenticode = 'Valid' }
    }
}
$result | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $output 'Installer-Verification.json') -Encoding UTF8
$result | ConvertTo-Json -Depth 4
