@echo off
cd /d "%~dp0"
rem Drag one PDF/DOCX on this file, or double-click to enter a path.
if "%~1"=="" (
  py -3 direct_resize.py
) else (
  py -3 direct_resize.py "%~1"
)
pause
