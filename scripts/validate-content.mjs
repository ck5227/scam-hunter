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
      if (k === 'sources' || k === 'source') continue;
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
  'tellId', 'revealsClueId', 'recommendedPersona', 'caseId', 'published', 'verified', 'country', 'period', 'schemaVersion', 'accessed',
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

// 主線卡片（content/cards）：結構、參照、雙語一致、內容安全。
// scam 卡要嘛指向同一區的既有案件（caseId，來源繼承自該案件），要嘛自己帶一筆查證過的來源（source，卡包用）。
// safe 卡是自編的日常訊息，不能有 caseId 或 source。
const CARD_TEXT_MAX = { 'zh-TW': 40, en: 110 };
const cardFiles = LANGS.map((l) => `content/cards/${l}.json`);
if (cardFiles.every(existsSync) && LANGS.every((l) => existsSync(`content/${l}.json`))) {
  const sets = cardFiles.map(read);
  sets.forEach((set, i) => {
    const file = cardFiles[i];
    const lang = LANGS[i];
    if (set.lang !== lang) err(file, `lang 應為 ${lang}`);
    const cases = new Map(read(`content/${lang}.json`).cases.map((c) => [c.id, c]));
    const seen = new Set();
    for (const c of set.cards ?? []) {
      const where = `card ${c.id}`;
      if (seen.has(c.id)) err(file, `${where} id 重複`);
      seen.add(c.id);
      if (!['scam', 'safe'].includes(c.kind)) err(file, `${where} kind 必須是 scam 或 safe`);
      if (!['sms', 'call', 'email', 'popup', 'letter'].includes(c.channel)) err(file, `${where} channel 不在列舉內`);
      for (const k of ['sender', 'text', 'why']) if (typeof c[k] !== 'string' || !c[k].trim()) err(file, `${where} 缺少 ${k}`);
      if ((c.text ?? '').length > CARD_TEXT_MAX[lang]) err(file, `${where} text 太長（上限 ${CARD_TEXT_MAX[lang]} 字），卡片只要認得出類型`);
      if (c.clue !== undefined && (c.kind !== 'scam' || !c.clue || !c.text.includes(c.clue))) err(file, `${where} clue 必須是 scam 卡 text 裡的一段文字`);
      if (c.tricky !== undefined && (c.tricky !== true || c.kind !== 'safe')) err(file, `${where} tricky 只能是 true，而且只給 safe 卡`);
      // 很像詐騙的正常卡：不可以帶連結或數字驗證碼；解說一定要教怎麼自己查證。
      if (c.tricky && /連結|link|https?:|\.example|\d{4}/i.test(c.text)) err(file, `${where} tricky 卡的訊息不可以有連結或一串數字`);
      if (c.tricky && !/不放心|如果你沒|Not sure\?|Not you\?/.test(c.why)) err(file, `${where} tricky 卡的解說要寫不放心時怎麼查證`);
      if (c.kind === 'scam' && !c.clue) warnings.push(`${file}: ${where} 沒有標可疑的字（scripts/cards-seed.py 的 CLUES）`);
      if (c.kind === 'scam' && c.source) {
        const so = c.source;
        if (c.caseId) err(file, `${where} caseId 和 source 只能擇一`);
        for (const k of ['publisher', 'reference', 'url', 'accessed']) if (!so[k]) err(file, `${where} source 缺少 ${k}`);
        if (!/^https:\/\//.test(so.url ?? '')) err(file, `${where} source.url 必須是 https 網址`);
        for (const k of ['accessed', 'published']) if (so[k] && !/^\d{4}-\d{2}-\d{2}$/.test(so[k])) err(file, `${where} source.${k} 要寫成 YYYY-MM-DD`);
        if (['news', 'world'].includes(c.zone) && !so.published) err(file, `${where} 新聞卡要填 source.published（頁面上的發布日）`);
        if (so.verified !== true) {
          const m = `${where} 來源未查證：${so.publisher}`;
          release ? err(file, m) : warnings.push(`${file}: ${m}`);
        }
      } else if (c.kind === 'scam') {
        const src = cases.get(c.caseId);
        if (!src) err(file, `${where} scam 卡要有 caseId（指向既有案件）或 source：${c.caseId}`);
        else if (src.zone !== c.zone) err(file, `${where} 的區域和來源案件 ${c.caseId} 不同`);
      } else if (c.caseId || c.source) err(file, `${where} safe 卡不能有 caseId 或 source`);
      scanText(file, where, c);
    }
  });
  const d = firstDiff(shape(sets[0]), shape(sets[1]));
  if (d) err(cardFiles.join(' vs '), `雙語結構不一致，位置：${d}`);
  for (const z of new Set(sets[0].cards.map((c) => c.zone))) {
    const n = (kind) => sets[0].cards.filter((c) => c.zone === z && c.kind === kind).length;
    const tricky = sets[0].cards.filter((c) => c.zone === z && c.tricky).length;
    if (tricky < 4) err(cardFiles[0], `區域 ${z} 很像詐騙的正常卡只有 ${tricky} 張（至少 4 張）`);
    if (n('scam') < 6 || n('safe') < 4) err(cardFiles[0], `區域 ${z} 的卡片不夠一局（至少 6 張 scam、4 張 safe）`);
  }
  // 電話日、簡訊日、信箱日和加強練習是依管道抽的，每種管道都要有，才能保證每局至少一張。
  for (const ch of ['sms', 'call', 'email', 'popup', 'letter']) {
    if (!sets[0].cards.some((c) => c.channel === ch && c.tricky)) err(cardFiles[0], `管道 ${ch} 沒有很像詐騙的正常卡`);
  }
} else {
  cardFiles.filter((f) => !existsSync(f)).forEach((f) => err(f, '檔案不存在'));
}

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
