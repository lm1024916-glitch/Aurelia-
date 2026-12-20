<#
.SYNOPSIS
Generates a private Google Play Upload Keystore outside Git and outputs Base64 for GitHub Actions Secrets.
Requires `keytool` from Java JDK 17+.
#>

$ErrorActionPreference = "Stop"
$KeystoreOut = Join-Path $PSScriptRoot "aurelia-upload-key.jks"
$Alias = "aurelia-upload"

$Keytool = Get-Command keytool -ErrorAction SilentlyContinue
if (-not $Keytool) {
    Write-Error "Java JDK keytool not found on PATH. Install JDK 17 (Temurin/OpenJDK) or use Android Studio -> Build -> Generate Signed App Bundle."
    exit 1
}

if (Test-Path $KeystoreOut) {
    Write-Error "Keystore already exists at $KeystoreOut. Keep your upload keystore safe; never overwrite an uploaded Play key."
    exit 1
}

$StorePass = Read-Host -Prompt "Enter a strong keystore password (remember it!)" -AsSecureString
$PlainPass = [Runtime.InteropServices.Marshal]::PtrToStringAuto(
    [Runtime.InteropServices.Marshal]::SecureStringToBSTR($StorePass)
)

& keytool -genkeypair -v `
    -keystore $KeystoreOut `
    -alias $Alias `
    -keyalg RSA `
    -keysize 2048 `
    -validity 10000 `
    -storepass $PlainPass `
    -keypass $PlainPass `
    -dname "CN=Aurelia App, O=Aurelia, C=IN"

if ($LASTEXITCODE -ne 0) {
    Write-Error "Failed to generate keystore."
    exit 1
}

$Bytes = [IO.File]::ReadAllBytes($KeystoreOut)
$Base64 = [Convert]::ToBase64String($Bytes)
$B64Path = Join-Path $PSScriptRoot "aurelia-upload-key.base64.txt"
Set-Content -Path $B64Path -Value $Base64 -NoNewline

Write-Host ""
Write-Host "Keystore saved locally (gitignored): $KeystoreOut"
Write-Host "GitHub Actions Secret base64 written to: $B64Path (delete this txt file after adding secrets!)"
Write-Host "Add these 4 Repository Secrets on GitHub -> Settings -> Secrets and variables -> Actions:"
Write-Host "  1. ANDROID_KEYSTORE_BASE64  = contents of aurelia-upload-key.base64.txt"
Write-Host "  2. ANDROID_KEYSTORE_PASSWORD = <your password>"
Write-Host "  3. ANDROID_KEY_ALIAS         = $Alias"
Write-Host "  4. ANDROID_KEY_PASSWORD      = <your password>"
