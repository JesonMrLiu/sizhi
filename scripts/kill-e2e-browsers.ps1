Get-CimInstance Win32_Process -Filter "Name='chrome.exe' or Name='msedge.exe'" |
  Where-Object { $_.CommandLine -like '*pagelens-e2e*' } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
Start-Sleep -Seconds 2
Write-Output 'all e2e browsers killed'
