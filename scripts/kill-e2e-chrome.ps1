Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" |
  Where-Object { $_.CommandLine -like '*pagelens-e2e*' } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
Write-Output 'e2e chrome killed'
