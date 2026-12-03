# tunnel-mode.ps1 — Switch frontend to use an ngrok/cloudflare tunnel URL
# Usage: .\tunnel-mode.ps1 https://abc123.ngrok-free.app

param(
    [Parameter(Mandatory=$true)]
    [string]$BackendUrl
)

$envFile = "$PSScriptRoot\agileflow-client\.env.local"
$content = @"
NEXT_PUBLIC_API_URL=$BackendUrl/api/v1
NEXT_PUBLIC_SOCKET_URL=$BackendUrl
"@

Set-Content -Path $envFile -Value $content -Encoding UTF8
Write-Host "✅ Updated .env.local to use: $BackendUrl" -ForegroundColor Green
Write-Host "👉 Now restart the frontend: cd agileflow-client && npm run dev" -ForegroundColor Yellow
