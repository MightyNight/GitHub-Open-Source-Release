param(
    [string]$TargetDir = "",
    [string]$Target = "",
    [string]$Version = ""
)

$ErrorActionPreference = "Stop"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$SkillId = "github-open-source-release"
$RepoOwner = "MightyNight"
$RepoName = "GitHub-Open-Source-Release"
$RepoUrl = "https://github.com/$RepoOwner/$RepoName.git"
$ZipUrl = "https://github.com/$RepoOwner/$RepoName/archive/refs/heads/main.zip"
$ApiLatestUrl = "https://api.github.com/repos/$RepoOwner/$RepoName/releases/latest"

if (-not $Version -and $env:SKILL_VERSION) {
    $Version = $env:SKILL_VERSION
}
if (-not $Version -and $env:GOSR_VERSION) {
    $Version = $env:GOSR_VERSION
}
if (-not $TargetDir -and $env:GOSR_TARGET_DIR) {
    $TargetDir = $env:GOSR_TARGET_DIR
}

if (-not $TargetDir -and $env:SKILL_TARGET_DIR) {
    $TargetDir = $env:SKILL_TARGET_DIR
}
if (-not $Target -and $env:SKILL_TARGET) {
    $Target = $env:SKILL_TARGET
}
if (-not $Target) {
    $Target = "auto"
}
$Target = $Target.Trim().ToLowerInvariant()

function Get-HarnessSkillDir([string]$HarnessName) {
    switch ($HarnessName) {
        "antigravity" {
            if ($env:GEMINI_CONFIG_DIR) { return (Join-Path $env:GEMINI_CONFIG_DIR "skills\$SkillId") }
            return "$HOME\.gemini\config\skills\$SkillId"
        }
        "workbuddy" { return "$HOME\.workbuddy\skills\$SkillId" }
        "dsh" {
            if (Test-Path "$HOME\.dsh") { return "$HOME\.dsh\skills\$SkillId" }
            return "$HOME\.agents\skills\$SkillId"
        }
        "claude" { return "$HOME\.claude\skills\$SkillId" }
        "cursor" { return "$HOME\.cursor\skills\$SkillId" }
        "codex" { return "$HOME\.codex\skills\$SkillId" }
        "openclaw" { return "$HOME\.openclaw\skills\$SkillId" }
        "windsurf" { return "$HOME\.codeium\windsurf\skills\$SkillId" }
        "agents" { return "$HOME\.agents\skills\$SkillId" }
        "project" { return (Join-Path (Get-Location).Path ".agents\skills\$SkillId") }
        default { throw "Unsupported target harness: '$HarnessName'. Supported: auto, antigravity, workbuddy, dsh, claude, cursor, codex, openclaw, windsurf, agents, project, all (or pass -TargetDir <path>)." }
    }
}

function Detect-HarnessFromEnv {
    $envNames = [System.Environment]::GetEnvironmentVariables().Keys | ForEach-Object { $_.ToString().ToUpperInvariant() }
    if (($envNames | Where-Object { $_ -like "ANTIGRAVITY*" -or $_ -like "AGY_*" }) -or $env:GEMINI_CONFIG_DIR) {
        return "antigravity"
    }
    if ($envNames | Where-Object { $_ -like "WORKBUDDY*" }) { return "workbuddy" }
    if ($envNames | Where-Object { $_ -like "DSH_*" }) { return "dsh" }
    if ($env:CLAUDECODE -or ($envNames | Where-Object { $_ -like "CLAUDE_CODE*" })) { return "claude" }
    if ($envNames | Where-Object { $_ -like "CURSOR_*" }) { return "cursor" }
    if ($envNames | Where-Object { $_ -like "CODEX_*" }) { return "codex" }
    if ($envNames | Where-Object { $_ -like "OPENCLAW_*" }) { return "openclaw" }
    if ($envNames | Where-Object { $_ -like "WINDSURF_*" -or $_ -like "CODEIUM_*" }) { return "windsurf" }
    return $null
}

function Detect-HarnessFromParentProcess {
    try {
        $procMap = @{}
        Get-CimInstance Win32_Process -ErrorAction Stop | ForEach-Object {
            $procMap[[int]$_.ProcessId] = @{
                ParentId = [int]$_.ParentProcessId
                Name = [string]$_.Name
                Cmd = [string]$_.CommandLine
            }
        }
        $curPid = $PID
        for ($i = 0; $i -lt 8; $i++) {
            if (-not $procMap.ContainsKey($curPid)) { break }
            $parentId = $procMap[$curPid].ParentId
            if (-not $parentId -or $parentId -eq $curPid -or -not $procMap.ContainsKey($parentId)) { break }
            $info = "$($procMap[$parentId].Name) $($procMap[$parentId].Cmd)".ToLowerInvariant()
            if ($info -match "antigravity") { return "antigravity" }
            if ($info -match "workbuddy") { return "workbuddy" }
            if ($info -match "\bdsh\b|dsh\.exe") { return "dsh" }
            if ($info -match "\bclaude\b|claude-code") { return "claude" }
            if ($info -match "\bcursor\b") { return "cursor" }
            if ($info -match "\bcodex\b") { return "codex" }
            if ($info -match "openclaw") { return "openclaw" }
            if ($info -match "windsurf") { return "windsurf" }
            $curPid = $parentId
        }
    } catch {
        # Ignore WMI/CIM restrictions in sandboxed environments
    }
    return $null
}

