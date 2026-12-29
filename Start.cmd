@echo off
setlocal DisableDelayedExpansion
cd /d "%~dp0"
echo AlbionDesk - http://localhost:8776/
echo Leave this window open while using the calculator. Press Ctrl+C to stop.
if not exist "web\index.html" (
  echo Extract the entire ZIP into one folder before starting AlbionDesk.
  pause
  exit /b 1
)
powershell.exe -NoProfile -Command ^
  "$ErrorActionPreference='Stop';" ^
  "$types=@{'.html'='text/html';'.js'='text/javascript';'.css'='text/css';'.svg'='image/svg+xml'};" ^
  "$files=@{}; foreach($file in (Get-ChildItem -LiteralPath 'web' -File)) {" ^
  "  if ($types.ContainsKey($file.Extension) -and !$file.LinkType) { $files['/'+$file.Name]=$file }" ^
  "}; $files['/']=$files['/index.html'];" ^
  "$server=[Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback,8776);" ^
  "$server.Start(); try {" ^
  "  if (!$env:ALBIONDESK_NO_BROWSER) { Start-Process 'http://localhost:8776/' };" ^
  "  while ($true) {" ^
  "    $client=$server.AcceptTcpClient(); try {" ^
  "      $client.ReceiveTimeout=2000; $client.SendTimeout=5000;" ^
  "      $stream=$client.GetStream(); $reader=[IO.StreamReader]::new($stream);" ^
  "      $request=$reader.ReadLine(); $validHost=$false;" ^
  "      while ($line=$reader.ReadLine()) {" ^
  "        if ($line -match '^Host: (localhost|127[.]0[.]0[.]1):8776$') { $validHost=$true }" ^
  "      };" ^
  "      $status='404 Not Found'; $mime='text/plain'; $data=[byte[]]@();" ^
  "      if ($validHost -and $request -match '^GET (/[^ ]*) HTTP/' -and $files.ContainsKey($Matches[1])) {" ^
  "        $asset=$files[$Matches[1]]; $data=[IO.File]::ReadAllBytes($asset.FullName);" ^
  "        $status='200 OK'; $mime=$types[$asset.Extension]" ^
  "      };" ^
  "      $lines=@(('HTTP/1.1 '+$status),'Connection: close','Cache-Control: no-store','X-Content-Type-Options: nosniff','X-Frame-Options: DENY',('Content-Type: '+$mime+'; charset=utf-8'),('Content-Length: '+$data.Length),'','');" ^
  "      $header=[Text.Encoding]::ASCII.GetBytes(($lines -join [Environment]::NewLine));" ^
  "      $stream.Write($header,0,$header.Length); $stream.Write($data,0,$data.Length)" ^
  "    } catch [IO.IOException] {} finally { $client.Close() }" ^
  "  }" ^
  "} finally { $server.Stop() }"
if errorlevel 1 pause
