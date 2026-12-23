@echo off
cd /d "%~dp0"
echo Open http://127.0.0.1:8765/ . FastAPI + SQLite persistent queue.
echo Keep this window open; Ctrl+C to stop.
py -3 fastapi_server.py
pause
