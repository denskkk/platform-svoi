#!/usr/bin/env node
// Звіряє встановлені нативні плагіни Capacitor з реєстром docs/NATIVE_PLUGINS.md.
// Запуск: node scripts/check-plugins.mjs  (нічого не змінює; код завершення 1, якщо чогось бракує)
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const have = { ...pkg.dependencies, ...pkg.devDependencies };

const REQUIRED = {
  '@capacitor/app': 'посилання-запрошення, кнопка «назад»',
  '@capacitor/app-launcher': 'відкрити Instagram, Telegram, Maps',
  '@capacitor/browser': 'зовнішні сторінки',
  '@capacitor/camera': 'фото й камера',
  '@capacitor/clipboard': 'копіювання коду й посилань',
  '@capacitor/device': 'модель і версія телефона',
  '@capacitor/dialog': 'рідні вікна',
  '@capacitor/filesystem': 'збереження файлів (рахунки, QR)',
  '@capacitor/geolocation': 'поруч зі мною',
  '@capacitor/haptics': 'вібрація',
  '@capacitor/keyboard': 'клавіатура в чаті',
  '@capacitor/local-notifications': 'нагадування',
  '@capacitor/motion': 'струсити телефон',
  '@capacitor/network': 'немає інтернету',
  '@capacitor/preferences': 'рідне сховище налаштувань',
  '@capacitor/push-notifications': 'пуші',
  '@capacitor/screen-orientation': 'блокування повороту',
  '@capacitor/share': 'рідне меню «Поділитися»',
  '@capacitor/splash-screen': 'екран завантаження',
  '@capacitor/status-bar': 'статус-бар',
  '@capacitor/toast': 'рідні підказки',
  '@capacitor/action-sheet': 'рідні меню',
  '@capacitor/text-zoom': 'розмір шрифту',
  '@capacitor/barcode-scanner': 'сканер QR',
  '@capawesome/capacitor-badge': 'число на іконці',
  '@capawesome/capacitor-app-update': 'пропозиція оновитись',
  '@capacitor-community/in-app-review': 'запит оцінки',
  '@capacitor-community/keep-awake': 'екран не гасне',
  '@capacitor-community/speech-recognition': 'голосовий ввід',
  '@aparajita/capacitor-biometric-auth': 'Face ID / відбиток',
  '@capacitor-community/apple-sign-in': 'вхід через Apple',
  '@capacitor-community/contacts': 'запросити друзів із контактів',
};

const missing = Object.keys(REQUIRED).filter((n) => !have[n]);
const ok = Object.keys(REQUIRED).length - missing.length;
console.log(`Нативні плагіни: встановлено ${ok} з ${Object.keys(REQUIRED).length}`);
if (missing.length) {
  console.log('\nНе встановлені:');
  missing.forEach((n) => console.log(`  - ${n}  (${REQUIRED[n]})`));
  console.log('\nВстановити: npm install <пакет>  →  npx cap sync  →  зібрати застосунок');
  process.exit(1);
}
console.log('Усе на місці.');
