param(
    [Parameter(Mandatory = $true)]
    [ValidateSet('Test', 'Stop')]
    [string]$Action,

    [Parameter(Mandatory = $true)]
    [string]$ExecutablePath
)

$ErrorActionPreference = 'Stop'
$targetPath = [System.IO.Path]::GetFullPath($ExecutablePath)

function Get-TargetProcesses {
    @(
        Get-CimInstance -ClassName Win32_Process -Filter "Name = 'nginx.exe'" |
            Where-Object {
                $_.ExecutablePath -and
                [string]::Equals(
                    $_.ExecutablePath,
                    $targetPath,
                    [System.StringComparison]::OrdinalIgnoreCase
                )
            }
    )
}

try {
    $processes = Get-TargetProcesses

    if ($Action -eq 'Test') {
        if ($processes.Count -gt 0) {
            exit 0
        }

        exit 1
    }

    if ($processes.Count -eq 0) {
        exit 0
    }

    foreach ($process in $processes) {
        Stop-Process -Id $process.ProcessId -Force -ErrorAction SilentlyContinue
    }

    $deadline = [DateTime]::UtcNow.AddSeconds(15)
    do {
        Start-Sleep -Seconds 1
        $processes = Get-TargetProcesses
    } while ($processes.Count -gt 0 -and [DateTime]::UtcNow -lt $deadline)

    if ($processes.Count -gt 0) {
        throw 'Nginx processes are still running.'
    }

    exit 0
}
catch {
    [Console]::Error.WriteLine("[ERROR] Unable to $($Action.ToLowerInvariant()) Nginx: $($_.Exception.Message)")
    exit 2
}
