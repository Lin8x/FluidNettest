# Runs the FluidNettest server at startup on Windows, as a scheduled task under the low-privilege
# LOCAL SERVICE account
# (a native Windows service is planned). Run in an elevated PowerShell from the unzipped folder:
#   powershell -ExecutionPolicy Bypass -File .\install-task.ps1            install and start
#   powershell -ExecutionPolicy Bypass -File .\install-task.ps1 -Uninstall remove (data is kept)
# Data: C:\ProgramData\FluidNettest Server. Settings: edit the environment block below, then run it again.
param([switch]$Uninstall)
$ErrorActionPreference = "Stop"
$name = "FluidNettest Server"
$dir = "$env:ProgramFiles\FluidNettest Server"
$data = "$env:ProgramData\FluidNettest Server"

if ($Uninstall) {
  Stop-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue
  Unregister-ScheduledTask -TaskName $name -Confirm:$false -ErrorAction SilentlyContinue
  Remove-Item -Recurse -Force $dir -ErrorAction SilentlyContinue
  Write-Host "Removed. Your data is still in $data."
  exit 0
}

New-Item -ItemType Directory -Force -Path $dir, $data | Out-Null
Copy-Item -Recurse -Force "$PSScriptRoot\fluidnettest-server.exe", "$PSScriptRoot\web" $dir
# Only the server's account and administrators can read the data folder.
icacls $data /inheritance:r /grant:r "*S-1-5-19:(OI)(CI)M" "*S-1-5-32-544:(OI)(CI)F" | Out-Null

$cmd = "set FNT_DATA=$data&& set FNT_WEB_DIR=$dir\web&& set FNT_PORT=8080&& `"$dir\fluidnettest-server.exe`" serve"
$action = New-ScheduledTaskAction -Execute "cmd.exe" -Argument "/c $cmd"
$trigger = New-ScheduledTaskTrigger -AtStartup
$settings = New-ScheduledTaskSettingsSet -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit ([TimeSpan]::Zero) -AllowStartIfOnBatteries
Register-ScheduledTask -TaskName $name -Action $action -Trigger $trigger -Settings $settings -User "NT AUTHORITY\LOCALSERVICE" -Force | Out-Null
Start-ScheduledTask -TaskName $name
Write-Host "Installed and started. Open http://localhost:8080 (allow port 8080 in Windows Firewall for other devices)."
