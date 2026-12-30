param(
    [switch]$Install,
    [switch]$CheckOnly
)

$ErrorActionPreference = "Continue"
$script:HasErrors = $false

# Default to non-invasive check-only unless -Install is explicitly passed
$DoInstall = $Install.IsPresent -and (-not $CheckOnly.IsPresent)

Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "   GitHub-Open-Source-Release 本地环境自检与准备" -ForegroundColor Cyan
Write-Host "========================================================" -ForegroundColor Cyan

function Refresh-SessionPath {
    $machinePath = [Environment]::GetEnvironmentVariable("Path", "Machine")
    $userPath = [Environment]::GetEnvironmentVariable("Path", "User")
    $env:Path = @($machinePath, $userPath) -join ";"
}

function Find-GhExe {
    $cmd = Get-Command gh -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    $candidates = @(
        "C:\Program Files\GitHub CLI\gh.exe",
        "C:\ProgramData\chocolatey\bin\gh.exe",
        "$env:LOCALAPPDATA\Programs\GitHub CLI\gh.exe"
    )
    foreach ($p in $candidates) {
        if (Test-Path $p) { return $p }
    }
    return $null
}

function Install-Tool($name, $chocoPkg, $wingetId, $fallbackUrl) {
    if (-not $DoInstall) {
        Write-Host "  [缺失] $name（默认仅检测；如需自动安装请加 -Install，或手动安装: $fallbackUrl）" -ForegroundColor Yellow
        return $false
    }
    Write-Host "  [安装中] 正在尝试自动安装 $name ..." -ForegroundColor Yellow
    if (Get-Command choco -ErrorAction SilentlyContinue) {
        try {
            & choco install $chocoPkg -y --no-progress
            if ($LASTEXITCODE -eq 0) {
                Refresh-SessionPath
                return $true
            }
        } catch {}
    }
    if (Get-Command winget -ErrorAction SilentlyContinue) {
        try {
            & winget install --id $wingetId -e --accept-source-agreements --accept-package-agreements
            if ($LASTEXITCODE -eq 0) {
                Refresh-SessionPath
                return $true
            }
        } catch {}
    }
    Write-Host "  [提示] 自动安装 $name 未成功，请手动下载安装: $fallbackUrl" -ForegroundColor Red
    return $false
}

# 1. Git
$gitCmd = Get-Command git -ErrorAction SilentlyContinue
if ($gitCmd) {
    Write-Host "[1/5] Git: OK ($(& git --version))" -ForegroundColor Green
} else {
    Write-Host "[1/5] Git: 未安装" -ForegroundColor Yellow
    $installed = Install-Tool "Git" "git" "Git.Git" "https://git-scm.com/download/win"
    $gitCmd = Get-Command git -ErrorAction SilentlyContinue
    if ($installed -and $gitCmd) {
        Write-Host "  ✓ Git 安装成功: $(& git --version)" -ForegroundColor Green
    } else {
        $script:HasErrors = $true
    }
}

# 2. Node.js >= 18
$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if ($nodeCmd) {
    $nodeVer = (& node -v).Trim()
    $major = [int]($nodeVer.TrimStart('v').Split('.')[0])
    if ($major -ge 18) {
        Write-Host "[2/5] Node.js: OK ($nodeVer)" -ForegroundColor Green
    } else {
        Write-Host "[2/5] Node.js 版本过低 ($nodeVer < v18)" -ForegroundColor Yellow
        $installed = Install-Tool "Node.js LTS" "nodejs-lts" "OpenJS.NodeJS.LTS" "https://nodejs.org/"
        $nodeCmd = Get-Command node -ErrorAction SilentlyContinue
        if ($installed -and $nodeCmd) {
            $newVer = (& node -v).Trim()
            $newMajor = [int]($newVer.TrimStart('v').Split('.')[0])
            if ($newMajor -ge 18) {
                Write-Host "  ✓ Node.js 升级成功: $newVer" -ForegroundColor Green
            } else {
                Write-Host "  ✗ 升级后 Node.js 版本仍低于 v18 ($newVer)" -ForegroundColor Red
                $script:HasErrors = $true
            }
        } else {
            $script:HasErrors = $true
        }
    }
} else {
    Write-Host "[2/5] Node.js: 未安装（内置脚本需要 Node >= 18）" -ForegroundColor Yellow
    $installed = Install-Tool "Node.js LTS" "nodejs-lts" "OpenJS.NodeJS.LTS" "https://nodejs.org/"
    $nodeCmd = Get-Command node -ErrorAction SilentlyContinue
    if (-not ($installed -and $nodeCmd)) { $script:HasErrors = $true }
}

