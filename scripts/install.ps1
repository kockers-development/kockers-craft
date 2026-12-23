$ErrorActionPreference = "Stop"

$Repo = "kockers-development/kockers-craft"
$PluginDir = Join-Path $HOME ".gemini\config\plugins\kockers-craft"
$BackupRoot = Join-Path $HOME ".kockers-craft\backup"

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
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
$Tag = (Invoke-RestMethod -UseBasicParsing -Uri "https://api.github.com/repos/$Repo/releases/latest").tag_name
if ($Tag -notmatch '^v\d') { throw "Не удалось узнать последний релиз kockers-craft. Проверь сеть и повтори запуск." }
New-Item -ItemType Directory -Force -Path (Split-Path $PluginDir), $BackupRoot | Out-Null
$HasGit = [bool](Get-Command git -ErrorAction SilentlyContinue)

function Update-InPlace {
  git -C $PluginDir fetch --quiet --force origin "refs/tags/${Tag}:refs/tags/${Tag}"
  if ($LASTEXITCODE -ne 0) { throw "Не удалось скачать релиз $Tag. Проверь сеть и повтори запуск." }
  git -C $PluginDir merge-base --is-ancestor HEAD $Tag
  if ($LASTEXITCODE -ne 0) { return $false }
  git -C $PluginDir checkout --quiet HEAD -- dist
  if ($LASTEXITCODE -ne 0) { return $false }
  git -C $PluginDir checkout --quiet --detach $Tag
  return ($LASTEXITCODE -eq 0)
}

if ($HasGit -and (Test-Path (Join-Path $PluginDir ".git")) -and (Update-InPlace)) {
  Write-Host "kockers-craft обновлён до $Tag."
} else {
  $NewDir = Join-Path $BackupRoot ("new." + [Guid]::NewGuid().ToString("N"))
  New-Item -ItemType Directory -Path $NewDir | Out-Null
  try {
    Write-Host "Скачиваю kockers-craft $Tag..."
    $src = Join-Path $NewDir "plugin"
    if ($HasGit) {
      git -c advice.detachedHead=false clone --quiet --depth 1 --branch $Tag "https://github.com/$Repo.git" $src
      if ($LASTEXITCODE -ne 0) { throw "Не удалось скачать релиз $Tag. Проверь сеть и повтори запуск." }
    } else {
      $zipPath = Join-Path $NewDir "plugin.zip"
      Invoke-WebRequest -UseBasicParsing -Uri "https://github.com/$Repo/archive/refs/tags/$Tag.zip" -OutFile $zipPath
      Expand-Archive -Path $zipPath -DestinationPath $NewDir -Force
      $src = (Get-ChildItem $NewDir -Directory | Select-Object -First 1).FullName
    }
    $BackupDir = $null
    if (Test-Path $PluginDir) {
      $BackupDir = Join-Path $BackupRoot ("kockers-craft-" + (Get-Date -Format "yyyyMMdd-HHmmss") + "-$PID")
      try {
        [IO.Directory]::Move($PluginDir, $BackupDir)
      } catch {
        throw "Папка $PluginDir занята. Закрой агентов, которые используют kockers-craft, и повтори запуск. ($($_.Exception.Message))"
      }
      Write-Host "Прежняя папка сохранена: $BackupDir. Свои карточки перенеси оттуда из knowledge\."
    }
    try {
      [IO.Directory]::Move($src, $PluginDir)
    } catch {
      if ($BackupDir) { [IO.Directory]::Move($BackupDir, $PluginDir) }
      throw "Не удалось поставить новую версию, прежняя папка возвращена на место. ($($_.Exception.Message))"
    }
  } finally {
    Remove-Item $NewDir -Recurse -Force -ErrorAction SilentlyContinue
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