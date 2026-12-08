# Adds the App Store Connect API key to the GitHub repo so the TestFlight build can sign and upload Bro.
# You pick the AuthKey_XXXX.p8 file in a file dialog and paste the Issuer ID; the key is sent straight
# to GitHub's encrypted secrets and never printed. Run with:
#   powershell -NoProfile -STA -ExecutionPolicy Bypass -File tools\set-apple-key.ps1

param([switch]$NoBrowser, [string]$Repo = 'mcaterino_microsoft/bro-app')
$ErrorActionPreference = 'Stop'
$repo = $Repo
# Use the repo owner's GitHub login for this script only, whichever gh account is active.
$env:GH_TOKEN = (gh auth token --user ($repo -split '/')[0])
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName Microsoft.VisualBasic

# Apple's key page: create a new key here if you can't find the old .p8 (Apple lets you download it only once).
# The Issuer ID is shown at the top of the same page.
if (-not $NoBrowser) { Start-Process 'https://appstoreconnect.apple.com/access/integrations/api' }

$owner = New-Object System.Windows.Forms.Form -Property @{ TopMost = $true }

$dlg = New-Object System.Windows.Forms.OpenFileDialog
$dlg.Title = 'Select your App Store Connect key (AuthKey_XXXXXXXXXX.p8)'
$dlg.Filter = 'App Store Connect key (*.p8)|*.p8|All files (*.*)|*.*'
$dlg.InitialDirectory = Join-Path $env:USERPROFILE 'Downloads'
# Cancelled (e.g. to make a new key first)? Ask instead of quitting, so you can pick the file once it's downloaded.
while ($dlg.ShowDialog($owner) -ne [System.Windows.Forms.DialogResult]::OK) {
  $again = [System.Windows.Forms.MessageBox]::Show($owner, "No key chosen.`n`nIf you're creating a new key, download it from the page that opened, then click Yes to pick it.", 'Bro', 'YesNo')
  if ($again -ne 'Yes') { Write-Host 'No file chosen. Nothing changed.'; exit 1 }
}
$path = $dlg.FileName

$p8 = Get-Content -Raw -LiteralPath $path
if ($p8 -notmatch 'BEGIN PRIVATE KEY') { [System.Windows.Forms.MessageBox]::Show($owner, 'That file is not an App Store Connect .p8 key.', 'Bro'); exit 1 }

# The Key ID is in the file name: AuthKey_<KEYID>.p8
$keyId = if ([IO.Path]::GetFileName($path) -match '^AuthKey_([A-Z0-9]+)\.p8$') { $Matches[1] } else {
  [Microsoft.VisualBasic.Interaction]::InputBox('Key ID (10 characters, shown next to the key in App Store Connect):', 'Bro: Key ID', '')
}
if (-not $keyId) { Write-Host 'No Key ID. Nothing changed.'; exit 1 }

$issuer = [Microsoft.VisualBasic.Interaction]::InputBox("Issuer ID (top of the App Store Connect key page, looks like 12345678-abcd-...):", 'Bro: Issuer ID', '').Trim()
if ($issuer -notmatch '^[0-9a-fA-F-]{36}$') { [System.Windows.Forms.MessageBox]::Show($owner, 'That does not look like an Issuer ID. Nothing changed.', 'Bro'); exit 1 }

Write-Host "Adding the key ($keyId) to $repo ..."
$p8 | gh secret set APPSTORE_P8 -R $repo
gh secret set APPSTORE_KEY_ID -R $repo --body $keyId
gh secret set APPSTORE_ISSUER_ID -R $repo --body $issuer
if ($LASTEXITCODE -ne 0) { Write-Host 'GitHub refused the secrets. See the message above.'; exit 1 }

Write-Host 'Done. Starting the TestFlight build ...'
gh workflow run 'ios-testflight.yml' -R $repo --ref feat/first-app -f marketing_version=1.0
[System.Windows.Forms.MessageBox]::Show($owner, "Key added and the TestFlight build started.`nTell Claude it's done.", 'Bro') | Out-Null