# 3. GitHub CLI (gh)
$ghExe = Find-GhExe
if ($ghExe) {
    $ghVer = (& $ghExe --version | Select-Object -First 1)
    Write-Host "[3/5] GitHub CLI: OK ($ghVer -> $ghExe)" -ForegroundColor Green
} else {
    Write-Host "[3/5] GitHub CLI (gh): 未安装" -ForegroundColor Yellow
    $installed = Install-Tool "GitHub CLI" "gh" "GitHub.cli" "https://cli.github.com/"
    $ghExe = Find-GhExe
    if ($installed -and $ghExe) {
        Write-Host "  ✓ GitHub CLI 安装成功: $ghExe" -ForegroundColor Green
    } else {
        $script:HasErrors = $true
    }
}

# 4. gh auth & scopes
Write-Host "[4/5] 正在核验 GitHub CLI 授权与权限..." -ForegroundColor Cyan
if ($ghExe) {
    $authOut = (& $ghExe auth status 2>&1 | Out-String)
    if ($LASTEXITCODE -eq 0) {
        Write-Host "  ✓ gh 已登录" -ForegroundColor Green
        $authOut.Trim().Split("`n") | ForEach-Object { Write-Host "    $_" -ForegroundColor Gray }
        if ($authOut -match "Token scopes:") {
            $hasRepo = $authOut -match "\brepo\b"
            $hasWorkflow = $authOut -match "\bworkflow\b"
            if (-not $hasRepo -or -not $hasWorkflow) {
                Write-Host "  ✗ 缺少 repo 或 workflow 权限（推送 .github/workflows/release.yml 需要 workflow 权限）" -ForegroundColor Red
                Write-Host "    请执行: `"$ghExe`" auth refresh -s repo,workflow" -ForegroundColor Yellow
                $script:HasErrors = $true
            } else {
                Write-Host "  ✓ Token scopes 包含 repo 与 workflow" -ForegroundColor Green
            }
        } else {
            Write-Host "  ℹ 未检测到经典 Token scopes 行（可能为 Fine-grained Token，请确保已授予 Contents 与 Workflows 读写权限）" -ForegroundColor Gray
        }
    } else {
        Write-Host "  ✗ gh 尚未登录，请执行一次: `"$ghExe`" auth login" -ForegroundColor Red
        $script:HasErrors = $true
    }
} else {
    Write-Host "  ✗ 无法核验 gh 授权（gh 未就绪）" -ForegroundColor Red
    $script:HasErrors = $true
}

# 5. Git identity
Write-Host "[5/5] 正在核验 Git 提交身份..." -ForegroundColor Cyan
if ($gitCmd) {
    $gitName = (& git config user.name 2>$null)
    $gitEmail = (& git config user.email 2>$null)
    if ($gitName -and $gitEmail) {
        Write-Host "  ✓ Git 提交身份: $gitName <$gitEmail>" -ForegroundColor Green
    } else {
        Write-Host "  ✗ 未配置 Git user.name / user.email，请先执行 git config --global 设置。" -ForegroundColor Red
        $script:HasErrors = $true
    }
    $isGitRepo = (& git rev-parse --is-inside-work-tree 2>$null)
    if ($isGitRepo -eq "true") {
        & git symbolic-ref -q HEAD >$null 2>&1
        if ($LASTEXITCODE -ne 0) {
            Write-Host "  ⚠ 警告: 当前 Git 仓库处于 Detached HEAD 游离状态，推送 main 前请先切换分支。" -ForegroundColor Yellow
        }
    }
} else {
    Write-Host "  ✗ 无法核验 Git 提交身份（git 未安装）" -ForegroundColor Red
    $script:HasErrors = $true
}

Write-Host "========================================================" -ForegroundColor Cyan
if ($nodeCmd -and $env:DISABLE_UPDATE_CHECK -ne '1') {
    $updateScript = Join-Path $PSScriptRoot "check-update.mjs"
    if (Test-Path $updateScript) {
        try { & node $updateScript } catch {}
    }
}
if ($script:HasErrors) {
    Write-Host "结果: 环境自检未完全通过，请按上述提示处理。" -ForegroundColor Red
    exit 1
}
Write-Host "结果: 环境自检全部通过！" -ForegroundColor Green
exit 0