function Get-InstalledHarnesses {
    $detected = @()
    $probes = @(
        @{ Name = "antigravity"; Path = "$HOME\.gemini\config" },
        @{ Name = "workbuddy";   Path = "$HOME\.workbuddy" },
        @{ Name = "dsh";         Path = "$HOME\.dsh" },
        @{ Name = "claude";      Path = "$HOME\.claude" },
        @{ Name = "cursor";      Path = "$HOME\.cursor" },
        @{ Name = "codex";       Path = "$HOME\.codex" },
        @{ Name = "openclaw";    Path = "$HOME\.openclaw" },
        @{ Name = "windsurf";    Path = "$HOME\.codeium\windsurf" },
        @{ Name = "agents";      Path = "$HOME\.agents" }
    )
    foreach ($item in $probes) {
        if (Test-Path $item.Path) {
            $detected += $item.Name
        }
    }
    return $detected
}

function Install-ToDir([string]$DestDir, [string]$Label) {
    Write-Host ""
    Write-Host "-> Installing for [$Label]: $DestDir" -ForegroundColor Cyan

    $parentDir = Split-Path -Parent $DestDir
    if (-not (Test-Path $parentDir)) {
        New-Item -ItemType Directory -Path $parentDir -Force | Out-Null
    }

    $gitCmd = Get-Command git -ErrorAction SilentlyContinue
    if ($gitCmd) {
        if (Test-Path (Join-Path $DestDir ".git")) {
            Write-Host "   [1/2] Updating existing repository via git..." -ForegroundColor Yellow
            if ($Version) {
                & git -C $DestDir fetch --tags origin
                if ($LASTEXITCODE -ne 0) { throw "git fetch failed in $DestDir" }
                & git -C $DestDir checkout --detach $Version
                if ($LASTEXITCODE -ne 0) { throw "git checkout $Version failed in $DestDir" }
            } else {
                & git -C $DestDir pull --ff-only
                if ($LASTEXITCODE -ne 0) { throw "git pull failed in $DestDir" }
            }
        } else {
            if (Test-Path $DestDir) {
                $backup = "${DestDir}.bak-$(Get-Date -Format 'yyyyMMddHHmmss')"
                Write-Host "   [1/2] Backing up existing directory to $backup ..." -ForegroundColor Yellow
                Move-Item -Path $DestDir -Destination $backup -Force
            }
            Write-Host "   [1/2] Cloning repository..." -ForegroundColor Yellow
            if ($Version) {
                & git clone --branch $Version --depth 1 $RepoUrl $DestDir
                if ($LASTEXITCODE -ne 0) { throw "git clone $Version failed for $DestDir" }
            } else {
                & git clone $RepoUrl $DestDir
                if ($LASTEXITCODE -ne 0) { throw "git clone failed for $DestDir" }
            }
        }
    } else {
        Write-Host "   [1/2] git not found, downloading verified Release archive from GitHub..." -ForegroundColor Yellow
        $tmpRoot = Join-Path $env:TEMP ("gosr-" + [Guid]::NewGuid().ToString("N"))
        New-Item -ItemType Directory -Path $tmpRoot -Force | Out-Null
        $backupDir = ""
        try {
            $relTag = $Version
            if (-not $relTag) {
                try {
                    $relMeta = Invoke-RestMethod -Uri $ApiLatestUrl -Headers @{ "Accept" = "application/vnd.github+json"; "User-Agent" = "$RepoName-installer" }
                    if ($relMeta -and $relMeta.tag_name) { $relTag = [string]$relMeta.tag_name }
                } catch {}
            }

            $zipFile = Join-Path $tmpRoot "pkg.zip"
            if ($relTag) {
                $normTag = if ($relTag.StartsWith("v")) { $relTag } else { "v$relTag" }
                $assetName = "$RepoName-$normTag.zip"
                $assetUrl = "https://github.com/$RepoOwner/$RepoName/releases/download/$normTag/$assetName"
                $sumsUrl = "https://github.com/$RepoOwner/$RepoName/releases/download/$normTag/SHA256SUMS.txt"
                $sumsFile = Join-Path $tmpRoot "SHA256SUMS.txt"
                Write-Host "   Downloading $assetName ..." -ForegroundColor Gray
                Invoke-WebRequest -Uri $assetUrl -OutFile $zipFile -UseBasicParsing
                Invoke-WebRequest -Uri $sumsUrl -OutFile $sumsFile -UseBasicParsing
                $expectedLine = Get-Content $sumsFile | Where-Object { $_ -match "\s+$([regex]::Escape($assetName))$" } | Select-Object -First 1
                if (-not $expectedLine) {
                    throw "SHA256SUMS.txt missing entry for $assetName"
                }
                $expectedHash = ($expectedLine -split '\s+')[0].ToLowerInvariant()
                $actualHash = (Get-FileHash -Path $zipFile -Algorithm SHA256).Hash.ToLowerInvariant()
                if ($actualHash -ne $expectedHash) {
                    throw "SHA256 mismatch for $assetName (expected $expectedHash, got $actualHash)"
                }
                Write-Host "   SHA256 verified OK." -ForegroundColor Green
            } else {
                Write-Host "   [Warning] No Release found; falling back to unverified main branch archive." -ForegroundColor Yellow
                Invoke-WebRequest -Uri $ZipUrl -OutFile $zipFile -UseBasicParsing
            }

            Expand-Archive -Path $zipFile -DestinationPath $tmpRoot -Force
            $extracted = Get-ChildItem -Path $tmpRoot -Directory | Where-Object { Test-Path (Join-Path $_.FullName "SKILL.md") } | Select-Object -First 1
            if (-not $extracted) {
                throw "Extracted folder with SKILL.md not found."
            }
            if (Test-Path $DestDir) {
                $backupDir = "${DestDir}.bak-$(Get-Date -Format 'yyyyMMddHHmmss')"
                Write-Host "   Backing up existing directory to $backupDir ..." -ForegroundColor Gray
                Move-Item -Path $DestDir -Destination $backupDir -Force
            }
            try {
                Move-Item -Path $extracted.FullName -Destination $DestDir -Force
            } catch {
                if ($backupDir -and (Test-Path $backupDir) -and -not (Test-Path $DestDir)) {
                    Move-Item -Path $backupDir -Destination $DestDir -Force
                }
                throw
            }
        } finally {
            Remove-Item -Path $tmpRoot -Recurse -Force -ErrorAction SilentlyContinue
        }
    }

    if (Test-Path (Join-Path $DestDir "SKILL.md")) {
        Write-Host "   [2/2] OK: Installed to $DestDir" -ForegroundColor Green
    } else {
        throw "Installation verification failed: SKILL.md not found in $DestDir"
    }
}

Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "   Installing GitHub-Open-Source-Release (Universal)" -ForegroundColor Cyan
Write-Host "========================================================" -ForegroundColor Cyan

