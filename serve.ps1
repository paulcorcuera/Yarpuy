param(
    [switch]$NoBrowser, [switch]$Hechos, [switch]$StopPreview,
    [ValidateRange(1024,65535)][int]$Port=8765,
    [switch]$Live, [switch]$Lan, [string]$LanAddress
)
$ErrorActionPreference = 'Stop'
$bind = [Net.IPAddress]::Loopback
if ($Lan -and !$StopPreview) {
    # Only use a private IPv4 address on an active interface. Never bind to all interfaces.
    $choices = @(foreach ($adapter in [Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces()) {
        if ($adapter.OperationalStatus -ne 'Up') { continue }
        $ip = $adapter.GetIPProperties()
        if (!$LanAddress -and !($ip.GatewayAddresses | Where-Object { $_.Address.AddressFamily -eq 'InterNetwork' })) { continue }
        foreach ($entry in $ip.UnicastAddresses) {
            if ($entry.Address.AddressFamily -ne 'InterNetwork') { continue }
            $addr = $entry.Address.ToString()
            if ($addr -notmatch '^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)') { continue }
            if (!$LanAddress -or $LanAddress -eq $addr) { $entry }
        }
    })
    if (!$choices.Count) { throw 'No hay una IPv4 privada disponible. Revisa la red o usa start.cmd para ver el sitio solo en este equipo.' }
    if ($choices.Count -gt 1) {
        throw "Elige una red ($($choices.Address -join ', ')). Ejemplo: .\ver-en-red.cmd -LanAddress $($choices[0].Address)"
    }
    $bind = $choices[0].Address
    $mask = [BitConverter]::ToUInt32($choices[0].IPv4Mask.GetAddressBytes(), 0)
    if (!$mask) { throw 'La red no tiene una mascara IPv4 valida.' }
    $subnet = [BitConverter]::ToUInt32($bind.GetAddressBytes(), 0) -band $mask
    $Live = $true
}
$address = "$($bind):$Port"
$url = "http://$address/"
if ($Hechos) { $url += '#hechos' }
$stopEvent = $null
if ($Hechos -or $Lan -or $StopPreview) {
    # One preview per working directory and port. No PID files in the repository.
    $name = "Local\Yarpuy-$Port-" + $PSScriptRoot.Replace('\', '_')
    $created = $false
    $stopEvent = [Threading.EventWaitHandle]::new($false, [Threading.EventResetMode]::ManualReset, $name, [ref]$created)
    if ($StopPreview -or !$created) {
        if ($StopPreview) { $null = $stopEvent.Set() }
        else {
            Write-Host "Yarpuy   $url   Vista previa activa"
            if (!$NoBrowser) { Start-Process $url }
        }
        $stopEvent.Dispose()
        return
    }
}
$types = @{
    '/facts.js' = 'text/javascript'
    '/factsData.js' = 'text/javascript'
    '/businesses.js' = 'text/javascript'
    '/businesses.json' = 'application/json'
    '/pensions.js' = 'text/javascript'
    '/pensions.json' = 'application/json'
    '/workerTransitions.js' = 'text/javascript'
    '/workerTransitions.json' = 'application/json'
    '/workerEvents.js' = 'text/javascript'
    '/workerEvents.json' = 'application/json'
    '/salariedSize.json' = 'application/json'
    '/payrollCreation.json' = 'application/json'
    '/factsMarkdown.js' = 'text/javascript'
    '/facts.css' = 'text/css'
    '/hechos/es.md' = 'text/markdown'
    '/hechos/en.md' = 'text/markdown'
    '/pageCopy.js' = 'text/javascript'
    '/textos/es.md' = 'text/markdown'
    '/textos/en.md' = 'text/markdown'
    '/profiles.js' = 'text/javascript'
    '/profiles.css' = 'text/css'
    '/ageProfiles.json' = 'application/json'
    '/workHours.json' = 'application/json'
    '/contributions.js' = 'text/javascript'
    '/contributions.css' = 'text/css'
    '/contributions.json' = 'application/json'
    '/surveyContributions.js' = 'text/javascript'
    '/surveyContributions.json' = 'application/json'
    '/figures.js' = 'text/javascript'
    '/methods.js' = 'text/javascript'
    '/growth.json' = 'application/json'
    '/jointLima.json' = 'application/json'
    '/surveyBreakdown.json' = 'application/json'
    '/compareSurveys.js' = 'text/javascript'
    '/levels.json' = 'application/json'
    '/levels.js' = 'text/javascript'
    '/benchmark.json' = 'application/json'
    '/benchmark.js' = 'text/javascript'
    '/serviceComparison.js' = 'text/javascript'
    '/minimumReference.json' = 'application/json'
    '/perspective.js' = 'text/javascript'
    '/perspective.css' = 'text/css'
    '/imr.json' = 'application/json'
    '/incomeGroups.json' = 'application/json'
    '/deciles.json' = 'application/json'
    '/home.js' = 'text/javascript'
    '/piura.json' = 'application/json'
    '/market.json' = 'application/json'
    '/market.js' = 'text/javascript'
    '/mobility.js' = 'text/javascript'
    '/mobility.css' = 'text/css'
    '/mobility.json' = 'application/json'
    '/favicon.svg' = 'image/svg+xml'
    '/github.svg' = 'image/svg+xml'
    '/yarpuy.css' = 'text/css'
    '/gender.js' = 'text/javascript'
    '/gender.css' = 'text/css'
    '/gender.json' = 'application/json'
    '/variance.js' = 'text/javascript'
    '/variance.css' = 'text/css'
    '/variance.json' = 'application/json'
    '/surveyGaps.js' = 'text/javascript'
    '/surveyGaps.css' = 'text/css'
    '/surveyControls.json' = 'application/json'
    '/surveyGaps.json' = 'application/json'
    '/employmentDetails.js' = 'text/javascript'
    '/employmentDetails.css' = 'text/css'
    '/poverty.js' = 'text/javascript'
    '/poverty.css' = 'text/css'
    '/underemployment.json' = 'application/json'
    '/poverty.json' = 'application/json'
    '/transitions.json' = 'application/json'
    '/history.json' = 'application/json'
    '/exposure.js' = 'text/javascript'
    '/exposure.css' = 'text/css'
    '/panels.js' = 'text/javascript'
    '/panels.css' = 'text/css'
    '/trends.json' = 'application/json'
    '/earnings.json' = 'application/json'
    '/netEarnings.json' = 'application/json'
    '/earningsCdf.json' = 'application/json'
    '/boundaries.json' = 'application/json'
    '/exposure.json' = 'application/json'
    '/index.html' = 'text/html'
    '/style.css' = 'text/css'
    '/changes.js' = 'text/javascript'
    '/payrollTrends.json' = 'application/json'
    '/payrollContracts.json' = 'application/json'
    '/app.js' = 'text/javascript'
    '/labels.js' = 'text/javascript'
    '/data.json' = 'application/json'
    '/atlas.js' = 'text/javascript'
    '/atlas.css' = 'text/css'
    '/territories.js' = 'text/javascript'
    '/marca.svg' = 'image/svg+xml'
    '/fonts/Montserrat-Regular.ttf' = 'font/ttf'
    '/fonts/Montserrat-SemiBold.ttf' = 'font/ttf'
    '/LICENSE.txt' = 'text/plain'
    '/fonts/OFL.txt' = 'text/plain'
    '/perfiles-departamentales.pdf' = 'application/pdf'
}
# Route names are exact, including case. No path from a request reaches the filesystem.
$files = [Collections.Generic.Dictionary[string,string]]::new([StringComparer]::Ordinal)
foreach ($route in $types.Keys) {
    $files[$route] = "$PSScriptRoot/public$route"
}
if ($Live) {
    # On loopback, facts.js and pageCopy.js refresh Markdown in place to preserve chart state.
    $watch = foreach ($route in $types.Keys) {
        if ($Lan -or $types[$route] -ne 'text/markdown') { $files[$route] }
    }
    $files['/__preview.js'] = "$PSScriptRoot/preview.js"
    $types['/__preview.js'] = 'text/javascript'
    function Get-PreviewVersion {
        $times = foreach ($file in $watch) { [IO.File]::GetLastWriteTimeUtc($file).Ticks }
        $stamp = $times -join ','
        if ($stamp -ne $script:lastStamp) {
            $script:lastStamp = $stamp
            $script:version = [DateTime]::UtcNow.Ticks.ToString()
        }
        return $script:version
    }
}
$policy = "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
$listener = [Net.Sockets.TcpListener]::new($bind, $Port)
$listener.ExclusiveAddressUse = $true
$waiting = [Collections.ArrayList]::new()
try {
    $listener.Start()
    Write-Host "Yarpuy   $url   Ctrl+C para detener"
    if ($Lan) { Write-Host 'Solo lectura. Cualquier dispositivo de esta subred puede ver los cambios guardados.' }
    if (!$NoBrowser) { Start-Process $url }
    while (!$stopEvent -or !$stopEvent.WaitOne(0)) {
        # Browsers may preconnect without sending a request.
        if ($listener.Pending()) {
            $client = $listener.AcceptTcpClient()
            if ($Lan) {
                $peer = [BitConverter]::ToUInt32($client.Client.RemoteEndPoint.Address.GetAddressBytes(), 0)
                if (($peer -band $mask) -ne $subnet) { $client.Dispose(); continue }
            }
            $client.ReceiveTimeout = 1500
            $client.SendTimeout = 10000
            $null = $waiting.Add(@{client=$client; since=[DateTime]::UtcNow})
        }
        foreach ($entry in $waiting.ToArray()) {
            $client = $entry.client
            if (!$client.Available -and ([DateTime]::UtcNow - $entry.since).TotalSeconds -lt 4) { continue }
            $waiting.Remove($entry)
            try {
                if (!$client.Available) { continue }
                $stream = $client.GetStream()
                $reader = [IO.StreamReader]::new($stream, [Text.Encoding]::ASCII)
                $request = $reader.ReadLine()
                $headers = @{}
                while ($line = $reader.ReadLine()) {
                    $key, $value = $line.Split(':',2)
                    $headers[$key] = $value.Trim()
                }
                $status = '404 Not Found'
                $mime = 'text/plain'
                $body = [byte[]]@()
                if ($request -cmatch '^GET (/[^ ?]*) HTTP/1\.[01]$' -and $headers.Host -eq $address) {
                    $path = $Matches[1]
                    if ($path -eq '/') { $path = '/index.html' }
                    if ($Live -and $path -ceq '/__preview-version') {
                        $body = [Text.Encoding]::ASCII.GetBytes((Get-PreviewVersion))
                        $status = '200 OK'
                    } elseif ($files.ContainsKey($path)) {
                        # Editors can briefly lock a file while saving. Keep serving other routes.
                        try {
                            $file = $files[$path]
                            if ($Live -and $path -ceq '/index.html') {
                                $scriptTag = '<script src="/__preview.js" data-version="' + (Get-PreviewVersion) + '" defer></script>'
                                $html = [IO.File]::ReadAllText($file).Replace('</head>', "$scriptTag</head>")
                                $body = [Text.Encoding]::UTF8.GetBytes($html)
                            } else {
                                $body = [IO.File]::ReadAllBytes($file)
                            }
                            $status = '200 OK'
                            $mime = $types[$path]
                        } catch { $status = '503 Service Unavailable' }
                    }
                }
                if ($mime -match '^(text/|application/json$|image/svg\+xml$)') { $mime += '; charset=utf-8' }
                $lines = @("HTTP/1.1 $status", "Content-Type: $mime",
                    "Content-Length: $($body.Length)", 'Connection: close', 'Cache-Control: no-store',
                    'X-Content-Type-Options: nosniff', 'Cross-Origin-Resource-Policy: same-origin',
                    'Referrer-Policy: no-referrer', "Content-Security-Policy: $policy", '', '')
                $head = [Text.Encoding]::ASCII.GetBytes(($lines -join [Environment]::NewLine))
                $stream.Write($head,0,$head.Length)
                $stream.Write($body,0,$body.Length)
            } catch [IO.IOException] { } catch [System.Management.Automation.RuntimeException] {
                Write-Verbose $_.Exception.Message
            } finally { $client.Dispose() }
        }
        Start-Sleep -Milliseconds 15
    }
} finally {
    $listener.Stop()
    if ($stopEvent) { $stopEvent.Dispose() }
    foreach ($entry in $waiting) { $entry.client.Dispose() }
}
