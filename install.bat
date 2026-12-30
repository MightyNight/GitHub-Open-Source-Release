@echo off
chcp 65001 >nul
setlocal EnableExtensions

set "SKILL_ID=github-open-source-release"
set "SRC_DIR=%~dp0"
if "%SRC_DIR:~-1%"=="\" set "SRC_DIR=%SRC_DIR:~0,-1%"
set "ARG1=%~1"
set "NOPAUSE=0"
if /I "%~1"=="/nopause" (
  set "NOPAUSE=1"
  set "ARG1=%~2"
)
if /I "%~2"=="/nopause" set "NOPAUSE=1"
if defined CI set "NOPAUSE=1"
set "TARGET_DIR="
set "DETECT_REASON="

if not "%ARG1%"=="" goto :RESOLVE_ARG
if not "%SKILL_TARGET_DIR%"=="" (
  set "TARGET_DIR=%SKILL_TARGET_DIR%"
  set "DETECT_REASON=env SKILL_TARGET_DIR"
  goto :RUN_INSTALL
)
if not "%SKILL_TARGET%"=="" (
  set "ARG1=%SKILL_TARGET%"
  goto :RESOLVE_ARG
)

REM Auto-detect active harness from env or local directories (Antigravity first for full backward compatibility)
if defined GEMINI_CONFIG_DIR (
  set "TARGET_DIR=%GEMINI_CONFIG_DIR%\skills\%SKILL_ID%"
  set "DETECT_REASON=env GEMINI_CONFIG_DIR"
  goto :RUN_INSTALL
)
if exist "%USERPROFILE%\.gemini\config" (
  set "TARGET_DIR=%USERPROFILE%\.gemini\config\skills\%SKILL_ID%"
  set "DETECT_REASON=local Antigravity directory"
  goto :RUN_INSTALL
)
if exist "%USERPROFILE%\.workbuddy" (
  set "TARGET_DIR=%USERPROFILE%\.workbuddy\skills\%SKILL_ID%"
  set "DETECT_REASON=local WorkBuddy directory"
  goto :RUN_INSTALL
)
if exist "%USERPROFILE%\.dsh" (
  set "TARGET_DIR=%USERPROFILE%\.dsh\skills\%SKILL_ID%"
  set "DETECT_REASON=local DSH directory"
  goto :RUN_INSTALL
)
if exist "%USERPROFILE%\.claude" (
  set "TARGET_DIR=%USERPROFILE%\.claude\skills\%SKILL_ID%"
  set "DETECT_REASON=local Claude Code directory"
  goto :RUN_INSTALL
)
if exist "%USERPROFILE%\.cursor" (
  set "TARGET_DIR=%USERPROFILE%\.cursor\skills\%SKILL_ID%"
  set "DETECT_REASON=local Cursor directory"
  goto :RUN_INSTALL
)
if exist "%USERPROFILE%\.codex" (
  set "TARGET_DIR=%USERPROFILE%\.codex\skills\%SKILL_ID%"
  set "DETECT_REASON=local Codex directory"
  goto :RUN_INSTALL
)
if exist "%USERPROFILE%\.openclaw" (
  set "TARGET_DIR=%USERPROFILE%\.openclaw\skills\%SKILL_ID%"
  set "DETECT_REASON=local OpenClaw directory"
  goto :RUN_INSTALL
)
set "TARGET_DIR=%USERPROFILE%\.agents\skills\%SKILL_ID%"
set "DETECT_REASON=cross-agent standard fallback"
goto :RUN_INSTALL

