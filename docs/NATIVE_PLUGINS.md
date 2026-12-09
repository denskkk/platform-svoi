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

## Что уже работает на плагинах (веб-код, доезжает через VPS)
Весь код лежит в `src/lib/native.ts` (обёртки) и `src/components/layout/NativeBoot.tsx` (запуск). Без плагина в сборке функция молча отключается, в браузере ничего не ломается.

| Плагин | Что делает в приложении | Где в коде |
|---|---|---|
| app | ссылки из шаринга открывают нужный экран; кнопка «назад» на Android; число на иконке при возврате в приложение | NativeBoot |
| share, clipboard | системное «Поделиться» и копирование ссылок (посты, профили, компании, объявления, QR) | `nativeShare`, `copyText` |
| haptics | отклик на действия (рядом со сканером, шейком, обновлением) | `haptic` |
| network | баннер «Нет интернета» | NativeBoot |
| keyboard, status-bar, splash-screen | без панели над клавиатурой, тёмный текст на жёлтом, сплэш скрывается сам | NativeBoot |
| badge | число непрочитанных (уведомления + сообщения) на иконке | `setBadge` |
| app-update | баннер «Доступна новая версия» со ссылкой в стор | `checkAppUpdate` |
| in-app-review | запрос оценки после 6 запусков, не чаще раза в 90 дней | `maybeAskReview` |
| keep-awake | экран не гаснет на странице QR | `keepAwake` |
| geolocation | кнопка «Определить место» в бизнес-анкете | `currentPosition` |
| push-notifications | push на каждое новое уведомление и сообщение, тап открывает нужный экран | `ensurePush`, `src/lib/push.ts` |
| barcode-scanner | «Сканировать QR» в `/menu/app` | `scanQr` |
| contacts | «Пригласить из контактов» → SMS с реф-ссылкой | `pickContacts` |
| native-biometric | вход по Face ID/отпечатку, пароль в Keychain/Keystore | `biometricLogin` |
| motion | бизнес: встряхнуть телефон → создание счёта (включается в `/menu/app`) | `watchShake` |
| browser | внешние ссылки во встроенном окне | `openExternal` |

Ещё установлены и ждут применения (подключать только веб-кодом, пересборка не нужна): camera, filesystem, device, dialog, toast, action-sheet, text-zoom, preferences, local-notifications, screen-orientation, app-launcher, apple-sign-in.

## Push: что нужно положить на VPS (один раз)
Без ключей код ничего не отправляет и ничего не ломает. В `.env` на VPS:
- iOS (APNs, ключ .p8 из Apple Developer → Keys → Apple Push Notifications service): `APNS_KEY_P8` (содержимое файла; переводы строк можно писать как `\n`), `APNS_KEY_ID`, `APPLE_TEAM_ID`; для тестовой сборки TestFlight/Xcode добавить `APNS_SANDBOX=1`; `APNS_BUNDLE_ID` по умолчанию `com.sviy-dlya-svoih.ios`.
- Android (FCM): Firebase → Project settings → Service accounts → Generate new private key → весь JSON одной строкой в `FIREBASE_SERVICE_ACCOUNT_JSON`.
- В сборку: `GoogleService-Info.plist` (iOS), `google-services.json` (Android), в Xcode включить Push Notifications и Background Modes → Remote notifications.
После правки `.env`: `pm2 reload sviy --update-env`. Миграция `20261206_push_devices.sql` применится через `bash scripts/release-vps.sh`.

## Что отдать сборщику (одно обновление приложения)
1. `git pull`, `npm ci`, `npx cap sync`: в выводе не должно быть `Package.swift` предупреждений.
2. Положить Firebase-файлы, включить Push и Background Modes в Xcode, загрузить APNs-ключ в Firebase (если используем FCM для iOS) или использовать прямой APNs-ключ из env.
3. Поднять iOS Build (больше 15) и Android versionCode (больше 9), собрать и выложить.
4. Проверка на телефоне: открыть `/menu/app` (должен быть пункт «Можливості застосунку»), отсканировать QR, войти с паролем и согласиться на Face ID, выйти и войти кнопкой Face ID, отправить сообщение с другого аккаунта при свёрнутом приложении (должен прийти push).

## Защита от падений Android (2026-12-09) — для билдера
В `main` добавлено (требует новой Android-сборки, versionCode выше 11):
- `MainActivity.java`: если Android убивает процесс WebView (нехватка памяти / сбой Chromium), экран пересоздаётся, а не закрывается всё приложение (до 3 раз за минуту). Использует `BridgeWebViewClient` и `bridge.setWebViewClient(...)`. Если сборка не компилируется на этом месте, сообщите, поправим под вашу версию Capacitor.
- `proguard-rules.pro`: keep-правила для плагинов Capacitor (R8 в релизе мог вырезать нужные классы).
- iOS: `AppDelegate.swift` пересылает токен APNs, в `App.entitlements` добавлен `aps-environment` (нужно включить Push для App ID и перегенерировать профили).
