# Waits for a Groq key to be copied, then stores it in the Netlify site's settings.
# The key is never shown, and the clipboard is cleared afterwards.
param([int]$Minutes = 10)

$site = 'f9497ff7-6ee4-4403-8a51-873931506cb5'
$until = (Get-Date).AddMinutes($Minutes)
Write-Host 'WAITING: now copy your Groq key (it starts with gsk_)...' -ForegroundColor Yellow

while ((Get-Date) -lt $until) {
  $key = "$(Get-Clipboard)".Trim()
  if ($key -match '^gsk_[A-Za-z0-9]{20,}$') {
    Write-Host 'Key found. Saving, this takes a few seconds...'
    & npx.cmd --yes netlify-cli@latest env:set GROQ_API_KEY $key --site $site --force *> $null
    if ($LASTEXITCODE -eq 0) {
      Set-Clipboard ' '
      Write-Host 'KEY SAVED' -ForegroundColor Green
      exit 0
    }
    Write-Host 'COULD NOT SAVE THE KEY' -ForegroundColor Red
    exit 1
  }
  Start-Sleep -Milliseconds 700
}
Write-Host 'NO KEY WAS COPIED. Run this again when you are ready.' -ForegroundColor Red
exit 1
