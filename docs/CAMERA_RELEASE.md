# Камера в історіях: випуск у App Store / Google Play (покоління оболонки 2)

## Що вже є в коді
- Android: дозволи CAMERA, RECORD_AUDIO, MODIFY_AUDIO_SETTINGS, FileProvider, `windowSoftInputMode=adjustResize` (клавіатура більше не перекриває поля).
- iOS: NSCameraUsageDescription, NSMicrophoneUsageDescription, NSPhotoLibraryUsageDescription (Info.plist).
- Сайт: `Permissions-Policy: camera=(self), microphone=(self), geolocation=(self)` (геолокація потрібна для таксі).
- Маркер оболонки `SviyApp/2` у User-Agent (capacitor.config.ts). У збірках без нього сайт ховає кнопки «зняти камерою пристрою», бо на старому iOS вони вбивають застосунок.
- Студія (`src/components/create/Creator.tsx`): `getUserMedia` → фото/відео; якщо камера недоступна — вибір із галереї та системна камера.

## Версії цього випуску
- Android: versionCode 8, versionName 1.4
- iOS: 1.1.0 (build 12)

## Збірка (на Mac / ПК розробника, не на VPS)
1. `git pull origin main && npm ci`
2. Android: `npm run cap:sync` → Android Studio → Build → Generate Signed Bundle (.aab) → Play Console → Production (поетапно).
3. iOS: `npm run cap:sync:ios` → Xcode → Product → Archive → Distribute → App Store Connect → TestFlight → Submit for Review.
4. Інші магазини (Huawei AppGallery, Samsung Galaxy Store, Amazon тощо): той самий Android-пакет, версія 8 / 1.4.

## Перевірка перед відправкою (на живих телефонах)
| Перевірка | Android | iPhone |
|---|---|---|
| Перший запуск → «+» → Історія → «Дозволити» → системний запит камери й мікрофона | ☐ | ☐ |
| Тап по затвору — фото; утримання — відео зі звуком | ☐ | ☐ |
| Перемикання фронтальна/основна | ☐ | ☐ |
| Відмова в дозволі → екран з поясненням, галерея працює | ☐ | ☐ |
| Публікація історії; її видно іншим; реакція та відповідь доходять автору | ☐ | ☐ |
| Підпис до допису: клавіатура не закриває поле | ☐ | ☐ |
| Таксі → «Моє розташування» | ☐ | ☐ |

Якщо камера не вмикається: у налаштуваннях телефона для застосунку має бути дозвіл «Камера» та «Мікрофон»; на екрані студії внизу показується короткий код помилки.
