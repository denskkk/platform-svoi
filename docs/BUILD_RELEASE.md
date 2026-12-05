# Збірка й випуск застосунку (iOS + Android): інструкція «клонував → зібрав → виклав»

Застосунок — оболонка Capacitor 7: екрани тягнуться з сайту (`https://sviydlyasvoih.com.ua`), тому **вебчастина оновлюється через VPS**
(`bash scripts/release-vps.sh`). **Нова збірка потрібна, лише коли змінюється нативна частина**: плагіни, дозволи, іконки, версія.

## 0. Що потрібно мати
- Mac з Xcode (для iOS) і Android Studio (для Android; можна й на Windows/Linux/Mac). Node.js 20+ і Git.
- Обліковий запис Apple Developer і Google Play Console.
- Підписи: Apple-сертифікати в Xcode (Automatic signing), для Android — `release-keystore.jks` і `android/key.properties` (приклад: `android/key.properties.example`). Ці файли **не в репозиторії** — зберігає власник акаунтів.
- Файли Firebase (потрібні для пушів), **не в репозиторії**: `google-services.json` → `android/app/`, `GoogleService-Info.plist` → `ios/App/App/`.

## 1. Клонування й підготовка
```bash
git clone https://github.com/denskkk/platform-svoi.git
cd platform-svoi
npm ci
npm run check:plugins      # показує, чи всі плагіни з реєстру встановлені
npx cap sync               # переносить плагіни й налаштування в ios/ та android/
```
Не коміть `node_modules`, ключі, keystore і файли Firebase.

## 2. Якщо плагіни ще не встановлені (робиться один раз, будь-де з Node.js)
Команди — у `docs/NATIVE_PLUGINS.md`. Після `npm install … && npx cap sync`:
```bash
git add package.json package-lock.json ios android
git commit -m "Add native plugins" && git push
```
`package-lock.json` обов'язково комітити: на VPS стоїть `npm ci`, без нього деплой сайту впаде.

## 3. Налаштування iOS (один раз)
1. Відкрити `ios/App/App.xcodeproj` (проєкт на Swift Package Manager, CocoaPods немає).
2. Target **App → Signing & Capabilities**: вибрати Team; додати **Push Notifications**, **Background Modes → Remote notifications**, **Associated Domains** (`applinks:sviydlyasvoih.com.ua`, уже в `App.entitlements`); за потреби **Sign in with Apple**.
3. Додати `GoogleService-Info.plist` у групу App (Copy items if needed).
4. У Apple Developer створити ключ APNs (.p8) і завантажити його в Firebase (Project settings → Cloud Messaging).
5. На VPS у `.env`: `APPLE_TEAM_ID=…` і `NEXT_PUBLIC_APP_STORE_URL=…`, після чого `pm2 restart sviy --update-env`.

## 4. Налаштування Android (один раз)
1. Відкрити папку `android/` в Android Studio, дочекатися Gradle sync.
2. Покласти `android/app/google-services.json`.
3. Створити `android/key.properties` за зразком `key.properties.example` і покласти `release-keystore.jks`.
4. У Play Console додати SHA-256 підпису в Digital Asset Links (посилання-запрошення) і підставити його на сервері (`assetlinks`).

## 5. Підняти версію перед кожним випуском
- iOS: у Xcode → target App → General: **Version** (`MARKETING_VERSION`) і **Build** (`CURRENT_PROJECT_VERSION`; кожна збірка має бути більшою за попередню).
- Android: `android/app/build.gradle` → `versionCode` (число, завжди більше попереднього) і `versionName`.
- Поточні: iOS 1.2.1 (15), Android 1.5 (9) — піднімати від них.

## 6. Збірка і відправлення
**iOS:** Xcode → вибрати Any iOS Device (arm64) → Product → Archive → Distribute App → App Store Connect → Upload. Далі в App Store Connect: вибрати збірку, заповнити «Що нового», відправити на перевірку (TestFlight — для тестів).
**Android:** Android Studio → Build → Generate Signed Bundle / APK → Android App Bundle (.aab), підписати keystore → у Play Console: Release → Production (або Internal testing) → завантажити .aab → відправити на перевірку.

## 7. Перевірка після встановлення
- Відкривається сайт у застосунку, працює камера, історії, повідомлення.
- Лише з портретною орієнтацією, екран не «пружинить» і не масштабується.
- Пуш (після налаштування Firebase/APNs) приходить; посилання `/invite/КОД` відкривається в застосунку.

## Що відбувається без нової збірки
Усе, що змінюється в коді сайту (екрани, форми, бізнес-заявки, стрічка) виходить через VPS і одразу з'являється в усіх застосунках. Нова збірка не потрібна.
