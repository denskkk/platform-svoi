#!/usr/bin/env node
// Підбирає для кожного плагіну з native-plugins.json версію, сумісну з встановленим @capacitor/core. Нічого не встановлює.
// Виводить у stdout рядки «пакет версія статус»; статус: ok | unverified | none. Пояснення — у stderr.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const semver = require('semver');
const list = JSON.parse(readFileSync(new URL('./native-plugins.json', import.meta.url), 'utf8'));
const core = JSON.parse(readFileSync(new URL('../node_modules/@capacitor/core/package.json', import.meta.url), 'utf8')).version;

const npmView = (spec, field) => {
  try {
    const out = execFileSync('npm', ['view', spec, field, '--json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return out ? JSON.parse(out) : null;
  } catch { return null; }
};
const log = (...a) => console.error(...a);
// iOS-проєкт зібраний на Swift Package Manager: плагін без Package.swift cap sync пропускає, і на iPhone він не працює.
const hasSpm = (spec) => {
  try {
    const out = execFileSync('npm', ['pack', spec, '--dry-run', '--json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    const files = JSON.parse(out)?.[0]?.files || [];
    return files.some((f) => /(^|\/)Package\.swift$/.test(f.path));
  } catch { return null; }
};
log(`Встановлений @capacitor/core: ${core}\n`);

// Офіційні плагіни: остання версія вказаного мажора (7.x)
for (const name of Object.keys(list.official)) {
  const v = npmView(`${name}@${list.officialMajor}`, 'version');
  const version = Array.isArray(v) ? v[v.length - 1] : v;
  if (version) { console.log(`${name} ${version} ok`); log(`✔ ${name}@${version}`); }
  else { console.log(`${name} - none`); log(`✖ ${name}: версії ${list.officialMajor}.x немає`); }
}

// Плагіни спільноти: найновіша стабільна версія, чий peer @capacitor/core підходить до нашого
for (const name of Object.keys(list.community)) {
  const all = npmView(name, 'versions');
  const versions = (Array.isArray(all) ? all : []).filter((v) => !semver.prerelease(v)).sort(semver.rcompare).slice(0, 20);
  let chosen = null; let status = 'none'; let unverified = null; let nospm = null;
  for (const v of versions) {
    const peers = npmView(`${name}@${v}`, 'peerDependencies') || {};
    const range = peers['@capacitor/core'];
    if (!range) { if (!unverified) unverified = v; continue; }
    if (!semver.satisfies(core, range)) continue;
    const spm = hasSpm(`${name}@${v}`);
    if (spm === false) { if (!nospm) nospm = v; continue; }
    chosen = v; status = 'ok'; break;
  }
  if (!chosen && nospm) { console.log(`${name} ${nospm} none`); log(`✖ ${name}: є сумісна версія ${nospm}, але без Package.swift (не працюватиме на iPhone) — пропускаємо`); continue; }
  if (!chosen && unverified) { chosen = unverified; status = 'unverified'; }
  console.log(`${name} ${chosen || '-'} ${status}`);
  if (status === 'ok') log(`✔ ${name}@${chosen}`);
  else if (status === 'unverified') log(`? ${name}@${chosen}: не вказує сумісність із Capacitor — встановимо, але перевірте збірку`);
  else log(`✖ ${name}: немає версії, сумісної з Capacitor ${core} — пропускаємо`);
}
