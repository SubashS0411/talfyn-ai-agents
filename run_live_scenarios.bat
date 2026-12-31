@echo off
setlocal enabledelayedexpansion

echo =============================================================================
echo          TALFYN AI - 3 LIVE END-TO-END SCENARIOS DEMONSTRATION
echo =============================================================================
echo.
echo Executing live end-to-end scenarios against active MongoDB, Neo4j,
echo FastAPI ML Engine, and local Ollama Qwen3 intelligence layer.
echo (NO MOCKS - 100%% LIVE PIPELINE)
echo.

cd backend && node demo_live_scenarios.js

if %ERRORLEVEL% neq 0 (
    echo.
    echo [ERROR] Demo encountered a failure.
    pause
    exit /b %ERRORLEVEL%
)

echo.
echo =============================================================================
echo                   DEMO EXECUTION FINISHED SUCCESSFULLY
echo =============================================================================
pause

