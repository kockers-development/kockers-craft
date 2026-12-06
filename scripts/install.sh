#!/usr/bin/env sh
set -eu

REPO="kockers-development/kockers-craft"
PLUGIN_DIR="${HOME}/.gemini/config/plugins/kockers-craft"
AGENTS_SKILLS_DIR="${HOME}/.agents/skills"
TARGET_SKILL_DIR="${AGENTS_SKILLS_DIR}/kockers-craft"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js 20+ не найден в PATH. Установи Node.js и повтори запуск." >&2
  exit 1
fi

NODE_MAJOR="$(node -p "process.versions.node.split('.')[0]")"
if [ "$NODE_MAJOR" -lt 20 ]; then
  echo "Требуется Node.js 20 или новее (найдена $(node -v))." >&2
  exit 1
fi

mkdir -p "$(dirname "$PLUGIN_DIR")" "$AGENTS_SKILLS_DIR"

if command -v git >/dev/null 2>&1; then
  if [ -d "$PLUGIN_DIR/.git" ]; then
    echo "Обновляю kockers-craft..."
    git -C "$PLUGIN_DIR" pull --ff-only
  else
    rm -rf "$PLUGIN_DIR"
    echo "Устанавливаю kockers-craft из GitHub..."
    git clone --depth 1 "https://github.com/${REPO}.git" "$PLUGIN_DIR"
  fi
else
  TMP_DIR="$(mktemp -d)"
  trap 'rm -rf "$TMP_DIR"' EXIT
  echo "Скачиваю архив kockers-craft..."
  curl -fsSL "https://github.com/${REPO}/archive/refs/heads/main.tar.gz" | tar -xz -C "$TMP_DIR"
  rm -rf "$PLUGIN_DIR"
  mv "$TMP_DIR/kockers-craft-main" "$PLUGIN_DIR"
fi

rm -rf "$TARGET_SKILL_DIR"
cp -R "${PLUGIN_DIR}/skills/kockers-craft" "$TARGET_SKILL_DIR"

echo "Готово: $PLUGIN_DIR"
echo "Скилл kockers-craft скопирован в ${TARGET_SKILL_DIR}"
echo "Локальный дашборд: node \"${PLUGIN_DIR}/dist/cli.mjs\" ui"
echo "Перезапусти Antigravity — MCP-сервер, хук и дашборд Kockers Craft появятся автоматически."
