@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0nginx" || goto nginx_directory_error

if not exist "nginx.exe" goto nginx_executable_error
if not exist "%~dp0nginx-process.ps1" goto process_helper_error

nginx.exe -t
if errorlevel 1 goto configuration_error

powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0nginx-process.ps1" -Action Test -ExecutablePath "%CD%\nginx.exe"
if errorlevel 2 goto process_check_error
if errorlevel 1 goto start_nginx

powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0nginx-process.ps1" -Action Stop -ExecutablePath "%CD%\nginx.exe"
if errorlevel 1 goto stop_error

:start_nginx
start "" "nginx.exe"
if errorlevel 1 goto launch_error

for /L %%i in (1,1,15) do (
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0nginx-process.ps1" -Action Test -ExecutablePath "%CD%\nginx.exe"
    if errorlevel 2 goto process_check_error
    if not errorlevel 1 (
        curl.exe --fail --silent --output NUL --max-time 2 http://localhost:3000/ >nul 2>&1
        if not errorlevel 1 goto restarted
    )
    timeout /t 1 /nobreak >nul
)
goto startup_timeout

:restarted
echo Nginx успешно перезапущен: http://localhost:3000/
goto done

:nginx_directory_error
echo [ОШИБКА] Не найдена папка nginx рядом с этим файлом.
goto done

:nginx_executable_error
echo [ОШИБКА] Не найден nginx.exe в папке nginx.
goto done

:process_helper_error
echo [ОШИБКА] Не найден скрипт nginx-process.ps1 рядом с restart.bat.
goto done

:process_check_error
echo [ОШИБКА] Не удалось проверить процессы Nginx.
goto done

:configuration_error
echo [ОШИБКА] Проверка конфигурации Nginx завершилась с ошибкой. Работающий сервер не остановлен.
goto done

:stop_error
echo [ОШИБКА] Не удалось остановить текущий экземпляр Nginx.
goto done

:launch_error
echo [ОШИБКА] Не удалось запустить nginx.exe после остановки.
goto done

:startup_timeout
echo [ОШИБКА] Nginx остановлен, но не начал отвечать на http://localhost:3000/ за 15 секунд.
goto done

:done
echo.
pause
