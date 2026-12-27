# Repeatable Android emulator E2E run for Atelier 67.
# Prereqs: emulator booted (AVD atelier67_api36), debug APK installed at release/Atelier67-v<version>-debug.apk.
# Usage: powershell -ExecutionPolicy Bypass -File scripts/run-android-test.ps1

param(
  [string]$Sdk = $env:ANDROID_HOME,
  [string]$Jdk = $env:JAVA_HOME
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
if (-not $Sdk) { $Sdk = 'D:\develop\android-sdk' }
if (-not $Jdk) { $Jdk = 'D:\develop\java\openjdk21' }
$adb = Join-Path $Sdk 'platform-tools\adb.exe'
$env:ANDROID_HOME = $Sdk
$env:ANDROID_SDK_ROOT = $Sdk
$env:JAVA_HOME = $Jdk

$devices = & $adb devices | Select-String 'emulator-\d+\s+device'
if (-not $devices) {
  throw "No booted emulator found. Start one first: `n  `"$Sdk\emulator\emulator.exe`" -avd atelier67_api36 -no-window -no-audio -no-boot-anim -gpu swiftshader_indirect -no-snapshot -memory 4096 -cores 6"
}
$boot = (& $adb shell getprop sys.boot_completed).Trim()
if ($boot -ne '1') { throw 'Emulator is connected but not fully booted yet. Wait a few seconds and retry.' }

$version = (Get-Content (Join-Path $root 'package.json') -Raw -Encoding UTF8 | ConvertFrom-Json).version
$apk = Join-Path $root "release\Atelier67-v$version-debug.apk"
if (-not (Test-Path $apk)) { throw "APK not found: $apk. Run scripts/build-android.ps1 first." }

"Installing $apk ..."
& $adb install -r $apk | Select-Object -Last 1
"Clearing app data for a clean run ..."
& $adb shell pm clear studio.atelier67.app | Out-Null
& $adb shell am start -W -n studio.atelier67.app/.MainActivity | Select-Object -Last 2
Start-Sleep -Seconds 9

$sock = (& $adb shell cat /proc/net/unix | Select-String 'webview_devtools_remote').Line.Trim().Split(' ')[-1].TrimStart('@')
if (-not $sock) { throw 'Could not find the WebView devtools socket. Is this a debug build?' }
"WebView socket: $sock"
& $adb forward --remove-all 2>$null | Out-Null
& $adb forward tcp:9222 "localabstract:$sock" | Out-Null
Start-Sleep -Milliseconds 500

Push-Location $root
try {
  node scripts/test-android.mjs
} finally {
  Pop-Location
}
