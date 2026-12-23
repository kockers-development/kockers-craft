#!/usr/bin/env sh
set -eu

REPO="kockers-development/kockers-craft"
PLUGIN_DIR="${HOME}/.gemini/config/plugins/kockers-craft"
BIN_DIR="${HOME}/.local/bin"
BACKUP_ROOT="${HOME}/.kockers-craft/backup"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js 22.4+ не найден в PATH. Установи Node.js и повтори запуск." >&2
  exit 1
fi

if ! node -e 'const [a,b]=process.versions.node.split(".").map(Number); process.exit(a>22||(a===22&&b>=4)?0:1)'; then
  echo "Требуется Node.js 22.4 или новее (найдена $(node -v))." >&2
  exit 1
fi

TAG="$(curl -fsSLI -o /dev/null -w '%{url_effective}' "https://github.com/${REPO}/releases/latest")"
TAG="${TAG##*/}"
case "$TAG" in
  v[0-9]*) ;;
  *) echo "Не удалось узнать последний релиз kockers-craft. Проверь сеть и повтори запуск." >&2; exit 1 ;;
esac

mkdir -p "$(dirname "$PLUGIN_DIR")" "$BACKUP_ROOT"

update_in_place() {
  git -C "$PLUGIN_DIR" fetch --quiet --force origin "refs/tags/${TAG}:refs/tags/${TAG}" || exit 1
  git -C "$PLUGIN_DIR" merge-base --is-ancestor HEAD "$TAG" || return 1
  git -C "$PLUGIN_DIR" checkout --quiet HEAD -- dist || return 1
  git -C "$PLUGIN_DIR" checkout --quiet --detach "$TAG" 2>/dev/null
}

if command -v git >/dev/null 2>&1 && [ -d "$PLUGIN_DIR/.git" ] && update_in_place; then
  echo "kockers-craft обновлён до ${TAG}."
else
  NEW_DIR="$(mktemp -d "${BACKUP_ROOT}/new.XXXXXX")"
  trap 'rm -rf "$NEW_DIR"' EXIT
  echo "Скачиваю kockers-craft ${TAG}..."
  if command -v git >/dev/null 2>&1; then
    git -c advice.detachedHead=false clone --quiet --depth 1 --branch "$TAG" "https://github.com/${REPO}.git" "$NEW_DIR/plugin"
  else
    mkdir "$NEW_DIR/plugin"
    curl -fsSL -o "$NEW_DIR/plugin.tar.gz" "https://github.com/${REPO}/archive/refs/tags/${TAG}.tar.gz"
    tar -xzf "$NEW_DIR/plugin.tar.gz" -C "$NEW_DIR/plugin" --strip-components=1
  fi
  BACKUP_DIR=""
  if [ -e "$PLUGIN_DIR" ] || [ -L "$PLUGIN_DIR" ]; then
    BACKUP_DIR="${BACKUP_ROOT}/kockers-craft-$(date +%Y%m%d-%H%M%S)-$$"
    mv "$PLUGIN_DIR" "$BACKUP_DIR"
    echo "Прежняя папка сохранена: ${BACKUP_DIR}. Свои карточки перенеси оттуда из knowledge/."
  fi
  if ! mv "$NEW_DIR/plugin" "$PLUGIN_DIR"; then
    if [ -n "$BACKUP_DIR" ]; then mv "$BACKUP_DIR" "$PLUGIN_DIR"; fi
    echo "Не удалось поставить новую версию, прежняя папка возвращена на место." >&2
    exit 1
  fi
fi

node "${PLUGIN_DIR}/dist/cli.mjs" setup --apply

case ":${PATH}:" in
  *":${BIN_DIR}:"*) ;;
  *) echo "Добавь в профиль оболочки: export PATH=\"${BIN_DIR}:\$PATH\"" ;;
esac

echo "Готово: $PLUGIN_DIR"
echo "Локальный дашборд: craft ui"
echo "Перезапусти агентов — MCP-сервер, скилл и хук Kockers Craft подхватятся автоматически."
