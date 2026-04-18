# Free port 3001 (run before starting backend if you get EADDRINUSE)
$port = 3001
$connections = netstat -ano | Select-String ":$port "
foreach ($line in $connections) {
  $parts = $line -split '\s+'
  $pid = $parts[-1]
  if ($pid -match '^\d+$' -and $pid -ne '0') {
    Write-Host "Killing process $pid on port $port"
    taskkill /F /PID $pid 2>$null
  }
}
Write-Host "Port $port should be free now."
