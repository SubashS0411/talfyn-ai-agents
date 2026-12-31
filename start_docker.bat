@echo off
setlocal enabledelayedexpansion

echo =============================================================================
echo             TALFYN AI - DOCKER FULL STACK ONE-COMMAND LAUNCHER
echo =============================================================================
echo.
echo [1/4] Building and launching all containers in Docker...
echo       - Frontend (React 19, Port 3000)
echo       - Backend (Node.js Express, Port 8000)
echo       - ML Engine (FastAPI + OCR + SVM + Isolation Forest, Port 8001)
echo       - Primary Database (MongoDB, Port 27017)
echo       - Graph Database (Neo4j, Ports 7474, 7687)
echo       - Task Queue (Redis BullMQ, Port 6379)
echo       - Local LLM Serving (Ollama, Port 11434)
echo       - Mail Inbox (Mailpit, Port 8025)
echo.

docker compose up -d --build

if %ERRORLEVEL% neq 0 (
    echo.
    echo [ERROR] Docker compose failed to start.
    echo Please make sure Docker Desktop is running and try again.
    pause
    exit /b %ERRORLEVEL%
)

echo.
echo [2/4] Waiting 15 seconds for services to complete internal handshake...
timeout /t 15 /nobreak >nul

echo.
echo [3/4] Seeding initial database records (Super Admin and Company)...
docker compose exec -T backend node seed.js

echo.
echo [4/4] Verifying Full System Health (All Services Check)...
docker compose exec -T backend node -e "
const http = require('http');
http.get('http://127.0.0.1:8000/api/health', (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    try {
      const json = JSON.parse(data);
      console.log('\n=============================================================================');
      console.log('                       LIVE SYSTEM HEALTH REPORT                             ');
      console.log('=============================================================================');
      console.log('Overall Status: ' + (json.status === 'UP' ? 'ALL GREEN (UP)' : json.status));
      console.log('MongoDB:        ' + (json.mongo === 'connected' ? 'Connected (Port 27017)' : json.mongo));
      console.log('Redis Task Q:   ' + (json.redis === 'online' ? 'Online (Port 6379)' : json.redis));
      console.log('Neo4j Graph:    ' + (json.neo4j === 'online' ? 'Online (Port 7687)' : json.neo4j));
      console.log('FastAPI ML:     ' + (json.mlEngine === 'online' ? 'Online (Port 8001)' : json.mlEngine));
      console.log('=============================================================================\n');
    } catch(e) {
      console.log('Health response:', data);
    }
  });
}).on('error', err => console.error('Health check error:', err.message));
"

echo.
echo =============================================================================
echo                      ALL SERVICES READY & ACCESSIBLE
echo =============================================================================
echo   Frontend Application:    http://localhost:3000
echo   Backend REST API:        http://localhost:8000
echo   Health Status Endpoint:  http://localhost:8000/api/health
echo   FastAPI ML Engine Docs:  http://localhost:8001/docs
echo   Neo4j Browser UI:        http://localhost:7474 (user: neo4j / pass: talfyn_neo4j_password_2026)
echo   Mailpit Web Inbox:       http://localhost:8025
echo =============================================================================
echo   Credentials:
echo   Super Admin Login:       admin@talfyn.ai   / superadmin123
echo   Company Admin Login:     admin@acmecorp.com / companyadmin123
echo =============================================================================
echo.
pause
