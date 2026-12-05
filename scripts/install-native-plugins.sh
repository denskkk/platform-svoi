#!/usr/bin/env bash
# Встановлює нативні плагіни Capacitor з scripts/native-plugins.json, робить cap sync, перевіряє й пушить у нову гілку.
# Запускати в ОКРЕМІЙ копії проєкту (НЕ в /var/www/...):
#   git clone https://github.com/denskkk/platform-svoi.git ~/platform-svoi-build && cd ~/platform-svoi-build
#   bash scripts/install-native-plugins.sh            # повний запуск
#   DRY_RUN=1 bash scripts/install-native-plugins.sh  # лише показати, що буде встановлено
# Нічого не форсує (--force не використовується); пакет, який не встановився, пропускається й потрапляє у звіт.
set -uo pipefail

unset NODE_ENV   # інакше npm пропустить devDependencies (tailwindcss, typescript) і збірка не піде
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
say() { printf '\n\033[1;36m== %s ==\033[0m\n' "$*"; }
die() { printf '\n\033[1;31mПОМИЛКА: %s\033[0m\n' "$*" >&2; exit 1; }

say "0/7 Перевірки"
case "$ROOT" in /var/www/*) die "Це робоча папка сайту ($ROOT). Зробіть окрему копію: git clone ... ~/platform-svoi-build";; esac
command -v git >/dev/null || die "git не знайдено"
command -v node >/dev/null || die "node не знайдено"
NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
[ "$NODE_MAJOR" -ge 20 ] || die "Потрібен Node.js 20+, зараз $(node -v)"
[ -z "$(git status --porcelain)" ] || die "У папці є незакомічені зміни. Використайте чисту копію."
echo "Папка: $ROOT   Node: $(node -v)   Гілка: $(git rev-parse --abbrev-ref HEAD)"

say "1/7 Залежності проєкту (npm ci)"
npm ci || die "npm ci не вдався"

say "2/7 Підбір сумісних версій"
PLAN="$(mktemp)"
node scripts/resolve-plugin-versions.mjs > "$PLAN" || die "не вдалося підібрати версії"
if [ "${DRY_RUN:-}" = "1" ]; then say "DRY_RUN: нічого не встановлено"; cat "$PLAN"; exit 0; fi

say "3/7 Нова гілка"
BR="add-native-plugins-$(date +%Y%m%d-%H%M)"
git checkout -b "$BR" || die "не вдалося створити гілку"

say "4/7 Встановлення плагінів (по одному)"
FAILED=(); SKIPPED=(); UNVERIFIED=()
while read -r NAME VER STATUS; do
  [ -n "${NAME:-}" ] || continue
  if [ "$STATUS" = "none" ]; then SKIPPED+=("$NAME"); continue; fi
  [ "$STATUS" = "unverified" ] && UNVERIFIED+=("$NAME@$VER")
  if npm install "$NAME@$VER" >/tmp/npm-plugin.log 2>&1; then echo "  ✔ $NAME@$VER"; else echo "  ✖ $NAME@$VER"; tail -3 /tmp/npm-plugin.log | sed 's/^/      /'; FAILED+=("$NAME"); fi
done < "$PLAN"

say "5/7 cap sync (перенос плагінів в ios/ і android/)"
npx cap sync || echo "УВАГА: cap sync завершився з помилкою — див. вище"

say "6/7 Перевірки"
npm run check:plugins || true
echo "-- Перевірка, що package-lock.json узгоджений (npm ci з нуля)"
rm -rf node_modules
npm ci >/tmp/npm-ci-verify.log 2>&1 && echo "  ✔ npm ci пройшов" || { echo "  ✖ npm ci не пройшов:"; tail -5 /tmp/npm-ci-verify.log; die "lock-файл неузгоджений — нічого не відправляю"; }

say "7/7 Коміт і відправка"
git add package.json package-lock.json ios android
git commit -q -m "Add native Capacitor plugins" || die "нічого комітити"
if git push -u origin "$BR"; then PUSHED="так"; else PUSHED="НІ"; fi

say "ПІДСУМОК"
echo "Гілка: $BR   Відправлено в GitHub: $PUSHED"
[ ${#FAILED[@]} -gt 0 ] && echo "Не встановилось: ${FAILED[*]}"
[ ${#SKIPPED[@]} -gt 0 ] && echo "Пропущено (немає сумісної версії): ${SKIPPED[*]}"
[ ${#UNVERIFIED[@]} -gt 0 ] && echo "Без перевіреної сумісності: ${UNVERIFIED[*]}"
if [ "$PUSHED" = "НІ" ]; then
  echo "Не вдалося запушити: немає прав на запис у GitHub. Виконайте 'gh auth login' (або налаштуйте токен) і повторіть: git push -u origin $BR"
fi
echo "Далі: створіть Pull Request з гілки $BR в main (або надішліть цей підсумок мені). Збирає застосунок інша людина за docs/BUILD_RELEASE.md."
