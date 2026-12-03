# local-mode.ps1 — Switch frontend back to localhost
$envFile = "$PSScriptRoot\agileflow-client\.env.local"
$content = @"
NEXT_PUBLIC_API_URL=http://localhost:5000/api/v1
NEXT_PUBLIC_SOCKET_URL=http://localhost:5000
"@
Set-Content -Path $envFile -Value $content -Encoding UTF8
Write-Host "✅ Switched back to localhost mode" -ForegroundColor Green
Write-Host "👉 Restart the frontend: cd agileflow-client && npm run dev" -ForegroundColor Yellow
