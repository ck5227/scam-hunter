// 題庫驗證：schema、參照完整性、雙語一致、內容安全、來源查證狀態。
// 用法：node scripts/validate-content.mjs [--release]
//   --release：content/{lang}.json 內只要有 verified:false 就失敗。
import { readFileSync, existsSync } from 'node:fs';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

const release = process.argv.includes('--release');
const LANGS = ['en', 'zh-TW'];
const read = (p) => JSON.parse(readFileSync(p, 'utf8'));

const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);
const validate = ajv.compile(read('content/schema/content.schema.json'));

const errors = [];
const warnings = [];
const err = (f, m) => errors.push(`${f}: ${m}`);

// 看起來像真實網域或電話的字串。來源網址與檢舉管道不在檢查範圍內。
const DOMAIN = /\b[a-z0-9-]+\.(com|net|org|gov|edu|info|biz|io|co|app|xyz|top|cc|tw|uk|au|jp|us|ca|de|fr|sg)\b/i;
const PHONE = /(\+\d[\d\s-]{6,}\d)|(\b\d{2,4}[-\s]\d{3,4}[-\s]\d{3,4}\b)|(\b\d{8,}\b)/;

function scanText(file, path, value) {
  if (typeof value === 'string') {
    if (DOMAIN.test(value)) err(file, `${path} 含有像真實網域的字串（只能用 .example）：${value}`);
    if (PHONE.test(value)) err(file, `${path} 含有像真實電話或帳號的數字：${value}`);
  } else if (Array.isArray(value)) {
    value.forEach((v, i) => scanText(file, `${path}[${i}]`, v));
  } else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      if (k === 'sources') continue;
      scanText(file, `${path}.${k}`, v);
    }
  }
}

function checkFile(file, isShipping) {
  const data = read(file);
  if (!validate(data)) {
    for (const e of validate.errors) err(file, `schema ${e.instancePath || '/'} ${e.message}`);
    return data;
  }
  const seen = new Set();
  for (const c of data.cases) {
    const where = `case ${c.id}`;
    if (seen.has(c.id)) err(file, `${where} id 重複`);
    seen.add(c.id);

    const uniq = (list, what) => {
      const s = new Set();
      for (const x of list) {
        if (s.has(x.id)) err(file, `${where} ${what} id 重複：${x.id}`);
        s.add(x.id);
      }
      return s;
    };
    const tells = uniq(c.tells, 'tell');
    const clues = uniq(c.clues, 'clue');
    uniq(c.message.segments, 'segment');
    uniq(c.bait.rounds, 'round');

    const usedTells = new Set();
    for (const s of c.message.segments) {
      if (!s.tellId) continue;
      if (!tells.has(s.tellId)) err(file, `${where} segment ${s.id} 指向不存在的 tell ${s.tellId}`);
      usedTells.add(s.tellId);
    }
    for (const t of tells) if (!usedTells.has(t)) err(file, `${where} tell ${t} 沒有任何 segment 使用`);
    if (!c.message.segments.some((s) => !s.tellId)) warnings.push(`${file}: ${where} 沒有正常段落（全部都是破綻）`);

    const usedClues = new Set();
    let maxStall = 0;
    for (const r of c.bait.rounds) {
      uniq(r.replies, `round ${r.id} reply`);
      if (r.revealsClueId) {
        if (!clues.has(r.revealsClueId)) err(file, `${where} round ${r.id} 指向不存在的 clue ${r.revealsClueId}`);
        usedClues.add(r.revealsClueId);
      }
      maxStall += Math.max(...r.replies.map((x) => x.stall + (x.persona === c.bait.recommendedPersona ? 1 : 0)));
    }
    for (const k of clues) if (!usedClues.has(k)) err(file, `${where} clue ${k} 沒有任何回合會揭露`);
    if (maxStall < c.patience) err(file, `${where} 最高拖延值 ${maxStall} 低於耐心 ${c.patience}，第三顆星拿不到`);

    scanText(file, where, c);

    for (const s of c.sources) {
      if (!s.verified) {
        const m = `${where} 來源未查證：${s.publisher}`;
        isShipping && release ? err(file, m) : warnings.push(`${file}: ${m}`);
      }
    }
  }
  for (const ch of data.reportChannels) {
    if (!ch.verified) {
      const m = `檢舉管道未查證：${ch.country} ${ch.name}`;
      isShipping && release ? err(file, m) : warnings.push(`${file}: ${m}`);
    }
  }
  return data;
}

// 雙語一致：把自由文字換成佔位符後，兩份必須完全相同。
const STRUCTURAL = new Set([
  'id', 'zone', 'scamType', 'channel', 'category', 'type', 'persona', 'tier', 'kind', 'url',
  'tellId', 'revealsClueId', 'recommendedPersona', 'country', 'period', 'schemaVersion', 'accessed',
]);
function shape(o, key) {
  if (Array.isArray(o)) return o.map((x) => shape(x, key));
  if (o && typeof o === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(o)) if (k !== 'lang' && k !== '$schema') out[k] = shape(v, k);
    return out;
  }
  if (typeof o === 'string') return STRUCTURAL.has(key) || key === 'countries' || key === 'tactics' ? o : '<text>';
  return o;
}
function firstDiff(a, b, path = '') {
  if (typeof a !== typeof b || Array.isArray(a) !== Array.isArray(b)) return path;
  if (a && typeof a === 'object') {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const k of keys) {
      const d = firstDiff(a[k], b[k], `${path}/${k}`);
      if (d) return d;
    }
    return null;
  }
  return a === b ? null : path;
}

function checkSet(pathFor, isShipping) {
  const files = LANGS.map(pathFor);
  if (!files.every(existsSync)) {
    const missing = files.filter((f) => !existsSync(f));
    if (missing.length < files.length || isShipping) missing.forEach((f) => err(f, '檔案不存在'));
    return;
  }
  const [a, b] = files.map((f) => checkFile(f, isShipping));
  LANGS.forEach((l, i) => {
    if ([a, b][i].lang !== l) err(files[i], `lang 應為 ${l}`);
  });
  const d = firstDiff(shape(a), shape(b));
  if (d) err(files.join(' vs '), `雙語結構不一致，位置：${d}`);
}

checkSet((l) => `content/${l}.json`, true);
checkSet((l) => `content/examples/${l}.sample.json`, false);

// 介面字串：兩個語言的鍵必須一致。
const uiFiles = LANGS.map((l) => `content/ui/${l}.json`);
if (uiFiles.every(existsSync)) {
  const keys = (o, p = '') =>
    o && typeof o === 'object' && !Array.isArray(o)
      ? Object.entries(o).flatMap(([k, v]) => keys(v, `${p}.${k}`))
      : [Array.isArray(o) ? `${p}[${o.length}]` : p];
  const [ka, kb] = uiFiles.map((f) => new Set(keys(read(f))));
  for (const k of ka) if (!kb.has(k)) err(uiFiles[1], `缺少介面字串 ${k}`);
  for (const k of kb) if (!ka.has(k)) err(uiFiles[0], `缺少介面字串 ${k}`);
}

for (const w of warnings) console.warn('warn  ' + w);
for (const e of errors) console.error('ERROR ' + e);
console.log(`content: ${errors.length} error(s), ${warnings.length} warning(s)${release ? ' [release]' : ''}`);
process.exit(errors.length ? 1 : 0);
