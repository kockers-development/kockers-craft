$ErrorActionPreference = "Stop"

$Repo = "kockers-development/kockers-craft"
$PluginDir = Join-Path $HOME ".gemini\config\plugins\kockers-craft"

function Require-Node {
  if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    throw "Node.js 22.4+ не найден в PATH. Установи Node.js и повтори запуск."
  }
  $ver = (node -v).TrimStart('v').Split('.')
  if ([int]$ver[0] -lt 22 -or ([int]$ver[0] -eq 22 -and [int]$ver[1] -lt 4)) {
    throw "Требуется Node.js 22.4 или новее (найдена $(node -v))."
  }
}

Require-Node
New-Item -ItemType Directory -Force -Path (Split-Path $PluginDir) | Out-Null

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

node "$PluginDir\dist\cli.mjs" setup --apply
if ($LASTEXITCODE -ne 0) { throw "craft setup завершился с ошибкой ($LASTEXITCODE)." }

$BinDir = Join-Path $HOME ".local\bin"
$EnvKey = [Microsoft.Win32.Registry]::CurrentUser.OpenSubKey("Environment", $true)
$UserPath = [string]$EnvKey.GetValue("Path", "", [Microsoft.Win32.RegistryValueOptions]::DoNotExpandEnvironmentNames)
if (-not (($UserPath -split ';') -contains $BinDir)) {
  $EnvKey.SetValue("Path", ((@($UserPath, $BinDir) | Where-Object { $_ }) -join ';'), [Microsoft.Win32.RegistryValueKind]::ExpandString)
  [Environment]::SetEnvironmentVariable("KOCKERS_CRAFT_PATH_REFRESH", "1", "User")
  [Environment]::SetEnvironmentVariable("KOCKERS_CRAFT_PATH_REFRESH", $null, "User")
  Write-Host "$BinDir добавлен в PATH пользователя — открой новый терминал, чтобы команда craft заработала."
}
$EnvKey.Close()

Write-Host "Готово: $PluginDir"
Write-Host "Локальный дашборд: craft ui"
Write-Host "Перезапусти агентов — MCP-сервер, скилл и хук Kockers Craft подхватятся автоматически."