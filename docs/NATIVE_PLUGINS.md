# Нативні плагіни: реєстр і чек-лист

Мета: один раз зібрати застосунок із усіма плагінами, далі розвивати функції лише через VPS (`bash scripts/release-vps.sh`).
Застосунок — оболонка Capacitor: вебчастина оновлюється з сервера, а **нативна частина змінюється тільки новою збіркою**.

Перевірити, чого бракує: `npm run check:plugins` (список — у `scripts/check-plugins.mjs`).

## Встановлення (один раз) — одним скриптом
Список плагінів лежить у `scripts/native-plugins.json`. Скрипт сам підбирає версії, сумісні з нашим Capacitor 7, ставить плагіни по одному,
робить `cap sync`, перевіряє `package-lock.json` і пушить окрему гілку. Запускати в **окремій копії** (не в `/var/www/sviy`):
```bash
cd ~
git clone https://github.com/denskkk/platform-svoi.git platform-svoi-build
cd platform-svoi-build
DRY_RUN=1 bash scripts/install-native-plugins.sh   # спершу лише показати план (нічого не змінює)
bash scripts/install-native-plugins.sh             # потім повний запуск
```
У кінці скрипт друкує підсумок: що встановлено, що пропущено (немає сумісної версії), що не пройшло. Далі створити Pull Request з нової гілки в `main`.
Якщо `git push` не має прав — виконати `gh auth login` (або налаштувати токен GitHub) і повторити команду `git push`, яку покаже скрипт.
`--force` не використовується. Перевірка після: `npm run check:plugins`.

## Важливо про iOS (Swift Package Manager)
iOS-проєкт зібраний на SPM. Плагін **без `Package.swift`** `cap sync` пропускає (попередження `does not have a Package.swift` / `not compatible with SPM`),
і на iPhone він не працює («plugin is not implemented»). Тому в списку лише плагіни з підтримкою SPM; скрипт підбору перевіряє це сам.
Не підійшли й вилучені зі списку: `@aparajita/capacitor-biometric-auth@9` (замінено на `@capgo/capacitor-native-biometric@7`) і
`@capacitor-community/speech-recognition@7` (голосовий ввід — пізніше, окремо). `@capacitor/motion` не має нативного коду (працює через браузерний API), у `cap sync` його немає — це нормально.
Після кожного `npx cap sync` перевіряти, що **немає** рядків `[warn] ... Package.swift`.

## Уже прописано в репозиторії (збірка підхопить сама)
- iOS `Info.plist` + `en/uk InfoPlist.strings`: камера, мікрофон, галерея (читання й збереження), геолокація, Face ID, контакти, рух, розпізнавання мови; фоновий режим `remote-notification`.
- Android `AndroidManifest.xml`: мережа, вібрація, сповіщення, геолокація, біометрія, контакти (+ камера й мікрофон уже були).
- iOS Associated Domains (посилання-запрошення) і портретне блокування.

## Що потрібно зробити руками під час збірки (один раз)
**iOS (Xcode → Signing & Capabilities):**
1. Додати **Push Notifications** і **Background Modes → Remote notifications**.
2. Додати **Sign in with Apple** (якщо буде вхід через Apple).
3. У Apple Developer створити ключ **APNs** (.p8) і завантажити його у Firebase.
4. Покласти `GoogleService-Info.plist` у `ios/App/App/`.

**Android:**
1. Покласти `google-services.json` у `android/app/`.
2. Переконатися, що Gradle застосовує плагін `com.google.gms.google-services` (його додає `cap sync` для push-плагіна; перевірити збірку).

**Play Console / App Store:** у формах про дані (Data safety / App Privacy) вказати геолокацію, контакти й push — дозволи оголошені в збірці.

## Як користуватися плагіном після збірки (без нової збірки)
Код, що викликає плагін, — звичайний вебкод (`src/…`), він оновлюється через VPS. Перед викликом перевіряти наявність функції:
`Capacitor.isPluginAvailable('Haptics')` (із `@capacitor/core`); у браузері або в старій збірці плагіна немає — тоді пропускати виклик, а не падати.
Новий плагін, якого немає в цьому списку, **потребує нової збірки**.

## Свідомо не додано
Платежі (Apple Pay, Google Pay, Stripe), фонова геолокація, Bluetooth, NFC — потребують окремого рішення й додаткових перевірок у магазинах.
