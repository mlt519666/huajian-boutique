@echo off
cd /d "%~dp0"
python --version || goto missing
python -c "import socket; s=socket.socket(); s.bind(('127.0.0.1',8773));s.close()" 2>nul || goto used
start "" "http://127.0.0.1:8773/"
python server.py
pause
exit /b
:used
echo Port 8773 in use. Check http://127.0.0.1:8773/ or run python server.py --port 8774
pause
exit /b
:missing
echo Python 3.10+ is required.
pause
