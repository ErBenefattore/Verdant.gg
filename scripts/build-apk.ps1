param(
    [string]$JdkHome = "",
    [string]$SdkRoot = "$env:LOCALAPPDATA\Android\Sdk"
)

$ErrorActionPreference = "Stop"

$ProjectRoot = Split-Path -Parent $PSScriptRoot
$AndroidDir = Join-Path $ProjectRoot "android"
$BuildDir = Join-Path $AndroidDir "build"
$ResDir = Join-Path $AndroidDir "app\src\main\res"
$ManifestPath = Join-Path $AndroidDir "app\src\main\AndroidManifest.xml"
$JavaSrc = Join-Path $AndroidDir "app\src\main\java\gg\verdant\companion\MainActivity.java"
$ReleaseDir = Join-Path $ProjectRoot "release"
$OutApk = Join-Path $ReleaseDir "Verdant.gg-Companion.apk"

# Locate Android SDK platform & build-tools
$PlatformJar = Join-Path $SdkRoot "platforms\android-35\android.jar"
if (-not (Test-Path $PlatformJar)) {
    $firstPlatform = Get-ChildItem (Join-Path $SdkRoot "platforms") -Directory | Sort-Object Name -Descending | Select-Object -First 1
    $PlatformJar = Join-Path $firstPlatform.FullName "android.jar"
}
$BuildToolsDir = Join-Path $SdkRoot "build-tools\35.0.0"
if (-not (Test-Path $BuildToolsDir)) {
    $firstBt = Get-ChildItem (Join-Path $SdkRoot "build-tools") -Directory | Sort-Object Name -Descending | Select-Object -First 1
    $BuildToolsDir = $firstBt.FullName
}

if (-not (Test-Path $PlatformJar)) { throw "Android SDK android.jar not found under $SdkRoot" }
if (-not (Test-Path $BuildToolsDir)) { throw "Android SDK build-tools not found under $SdkRoot" }

# Configure JDK
if ($JdkHome -and (Test-Path (Join-Path $JdkHome "bin\javac.exe"))) {
    $env:JAVA_HOME = $JdkHome
    $env:PATH = "$(Join-Path $JdkHome 'bin');$env:PATH"
} elseif ($env:JAVA_HOME -and (Test-Path (Join-Path $env:JAVA_HOME "bin\javac.exe"))) {
    $env:PATH = "$(Join-Path $env:JAVA_HOME 'bin');$env:PATH"
}

$Javac = (Get-Command javac.exe -ErrorAction SilentlyContinue).Source
$Jar = (Get-Command jar.exe -ErrorAction SilentlyContinue).Source
$Keytool = (Get-Command keytool.exe -ErrorAction SilentlyContinue).Source
if (-not $Javac) { throw "javac.exe not found. Pass -JdkHome <path-to-jdk17+>" }

$Aapt2 = Join-Path $BuildToolsDir "aapt2.exe"
$D8 = Join-Path $BuildToolsDir "d8.bat"
$Zipalign = Join-Path $BuildToolsDir "zipalign.exe"
$Apksigner = Join-Path $BuildToolsDir "apksigner.bat"

Write-Host "Using Platform: $PlatformJar"
Write-Host "Using Build-Tools: $BuildToolsDir"
Write-Host "Using Javac: $Javac"

# Clean build directory
if (Test-Path $BuildDir) { Remove-Item -Recurse -Force $BuildDir }
New-Item -ItemType Directory -Force -Path (Join-Path $BuildDir "gen"), (Join-Path $BuildDir "classes"), (Join-Path $BuildDir "dex"), $ReleaseDir | Out-Null

# 1. Compile Android resources with aapt2
$ResZip = Join-Path $BuildDir "res.zip"
& $Aapt2 compile --dir $ResDir -o $ResZip
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile failed" }

# 2. Link resources & manifest into base APK + generate R.java
$UnalignedApk = Join-Path $BuildDir "unaligned.apk"
& $Aapt2 link -o $UnalignedApk -I $PlatformJar --manifest $ManifestPath --java (Join-Path $BuildDir "gen") $ResZip --auto-add-overlay
if ($LASTEXITCODE -ne 0) { throw "aapt2 link failed" }

# 3. Compile Java sources -> bytecode
$RJava = Join-Path $BuildDir "gen\gg\verdant\companion\R.java"
& $Javac --release 11 -classpath $PlatformJar -d (Join-Path $BuildDir "classes") $JavaSrc $RJava
if ($LASTEXITCODE -ne 0) { throw "javac compilation failed" }

# 4. Convert .class files -> Android DEX bytecode using d8
$ClassFiles = Get-ChildItem -Path (Join-Path $BuildDir "classes") -Recurse -Filter "*.class" | ForEach-Object { $_.FullName }
& $D8 --min-api 24 --lib $PlatformJar --output (Join-Path $BuildDir "dex") @ClassFiles
if ($LASTEXITCODE -ne 0) { throw "d8 dexing failed" }

# 5. Package classes.dex into APK root
& $Jar uf $UnalignedApk -C (Join-Path $BuildDir "dex") classes.dex
if ($LASTEXITCODE -ne 0) { throw "jar uf classes.dex failed" }

# 6. Zipalign on 4-byte boundary
$AlignedApk = Join-Path $BuildDir "aligned.apk"
& $Zipalign -f -p 4 $UnalignedApk $AlignedApk
if ($LASTEXITCODE -ne 0) { throw "zipalign failed" }

# 7. Sign APK with project keystore (kept inside workspace for repeatable signed builds)
$Keystore = Join-Path $AndroidDir "verdant-release-key.jks"
if (-not (Test-Path $Keystore)) {
    & $Keytool -genkeypair -v -keystore $Keystore -storepass verdantgg -alias verdantgg -keypass verdantgg -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Verdant.gg,O=Verdant.gg,C=US"
    if ($LASTEXITCODE -ne 0) { throw "keytool failed" }
}

& $Apksigner sign --ks $Keystore --ks-pass pass:verdantgg --key-pass pass:verdantgg --ks-key-alias verdantgg --out $OutApk $AlignedApk
if ($LASTEXITCODE -ne 0) { throw "apksigner sign failed" }

# 8. Verify APK signature
& $Apksigner verify --verbose $OutApk
if ($LASTEXITCODE -ne 0) { throw "apksigner verify failed" }

Write-Host "SUCCESS: Built signed Android APK -> $OutApk"
