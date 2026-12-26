param([switch]$NoBrowser, [switch]$Hechos, [switch]$StopPreview, [ValidateRange(1024,65535)][int]$Port=8765)
$ErrorActionPreference = 'Stop'
$address = "127.0.0.1:$Port"
$url = "http://$address/"
$stopEvent = $null
if ($Hechos -or $StopPreview) {
    # One preview per working directory and port. No PID files in the repository.
    $url += '#hechos'
    $name = "Local\Yarpuy-$Port-" + $PSScriptRoot.Replace('\', '_')
    $created = $false
    $stopEvent = [Threading.EventWaitHandle]::new($false, [Threading.EventResetMode]::ManualReset, $name, [ref]$created)
    if ($StopPreview -or !$created) {
        if ($StopPreview) { $null = $stopEvent.Set() }
        elseif (!$NoBrowser) { Start-Process $url }
        $stopEvent.Dispose()
        return
    }
}
$types = @{
    '/facts.js' = 'text/javascript'
    '/factsData.js' = 'text/javascript'
    '/factsMarkdown.js' = 'text/javascript'
    '/facts.css' = 'text/css'
    '/hechos/es.md' = 'text/markdown'
    '/hechos/en.md' = 'text/markdown'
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
    '/boundaries.json' = 'application/json'
    '/exposure.json' = 'application/json'
    '/index.html' = 'text/html'
    '/style.css' = 'text/css'
    '/changes.js' = 'text/javascript'
    '/payrollTrends.json' = 'application/json'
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
$files = [Collections.Generic.Dictionary[string,byte[]]]::new([StringComparer]::Ordinal)
$editable = [Collections.Generic.Dictionary[string,string]]::new([StringComparer]::Ordinal)
foreach ($route in $types.Keys) {
    if ($types[$route] -eq 'text/markdown') {
        $editable[$route] = "$PSScriptRoot/public$route"
    } else {
        $files[$route] = [IO.File]::ReadAllBytes("$PSScriptRoot/public$route")
    }
}
$policy = "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
$listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, $Port)
$listener.ExclusiveAddressUse = $true
$waiting = [Collections.ArrayList]::new()
try {
    $listener.Start()
    Write-Host "Yarpuy   $url   Ctrl+C para detener"
    if (!$NoBrowser) { Start-Process $url }
    while (!$stopEvent -or !$stopEvent.WaitOne(0)) {
        # Browsers may preconnect without sending a request.
        if ($listener.Pending()) {
            $client = $listener.AcceptTcpClient()
            $client.ReceiveTimeout = 1500
            $client.SendTimeout = 1500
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
                    if ($editable.ContainsKey($path)) {
                        # Editors can briefly lock a file while saving. Keep serving other routes.
                        try {
                            $body = [IO.File]::ReadAllBytes($editable[$path])
                            $status = '200 OK'
                            $mime = $types[$path]
                        } catch { $status = '503 Service Unavailable' }
                    } elseif ($files.ContainsKey($path)) {
                        $status = '200 OK'
                        $body = $files[$path]
                        $mime = $types[$path]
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
