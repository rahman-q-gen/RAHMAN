@echo off
cd /d "%~dp0"
py -3 -m pip install -r requirements.txt
if errorlevel 1 echo Installation failed. Install Python 3.11 or 3.12 from python.org, then try again.
pause
