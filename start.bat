@echo off
echo Starting Talfyn AI Application...

echo Starting Backend Server...
start "Talfyn Backend" cmd /k "cd backend && node server.js"

echo Starting Frontend Server...
start "Talfyn Frontend" cmd /k "cd frontend && npm run dev"

echo Starting ML Engine...
start "Talfyn ML Engine" cmd /k "cd mlmodels && pip install -r requirements.txt && python -m uvicorn main:app --host 0.0.0.0 --port 8001 --reload"

echo All three servers are starting up in separate windows!
echo Please make sure you have whitelisted your IP in MongoDB Atlas first.
pause
