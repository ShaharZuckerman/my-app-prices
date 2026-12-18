# Sets up the Windows task "Grocery prices": runs run-at-home.cmd 1 minute after you sign in
# to Windows (so whenever the computer is turned on), and daily at 08:30 (or as soon as the
# computer is on if it was off then). Runs on battery too, and tries again if it fails.
# Run once, in PowerShell, from this folder:  .\setup-task.ps1
$cmd = Join-Path $PSScriptRoot 'run-at-home.cmd'
$action = New-ScheduledTaskAction -Execute 'cmd.exe' -Argument "/c `"$cmd`"" -WorkingDirectory $PSScriptRoot
$logon = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$logon.Delay = 'PT1M'
$daily = New-ScheduledTaskTrigger -Daily -At 08:30
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
  -RunOnlyIfNetworkAvailable -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 10)
Register-ScheduledTask -TaskName 'Grocery prices' -Action $action -Trigger @($logon, $daily) -Settings $settings -Force | Out-Null
Get-ScheduledTask -TaskName 'Grocery prices' | Select-Object TaskName, State
Write-Host 'Done. It will run 1 minute after you sign in, and daily at 08:30.'
