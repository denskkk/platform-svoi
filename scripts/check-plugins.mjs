#!/usr/bin/env node
// Звіряє встановлені нативні плагіни Capacitor зі списком scripts/native-plugins.json (реєстр: docs/NATIVE_PLUGINS.md).
// Запуск: node scripts/check-plugins.mjs  (нічого не змінює; код завершення 1, якщо чогось бракує)
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const list = JSON.parse(readFileSync(new URL('./native-plugins.json', import.meta.url), 'utf8'));
const have = { ...pkg.dependencies, ...pkg.devDependencies };
const REQUIRED = { ...list.official, ...list.community };

const missing = Object.keys(REQUIRED).filter((n) => !have[n]);
const ok = Object.keys(REQUIRED).length - missing.length;
console.log(`Нативні плагіни: встановлено ${ok} з ${Object.keys(REQUIRED).length}`);
if (missing.length) {
  console.log('\nНе встановлені:');
  missing.forEach((n) => console.log(`  - ${n}  (${REQUIRED[n]})`));
  console.log('\nВстановити все: bash scripts/install-native-plugins.sh');
  process.exit(1);
}
console.log('Усе на місці.');
