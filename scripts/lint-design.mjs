#!/usr/bin/env node
/* Проверка правил дизайн-системы «Вокруг света» (docs/design-system.html корпсайта).
   Запуск: npm run lint:design. Код возврата 1, если есть нарушения (ERROR).

   Правила:
   - цвет задаётся только токеном: hex, rgb(), hsl() допустимы лишь в styles/tokens.css и
     styles/cruise-tokens.css (ERROR);
   - !important запрещён (ERROR), кроме prefers-reduced-motion в tokens.css;
   - размер шрифта в px запрещён, только токены --fs-* (ERROR);
   - шевроны запрещены: раскрытие показывает закрашенный треугольник (.caret), переход — стрелка со стержнем (ERROR);
   - эмодзи запрещены в коде, тексте и стилях (ERROR);
   - наведение ничего не двигает: в :hover нет transform (ERROR);
   - классы из className, которых нет ни в одном CSS (WARN, возможна динамика). */

import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const SKIP_DIRS = new Set(["node_modules", ".next", ".git", ".sync-backup", ".sync-backup2", "data", "public"]);
const TOKEN_FILES = new Set(["styles/tokens.css", "styles/cruise-tokens.css"]);
/* Файлы-зеркала корпсайта: правится там, здесь только учёт. Жёсткие правила действуют на круизный код. */
const MIRROR = [
  "styles/ds.css", "styles/tokens.css", "styles/modals.css", "styles/fonts.css",
  "components/Header/", "components/Footer/", "components/Favorites/", "components/CallbackModal/",
  "components/AskQuestionModal/", "components/ConsentTextModal/", "components/ContactsModal/",
  "components/CookieConsent/", "components/ShareModal/", "components/NotFound/", "components/Reveal/", "components/ui/",
];
/* Классы-крючки: нужны для поиска в коде или семантики, отдельных стилей нет. */
const HOOKS = new Set(["photoset--", "photo-tile--", "fleet-card--", "skel--", "fleet-all", "fleet-kind", "photoset-wrap","cp-page", "departure-dates", "home-curations--journeys", "cruise-catalog", "cp-terms", "route-overview", "cp-exc__child"]);

const files = [];
(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (/\.(css|tsx?|mjs)$/.test(entry.name)) files.push(full);
  }
})(ROOT);

const rel = (f) => path.relative(ROOT, f).replaceAll("\\", "/");
const errors = [];
const warns = [];
let mirrorHits = 0;
const isMirror = (f) => MIRROR.some((m) => rel(f).startsWith(m));
const err = (f, line, msg) => {
  if (isMirror(f)) mirrorHits++;
  else errors.push(`${rel(f)}:${line}  ${msg}`);
};

const lineOf = (text, index) => text.slice(0, index).split("\n").length;
const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));

const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F000}-\u{1F2FF}]/u;
const chevronPaths = [/m4 6 4 4 4-4/, /m6 9 6 6 6-6/, /m9 18 6-6-6-6/, /m15 18-6-6 6-6/, /m6 15 6-6 6 6/, /chevron/i];

const definedClasses = new Set();
const usedClasses = new Map();

for (const file of files) {
  const text = fs.readFileSync(file, "utf8");
  const name = rel(file);
  if (name === "scripts/lint-design.mjs") continue;
  const isCss = file.endsWith(".css");

  text.split("\n").forEach((line, i) => {
    if (emoji.test(line)) err(file, i + 1, "эмодзи запрещены");
  });

  if (isCss) {
    const css = stripComments(text);
    const isToken = TOKEN_FILES.has(name);

    if (!isToken) {
      for (const m of css.matchAll(/#[0-9a-fA-F]{3,8}\b(?![-\w])|\brgba?\(|\bhsla?\(/g)) {
        err(file, lineOf(css, m.index), `литерал цвета ${m[0]} — вынесите в токен`);
      }
    }
    for (const m of css.matchAll(/!important/g)) {
      if (!(name === "styles/tokens.css")) err(file, lineOf(css, m.index), "!important запрещён");
    }
    for (const m of css.matchAll(/font-size:\s*[\d.]+px/g)) {
      if (!isToken) err(file, lineOf(css, m.index), "размер шрифта в px — используйте --fs-*");
    }
    for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const selector = m[1];
      /* Исключение: приближение фото (scale у img) внутри рамки с overflow: hidden — сам элемент не сдвигается
         (просьба владельца 24.11.2026: «немного приближай фото при ховере на карточке»). */
      const photoZoom = /\simg\s*$/.test(selector.trim()) && /\btransform\s*:\s*scale\(/.test(m[2]);
      if (/:hover/.test(selector) && /\btransform\s*:\s*(?!none)/.test(m[2]) && !/rotate\(0|translateY\(0/.test(m[2]) && !photoZoom) {
        if (!/prefers-reduced/.test(selector) && name.startsWith("components/cruise/")) {
          err(file, lineOf(css, m.index), `наведение двигает элемент (transform в ${selector.trim().slice(0, 50)})`);
        }
      }
    }
    for (const m of css.matchAll(/\.([a-zA-Z_][\w-]*)/g)) definedClasses.add(m[1]);
  } else {
    for (const re of chevronPaths) {
      const m = re.exec(text);
      if (m) err(file, lineOf(text, m.index), "шеврон запрещён: используйте .caret или стрелку со стержнем");
    }
    for (const m of text.matchAll(/className=(?:"([^"]+)"|\{`([^`]+)`\})/g)) {
      const value = (m[1] ?? m[2]).replace(/\$\{[^}]*\}/g, " ");
      for (const c of value.split(/\s+/).filter(Boolean)) {
        if (!usedClasses.has(c)) usedClasses.set(c, `${name}:${lineOf(text, m.index)}`);
      }
    }
  }
}

for (const [c, where] of usedClasses) {
  if (!definedClasses.has(c) && !/^(is-|has-)/.test(c) && !HOOKS.has(c)) warns.push(`${where}  класс .${c} не найден ни в одном CSS`);
}

if (warns.length) console.log(`WARN (${warns.length})\n  ${warns.join("\n  ")}\n`);
if (errors.length) {
  console.log(`ERROR (${errors.length})\n  ${errors.join("\n  ")}\n`);
  process.exit(1);
}
console.log(`lint:design — ${files.length} файлов, нарушений нет${warns.length ? `, предупреждений: ${warns.length}` : ""}.${mirrorHits ? ` В файлах-зеркалах корпсайта (правятся там): ${mirrorHits}.` : ""}`);
