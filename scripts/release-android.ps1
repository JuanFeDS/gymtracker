# Genera y firma el paquete para Play Store. La contraseña de la llave la pide jarsigner; no se guarda.
$ErrorActionPreference = 'Stop'
$repo = Split-Path $PSScriptRoot -Parent
$keystore = Join-Path $HOME '.android\root-upload.jks'
if (-not (Test-Path $keystore)) { throw "No existe la llave de firma: $keystore" }

$env:JAVA_HOME = (Get-ChildItem 'C:\Program Files\Eclipse Adoptium' -Filter 'jdk-21*' | Select-Object -Last 1).FullName
$env:ANDROID_HOME = Join-Path $env:LOCALAPPDATA 'Android\Sdk'
# Play exige un número de versión mayor en cada subida.
$versionCode = git -C $repo rev-list --count HEAD

# Nombra la versión en Sentry para saber de cuál viene cada error.
$env:VITE_SENTRY_RELEASE = git -C $repo rev-parse HEAD

# Proyecto de producción. Ambos valores son públicos (van en la web) y mandan sobre el .env, que puede estar desactualizado.
$supabaseHost = 'iivsnzvmfpgfvumelxns.supabase.co'
$env:VITE_SUPABASE_URL = "https://$supabaseHost"
$env:VITE_SUPABASE_ANON_KEY = 'sb_publishable_ccWcMoNb04nQjBwnR5mHZw_3VsIIiFk'

Push-Location $repo
try {
    npx tsc -b
    if ($LASTEXITCODE) { throw 'Falló la comprobación de tipos.' }
    npx vite build --mode app
    if ($LASTEXITCODE) { throw 'Falló la compilación web.' }

    # Sin mapas, los errores de Android llegan ilegibles a Sentry. Si la subida falla, el paquete sale igual.
    $sentry = Join-Path $HOME '.local\bin\sentry.exe'
    if (Test-Path $sentry) {
        & $sentry sourcemap upload the-scientist/root dist --release $env:VITE_SENTRY_RELEASE
        if ($LASTEXITCODE) { Write-Warning 'No se subieron los mapas a Sentry.' }
    }
    else { Write-Warning 'Sin la herramienta de Sentry: no se subieron los mapas.' }
    Get-ChildItem dist -Recurse -Filter *.map | Remove-Item

    npx cap sync android
    if ($LASTEXITCODE) { throw 'Falló la copia a Android.' }
    $hosts = Select-String -Path 'dist\assets\*.js' -Pattern '[a-z]{20}\.supabase\.co' -AllMatches | ForEach-Object { $_.Matches.Value } | Sort-Object -Unique
    if ("$hosts" -ne $supabaseHost) { throw "El paquete apunta a '$hosts' en vez de '$supabaseHost'." }
    Set-Location android
    .\gradlew.bat bundleRelease "-PversionCode=$versionCode" --console=plain -q
    if ($LASTEXITCODE) { throw 'Falló la compilación Android.' }
    $output = Join-Path $repo 'android\app\build\outputs\bundle\release'
    $signed = Join-Path $output "root-$versionCode.aab"
    & "$env:JAVA_HOME\bin\jarsigner.exe" -sigalg SHA256withRSA -digestalg SHA-256 -keystore $keystore -signedjar $signed (Join-Path $output 'app-release.aab') root
    if ($LASTEXITCODE) { throw 'No se pudo firmar el paquete.' }
    Write-Host "Paquete listo: $signed"
}
finally { Pop-Location }
