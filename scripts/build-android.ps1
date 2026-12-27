# Build the Android debug APK for Atelier 67 (Windows).
# Prereqs: JDK 21, Android SDK platforms;android-36 + build-tools;36.0.0 + platform-tools,
#          and the wallpapers in android/ already synced (run: npx cap sync).
# Usage:  powershell -ExecutionPolicy Bypass -File scripts/build-android.ps1
#         powershell -ExecutionPolicy Bypass -File scripts/build-android.ps1 -Sdk "D:\develop\android-sdk"

param(
  [string]$Sdk = $env:ANDROID_HOME,
  [string]$Jdk = $env:JAVA_HOME
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
if (-not $Sdk) { $Sdk = 'D:\develop\android-sdk' }
if (-not $Jdk) { $Jdk = 'D:\develop\java\openjdk21' }

if (-not (Test-Path $Sdk)) { throw "Android SDK not found at $Sdk. Install command-line tools + platforms;android-36 + build-tools;36.0.0, or pass -Sdk." }
if (-not (Test-Path (Join-Path $Jdk 'bin\java.exe'))) { throw "JDK 21 not found at $Jdk. Pass -Jdk or set JAVA_HOME." }

$version = (Get-Content (Join-Path $root 'package.json') -Raw -Encoding UTF8 | ConvertFrom-Json).version
"Atelier 67 $version · Android debug build"
"SDK: $Sdk"
"JDK: $Jdk"

# local.properties is gitignored; keep the SDK path on this machine only.
"sdk.dir=$($Sdk -replace '\\','\\')" | Set-Content -Path (Join-Path $root 'android\local.properties') -Encoding ASCII

$env:ANDROID_HOME = $Sdk
$env:ANDROID_SDK_ROOT = $Sdk
$env:JAVA_HOME = $Jdk
$env:Path = "$Jdk\bin;$Sdk\platform-tools;$env:Path"

Push-Location (Join-Path $root 'android')
try {
  & .\gradlew.bat assembleDebug --no-daemon
  if ($LASTEXITCODE -ne 0) { throw "Gradle build failed with exit code $LASTEXITCODE" }
} finally {
  Pop-Location
}

$built = Join-Path $root 'android\app\build\outputs\apk\debug\app-debug.apk'
if (-not (Test-Path $built)) { throw "APK not found at $built" }
$releaseDir = Join-Path $root 'release'
New-Item -ItemType Directory -Force -Path $releaseDir | Out-Null
$target = Join-Path $releaseDir "Atelier67-v$version-debug.apk"
Copy-Item $built $target -Force
$size = [math]::Round((Get-Item $target).Length / 1MB, 2)
$hash = (Get-FileHash $target -Algorithm SHA256).Hash.ToLower()
"Built: $target ($size MB)"
"SHA256: $hash"