:RESOLVE_ARG
if /I "%ARG1%"=="antigravity" (
  set "TARGET_DIR=%USERPROFILE%\.gemini\config\skills\%SKILL_ID%"
  set "DETECT_REASON=explicit target antigravity"
  goto :RUN_INSTALL
)
if /I "%ARG1%"=="workbuddy" (
  set "TARGET_DIR=%USERPROFILE%\.workbuddy\skills\%SKILL_ID%"
  set "DETECT_REASON=explicit target workbuddy"
  goto :RUN_INSTALL
)
if /I "%ARG1%"=="dsh" (
  if exist "%USERPROFILE%\.dsh" (
    set "TARGET_DIR=%USERPROFILE%\.dsh\skills\%SKILL_ID%"
  ) else (
    set "TARGET_DIR=%USERPROFILE%\.agents\skills\%SKILL_ID%"
  )
  set "DETECT_REASON=explicit target dsh"
  goto :RUN_INSTALL
)
if /I "%ARG1%"=="claude" (
  set "TARGET_DIR=%USERPROFILE%\.claude\skills\%SKILL_ID%"
  set "DETECT_REASON=explicit target claude"
  goto :RUN_INSTALL
)
if /I "%ARG1%"=="cursor" (
  set "TARGET_DIR=%USERPROFILE%\.cursor\skills\%SKILL_ID%"
  set "DETECT_REASON=explicit target cursor"
  goto :RUN_INSTALL
)
if /I "%ARG1%"=="codex" (
  set "TARGET_DIR=%USERPROFILE%\.codex\skills\%SKILL_ID%"
  set "DETECT_REASON=explicit target codex"
  goto :RUN_INSTALL
)
if /I "%ARG1%"=="openclaw" (
  set "TARGET_DIR=%USERPROFILE%\.openclaw\skills\%SKILL_ID%"
  set "DETECT_REASON=explicit target openclaw"
  goto :RUN_INSTALL
)
if /I "%ARG1%"=="agents" (
  set "TARGET_DIR=%USERPROFILE%\.agents\skills\%SKILL_ID%"
  set "DETECT_REASON=explicit target agents"
  goto :RUN_INSTALL
)
set "TARGET_DIR=%ARG1%"
set "DETECT_REASON=explicit custom path"

:RUN_INSTALL
echo ========================================================
echo    GitHub-Open-Source-Release Offline Installer
echo ========================================================
echo Source:    %SRC_DIR%
echo Detection: %DETECT_REASON%
echo Target:    %TARGET_DIR%

if not exist "%SRC_DIR%\SKILL.md" goto :ERR_NO_SKILL

for %%I in ("%TARGET_DIR%") do set "PARENT_DIR=%%~dpI"
if not exist "%PARENT_DIR%" (
  mkdir "%PARENT_DIR%"
  if errorlevel 1 goto :ERR_MKDIR
)

if exist "%TARGET_DIR%" (
  echo [1/2] Backing up previous installation...
  if exist "%TARGET_DIR%.bak" rmdir /s /q "%TARGET_DIR%.bak"
  move /Y "%TARGET_DIR%" "%TARGET_DIR%.bak" >nul
  if errorlevel 1 goto :ERR_RMDIR
)

echo [2/2] Copying skill files...
xcopy "%SRC_DIR%" "%TARGET_DIR%\" /E /I /H /Y /Q >nul
if errorlevel 1 goto :ERR_COPY

if not exist "%TARGET_DIR%\SKILL.md" goto :ERR_VERIFY

echo.
echo [OK] Installed successfully to: %TARGET_DIR%
if "%NOPAUSE%"=="0" pause
exit /b 0

:ERR_NO_SKILL
echo [ERROR] SKILL.md not found in current folder. Please run from extracted skill directory.
if "%NOPAUSE%"=="0" pause
exit /b 1

:ERR_MKDIR
echo [ERROR] Failed to create target parent directory.
if "%NOPAUSE%"=="0" pause
exit /b 1

:ERR_RMDIR
echo [ERROR] Failed to back up existing installation at %TARGET_DIR%.
if "%NOPAUSE%"=="0" pause
exit /b 1

:ERR_COPY
echo [ERROR] Failed to copy files to %TARGET_DIR%.
if "%NOPAUSE%"=="0" pause
exit /b 1

:ERR_VERIFY
echo [ERROR] Verification failed: SKILL.md missing after copy.
if "%NOPAUSE%"=="0" pause
exit /b 1
