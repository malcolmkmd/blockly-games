@echo off
setlocal EnableExtensions
cd /d "%~dp0"
set "PYTHONUNBUFFERED=1"

if not exist "server\serve.py" (
  echo.
  echo Start Class must stay in the Thinka Coding Games folder,
  echo next to the server folder and game-files.
  echo.
  echo Close this window to end the class.
  pause
  exit /b 1
)

set "PY="
set "BUNDLED="
if exist "%~dp0server\python\python.exe" (
  "%~dp0server\python\python.exe" -c "import sys; raise SystemExit(0 if sys.version_info[0] >= 3 else 1)" >nul 2>&1
  if not errorlevel 1 (
    set "PY=%~dp0server\python\python.exe"
    set "BUNDLED=1"
  ) else (
    echo.
    echo Windows blocked the Python that came with Thinka.
    echo Ask a grown-up to allow python.exe in the server\python folder,
    echo or install Python 3, then double-click Start Class again.
    echo.
  )
)

if not defined PY (
  where python3 >nul 2>&1
  if not errorlevel 1 (
    python3 -c "import sys; raise SystemExit(0 if sys.version_info[0] >= 3 else 1)" >nul 2>&1
    if not errorlevel 1 set "PY=python3"
  )
)
if not defined PY (
  where python >nul 2>&1
  if not errorlevel 1 (
    python -c "import sys; raise SystemExit(0 if sys.version_info[0] >= 3 else 1)" >nul 2>&1
    if not errorlevel 1 set "PY=python"
  )
)
if not defined PY (
  where py >nul 2>&1
  if not errorlevel 1 (
    py -3 -c "import sys; raise SystemExit(0 if sys.version_info[0] >= 3 else 1)" >nul 2>&1
    if not errorlevel 1 set "PY=py -3"
  )
)

if not defined PY goto missing

if "%PY%"=="py -3" (
  py -3 "%~dp0server\serve.py" --classroom --port 8088
) else (
  "%PY%" "%~dp0server\serve.py" --classroom --port 8088
)
set "STATUS=%ERRORLEVEL%"
echo.
if not "%STATUS%"=="0" (
  if defined BUNDLED (
    echo Windows stopped the Python that came with Thinka.
    echo Ask a grown-up to allow python.exe in the server\python folder.
  ) else (
    echo The class server stopped unexpectedly.
  )
)
echo Close this window to end the class.
pause
exit /b %STATUS%

:missing
echo.
echo Thinka could not start the class server.
echo Solo games still work. Double-click START HERE - Thinka Games.
echo.
echo If Windows blocked the Python in server\python, ask a grown-up to allow it.
echo You can also install Python 3 from:
echo     https://www.python.org/downloads/
echo Tick "Add python.exe to PATH" in the installer.
echo Then double-click Start Class again.
echo.
echo Close this window to end the class.
pause
exit /b 1
