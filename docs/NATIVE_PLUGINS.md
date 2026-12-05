# Нативні плагіни: реєстр і чек-лист

Мета: один раз зібрати застосунок із усіма плагінами, далі розвивати функції лише через VPS (`bash scripts/release-vps.sh`).
Застосунок — оболонка Capacitor: вебчастина оновлюється з сервера, а **нативна частина змінюється тільки новою збіркою**.

Перевірити, чого бракує: `npm run check:plugins` (список — у `scripts/check-plugins.mjs`).

## Встановлення (один раз, на комп'ютері зі збіркою)
```bash
git pull origin main
npm install @capacitor/app@7 @capacitor/app-launcher@7 @capacitor/browser@7 @capacitor/camera@7 @capacitor/clipboard@7 @capacitor/device@7 @capacitor/dialog@7 @capacitor/filesystem@7 @capacitor/geolocation@7 @capacitor/haptics@7 @capacitor/keyboard@7 @capacitor/local-notifications@7 @capacitor/motion@7 @capacitor/network@7 @capacitor/preferences@7 @capacitor/push-notifications@7 @capacitor/screen-orientation@7 @capacitor/share@7 @capacitor/splash-screen@7 @capacitor/status-bar@7 @capacitor/toast@7 @capacitor/action-sheet@7 @capacitor/text-zoom@7
npm install @capacitor/barcode-scanner
npm install @capawesome/capacitor-badge @capawesome/capacitor-app-update @capacitor-community/in-app-review @capacitor-community/keep-awake @capacitor-community/speech-recognition @aparajita/capacitor-biometric-auth @capacitor-community/apple-sign-in @capacitor-community/contacts
npx cap sync
npm run check:plugins
git add package.json package-lock.json ios android && git commit -m "Add native plugins" && git push
```
Якщо `npm` пише про несумісні версії — не форсувати (`--force` не використовувати), надіслати текст помилки. `package-lock.json` обов'язково комітити: на VPS стоїть `npm ci`.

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
