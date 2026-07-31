@echo off
chcp 65001 > nul
cd /d "%~dp0"
echo Danger / Warning: Checking environment...
echo Dang khoi chay Web Phan Tich Cam Xuc...
python manage.py runserver 8080
pause