$installPlan = @()
$detectReason = ""

if ($TargetDir) {
    $installPlan += @{ Label = "custom"; Dir = $TargetDir }
    $detectReason = "explicit -TargetDir / SKILL_TARGET_DIR"
} elseif ($Target -eq "all") {
    $installed = Get-InstalledHarnesses
    if ($installed.Count -eq 0) {
        $installed = @("agents")
    }
    foreach ($h in $installed) {
        $d = Get-HarnessSkillDir $h
        if (-not ($installPlan | Where-Object { $_.Dir -eq $d })) {
            $installPlan += @{ Label = $h; Dir = $d }
        }
    }
    $detectReason = "target=all (detected: $($installed -join ', '))"
} elseif ($Target -ne "auto") {
    $installPlan += @{ Label = $Target; Dir = (Get-HarnessSkillDir $Target) }
    $detectReason = "explicit -Target $Target"
} else {
    $chosen = Detect-HarnessFromEnv
    if ($chosen) {
        $detectReason = "active harness env ($chosen)"
    } else {
        $chosen = Detect-HarnessFromParentProcess
        if ($chosen) {
            $detectReason = "active harness parent process ($chosen)"
        }
    }

    if (-not $chosen) {
        $installed = Get-InstalledHarnesses
        if ($installed -contains "antigravity") {
            $chosen = "antigravity"
            $detectReason = "local Antigravity directory detected"
            $others = $installed | Where-Object { $_ -ne "antigravity" }
            if ($others.Count -gt 0) {
                Write-Host "[Info] Also detected harnesses: $($others -join ', '). Run with -Target all to install everywhere." -ForegroundColor Gray
            }
        } elseif ($installed.Count -gt 0) {
            $chosen = $installed[0]
            $detectReason = "local harness directory detected ($chosen)"
            if ($installed.Count -gt 1) {
                Write-Host "[Info] Multiple harnesses detected: $($installed -join ', '). Run with -Target all to install everywhere." -ForegroundColor Gray
            }
        } else {
            $chosen = "agents"
            $detectReason = "fallback to cross-agent standard (~/.agents/skills)"
        }
    }

    $installPlan += @{ Label = $chosen; Dir = (Get-HarnessSkillDir $chosen) }
}

Write-Host "Detection: $detectReason" -ForegroundColor Gray

foreach ($step in $installPlan) {
    Install-ToDir -DestDir $step.Dir -Label $step.Label
}

Write-Host ""
Write-Host "========================================================" -ForegroundColor Green
Write-Host "Done! Installed $($installPlan.Count) target(s)." -ForegroundColor Green
Write-Host "========================================================" -ForegroundColor Green
