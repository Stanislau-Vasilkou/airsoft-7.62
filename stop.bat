@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0nginx" || goto nginx_directory_error

if not exist "nginx.exe" goto nginx_executable_error
if not exist "%~dp0nginx-process.ps1" goto process_helper_error

powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0nginx-process.ps1" -Action Test -ExecutablePath "%CD%\nginx.exe"
if errorlevel 2 goto process_check_error
if errorlevel 1 goto not_running

powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0nginx-process.ps1" -Action Stop -ExecutablePath "%CD%\nginx.exe"
if errorlevel 1 goto stop_error

echo Nginx успешно остановлен.
goto done

:not_running
echo Nginx из этой папки не запущен.
goto done

:nginx_directory_error
echo [ОШИБКА] Не найдена папка nginx рядом с этим файлом.
goto done

:nginx_executable_error
echo [ОШИБКА] Не найден nginx.exe в папке nginx.
goto done

:process_helper_error
echo [ОШИБКА] Не найден скрипт nginx-process.ps1 рядом с stop.bat.
goto done

:process_check_error
echo [ОШИБКА] Не удалось проверить процессы Nginx.
goto done

:stop_error
echo [ОШИБКА] Не удалось остановить текущий экземпляр Nginx.
goto done

:done
echo.
pause
