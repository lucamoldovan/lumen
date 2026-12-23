$ErrorActionPreference = 'Stop'
$port = $null
function Send-Result($value) {
  [Console]::Out.WriteLine(($value | ConvertTo-Json -Compress -Depth 4))
  [Console]::Out.Flush()
}
function Write-DmxFrame($slots) {
  $frame = [byte[]]::new(513)
  $frame[0] = 0
  [Array]::Copy($slots, 0, $frame, 1, 512)
  $port.Write($frame, 0, $frame.Length)
}
try {
  while (($line = [Console]::In.ReadLine()) -ne $null) {
    if ([string]::IsNullOrWhiteSpace($line)) { continue }
    try {
      $message = $line | ConvertFrom-Json
      switch ($message.type) {
        'open' {
          if ($port -and $port.IsOpen) { $port.Close(); $port.Dispose() }
          $name = [string]$message.port
          if ($name -notmatch '^COM[0-9]{1,3}$') { throw 'Choose a valid Windows COM port (for example COM3).' }
          $port = [System.IO.Ports.SerialPort]::new($name, 250000, [System.IO.Ports.Parity]::None, 8, [System.IO.Ports.StopBits]::Two)
          $port.Handshake = [System.IO.Ports.Handshake]::None
          $port.DtrEnable = $false
          $port.RtsEnable = $false
          $port.WriteTimeout = 1000
          $port.Open()
          Send-Result @{ type = 'opened'; port = $name; baud = 250000; framing = '8N2' }
        }
        'frame' {
          if (-not $port -or -not $port.IsOpen) { throw 'USB DMX serial port is not open.' }
          $bytes = [Convert]::FromBase64String([string]$message.data)
          if ($bytes.Length -ne 512) { throw 'DMX USB frame must contain exactly 512 slots.' }
          $port.BreakState = $true
          [System.Threading.Thread]::Sleep(1)
          $port.BreakState = $false
          [System.Threading.Thread]::Sleep(1)
          Write-DmxFrame $bytes
          Send-Result @{ type = 'frame-sent' }
        }
        'close' {
          if ($port -and $port.IsOpen) {
            $port.BreakState = $true
            [System.Threading.Thread]::Sleep(1)
            $port.BreakState = $false
            Write-DmxFrame ([byte[]]::new(512))
            $port.Close()
            $port.Dispose()
            $port = $null
          }
          Send-Result @{ type = 'closed' }
        }
        default { throw 'Unknown USB worker command.' }
      }
    } catch { Send-Result @{ type = 'error'; message = $_.Exception.Message } }
  }
} finally {
  if ($port) {
    try {
      if ($port.IsOpen) {
        $port.BreakState = $true
        [System.Threading.Thread]::Sleep(1)
        $port.BreakState = $false
        $port.Write([byte[]]::new(512), 0, 512)
        $port.Close()
      }
      $port.Dispose()
    } catch {}
  }
}