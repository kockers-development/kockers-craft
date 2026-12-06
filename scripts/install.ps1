$ErrorActionPreference = "Stop"

$Repo = "kockers-development/kockers-craft"
$PluginDir = Join-Path $HOME ".gemini\config\plugins\kockers-craft"
$AgentsSkillsDir = Join-Path $HOME ".agents\skills"
$TargetSkillDir = Join-Path $AgentsSkillsDir "kockers-craft"

function Require-Node {
  if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    throw "Node.js 20+ не найден в PATH. Установи Node.js и повтори запуск."
  }
  $major = [int]((node -v).TrimStart('v').Split('.')[0])
  if ($major -lt 20) {
    throw "Требуется Node.js 20 или новее (найдена $(node -v))."
  }
}

Require-Node
New-Item -ItemType Directory -Force -Path (Split-Path $PluginDir), $AgentsSkillsDir | Out-Null

if ((Get-Command git -ErrorAction SilentlyContinue) -and (Test-Path (Join-Path $PluginDir ".git"))) {
  Write-Host "Обновляю kockers-craft..."
  git -C $PluginDir pull --ff-only
} elseif ((Get-Command git -ErrorAction SilentlyContinue) -and (-not (Test-Path $PluginDir))) {
  Write-Host "Устанавливаю kockers-craft из GitHub..."
  git clone --depth 1 "https://github.com/$Repo.git" $PluginDir
} else {
  $zipPath = Join-Path $env:TEMP "kockers-craft-main.zip"
  $extractDir = Join-Path $env:TEMP "kockers-craft-extract"
  try {
    Write-Host "Скачиваю архив kockers-craft..."
    Invoke-WebRequest -UseBasicParsing -Uri "https://github.com/$Repo/archive/refs/heads/main.zip" -OutFile $zipPath
    if (Test-Path $extractDir) { Remove-Item $extractDir -Recurse -Force }
    Expand-Archive -Path $zipPath -DestinationPath $extractDir -Force
    $src = Join-Path $extractDir "kockers-craft-main"
    New-Item -ItemType Directory -Force -Path "$PluginDir\assets", "$PluginDir\dist", "$PluginDir\skills" | Out-Null
    Copy-Item "$src\plugin.json", "$src\mcp_config.json", "$src\hooks.json", "$src\README.md", "$src\LICENSE", "$src\SECURITY.md" "$PluginDir\" -Force
    Copy-Item "$src\assets\*" "$PluginDir\assets\" -Recurse -Force
    Copy-Item "$src\dist\*" "$PluginDir\dist\" -Recurse -Force
    Copy-Item "$src\skills\*" "$PluginDir\skills\" -Recurse -Force
    if (Test-Path "$src\knowledge") {
      Copy-Item "$src\knowledge" "$PluginDir\" -Recurse -Force
    }
  } finally {
    Remove-Item $zipPath -Force -ErrorAction SilentlyContinue
    Remove-Item $extractDir -Recurse -Force -ErrorAction SilentlyContinue
  }
}

if (Test-Path $TargetSkillDir) { Remove-Item $TargetSkillDir -Recurse -Force }
Copy-Item "$PluginDir\skills\kockers-craft" $TargetSkillDir -Recurse -Force

Write-Host "Готово: $PluginDir"
Write-Host "Скилл kockers-craft скопирован в $TargetSkillDir"
Write-Host "Локальный дашборд: node `"$PluginDir\dist\cli.mjs`" ui"
Write-Host "Перезапусти Antigravity — MCP-сервер, хук и дашборд Kockers Craft появятся автоматически."
