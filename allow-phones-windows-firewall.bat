@echo off
rem Lets phones on your Wi-Fi reach the game on port 3000. Asks for admin permission once.
net session >nul 2>&1 || (powershell -Command "Start-Process '%~f0' -Verb RunAs" & exit /b)
netsh advfirewall firewall delete rule name="RUMPUS game" >nul 2>&1
netsh advfirewall firewall add rule name="RUMPUS game" dir=in action=allow protocol=TCP localport=3000 profile=any
echo.
echo Done. Phones on your Wi-Fi can now reach the game on port 3000.
echo Your Wi-Fi address (look for "Wireless LAN adapter Wi-Fi", IPv4 Address):
ipconfig | findstr /i "adapter IPv4"
pause
