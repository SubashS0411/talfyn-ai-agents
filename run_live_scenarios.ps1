# Talfyn AI — 3 Live End-to-End Scenarios Launcher (No Mocks)
Write-Host "`n=============================================================================" -ForegroundColor Cyan
Write-Host "         TALFYN AI — 3 LIVE END-TO-END SCENARIOS DEMONSTRATION" -ForegroundColor Cyan
Write-Host "=============================================================================`n" -ForegroundColor Cyan

Set-Location -Path "$PSScriptRoot\backend"
node demo_live_scenarios.js

if ($LASTEXITCODE -eq 0) {
    Write-Host "`n=============================================================================" -ForegroundColor Green
    Write-Host "                DEMO EXECUTION FINISHED SUCCESSFULLY WITH 100% PASS" -ForegroundColor Green
    Write-Host "=============================================================================`n" -ForegroundColor Green
} else {
    Write-Host "`n[ERROR] Live demonstration exited with code $LASTEXITCODE" -ForegroundColor Red
}

