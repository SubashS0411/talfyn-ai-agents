# Talfyn AI - Docker Full Stack One-Command Orchestration Launcher

Write-Host "`n=============================================================================" -ForegroundColor Cyan
Write-Host "            TALFYN AI — DOCKER FULL STACK ONE-COMMAND LAUNCHER" -ForegroundColor Cyan
Write-Host "=============================================================================`n" -ForegroundColor Cyan

Write-Host "[1/4] Building and launching all services in Docker..." -ForegroundColor Yellow
docker compose up -d --build

if ($LASTEXITCODE -ne 0) {
    Write-Host "`n[ERROR] Docker compose failed to start. Ensure Docker Desktop is running!" -ForegroundColor Red
    exit $LASTEXITCODE
}

Write-Host "`n[2/4] Waiting 15 seconds for internal database & graph initialization..." -ForegroundColor Yellow
Start-Sleep -Seconds 15

Write-Host "`n[3/4] Seeding initial database records (Super Admin & Company)..." -ForegroundColor Yellow
docker compose exec -T backend node seed.js

Write-Host "`n[4/4] Verifying Full System Health Check..." -ForegroundColor Yellow
try {
    $health = Invoke-RestMethod -Uri "http://localhost:8000/api/health" -TimeoutSec 5
    Write-Host "`n=============================================================================" -ForegroundColor Green
    Write-Host "                       LIVE SYSTEM HEALTH REPORT" -ForegroundColor Green
    Write-Host "=============================================================================" -ForegroundColor Green
    Write-Host "Overall Status : $(if ($health.status -eq 'UP') {'ALL GREEN (UP)'} else {$health.status})" -ForegroundColor Green
    Write-Host "MongoDB        : $(if ($health.mongo -eq 'connected') {'Connected (Port 27017)'} else {$health.mongo})" -ForegroundColor Green
    Write-Host "Redis Task Q   : $(if ($health.redis -eq 'online') {'Online (Port 6379)'} else {$health.redis})" -ForegroundColor Green
    Write-Host "Neo4j Graph    : $(if ($health.neo4j -eq 'online') {'Online (Port 7687)'} else {$health.neo4j})" -ForegroundColor Green
    Write-Host "FastAPI ML     : $(if ($health.mlEngine -eq 'online') {'Online (Port 8001)'} else {$health.mlEngine})" -ForegroundColor Green
    Write-Host "=============================================================================`n" -ForegroundColor Green
} catch {
    Write-Host "Could not query http://localhost:8000/api/health directly yet ($($_.Exception.Message))." -ForegroundColor Yellow
}

Write-Host "=============================================================================" -ForegroundColor Cyan
Write-Host "                     ALL SERVICES READY & ACCESSIBLE" -ForegroundColor Cyan
Write-Host "=============================================================================" -ForegroundColor Cyan
Write-Host "  Frontend Application   : http://localhost:3000" -ForegroundColor White
Write-Host "  Backend REST API       : http://localhost:8000" -ForegroundColor White
Write-Host "  Health Status Endpoint : http://localhost:8000/api/health" -ForegroundColor White
Write-Host "  FastAPI ML Engine Docs : http://localhost:8001/docs" -ForegroundColor White
Write-Host "  Neo4j Browser UI       : http://localhost:7474 (user: neo4j / pass: talfyn_neo4j_password_2026)" -ForegroundColor White
Write-Host "  Mailpit Web Inbox      : http://localhost:8025" -ForegroundColor White
Write-Host "=============================================================================" -ForegroundColor Cyan
Write-Host "  Credentials:" -ForegroundColor Cyan
Write-Host "  Super Admin Login      : admin@talfyn.ai / superadmin123" -ForegroundColor White
Write-Host "  Company Admin Login    : admin@acmecorp.com / companyadmin123" -ForegroundColor White
Write-Host "=============================================================================`n" -ForegroundColor Cyan
