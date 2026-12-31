// 內容型別、載入、存檔。玩家看得到的文字全部來自 content/。

export type Lang = 'en' | 'zh-TW';
export type Persona = 'granny' | 'tycoon' | 'uncle' | 'lovestruck';
export type VillainTier = 'raccoon' | 'weasel' | 'hamster' | 'fox' | 'crocodile';

export interface Tell {
  id: string;
  category: string;
  label: string;
  explanation: string;
}
export interface Segment {
  id: string;
  text: string;
  tellId?: string;
}
export interface Reply {
  id: string;
  persona: Persona;
  text: string;
  stall: number;
  reaction: string;
}
export interface Round {
  id: string;
  scammer: string;
  replies: Reply[];
  revealsClueId?: string;
}
export interface Clue {
  id: string;
  type: string;
  label: string;
}
export interface Source {
  publisher: string;
  reference: string;
  url: string;
  kind: string;
  verified: boolean;
  accessed?: string;
}
export interface Case {
  id: string;
  zone: string;
  level: number;
  title: string;
  summary: string;
  scamType: string;
  channel: string;
  origin: { countries: string[]; period?: string; note?: string };
  sources: Source[];
  tactics: string[];
  villain: { tier: VillainTier; alias: string };
  patience: number;
  message: { senderLabel: string; segments: Segment[] };
  tells: Tell[];
  bait: { recommendedPersona: Persona; rounds: Round[] };
  clues: Clue[];
  debrief: { owlSummary: string; lesson: string; whatToDo: string[] };
  safetyNotice: string;
}
export interface ReportChannel {
  country: string;
  name: string;
  how: string;
  verified: boolean;
}
export interface Content {
  lang: Lang;
  defaultSafetyNotice: string;
  reportChannels: ReportChannel[];
  cases: Case[];
}
/** 主線「真假快打」的一張卡。scam 卡的 caseId 指向來源案件；safe 卡是自編的日常訊息。 */
export interface Card {
  id: string;
  zone: string;
  kind: 'scam' | 'safe';
  channel: string;
  caseId?: string;
  /** 卡包（經典手法、最新快報）的卡自己帶來源；published 是頁面上的發布日。 */
  source?: Source & { published?: string };
  sender: string;
  text: string;
  why: string;
  /** 正常卡專用：看起來很像詐騙，但其實正常。每一局至少抽一張。 */
  tricky?: boolean;
  /** 詐騙卡訊息裡最可疑的一段字，判斷後畫線圈出來。 */
  clue?: string;
}
// 介面字串是自由巢狀結構，用路徑取值。
export type UiStrings = { [key: string]: string | string[] | UiStrings };

export const LANGS: Lang[] = ['en', 'zh-TW'];

const contentMods = import.meta.glob<{ default: Content }>('../content/*.json');
const uiMods = import.meta.glob<{ default: UiStrings }>('../content/ui/*.json');
const cardMods = import.meta.glob<{ default: { cards: Card[] } }>('../content/cards/*.json');

export async function loadLang(lang: Lang): Promise<{ content: Content; ui: UiStrings; cards: Card[] }> {
  const [c, u, k] = await Promise.all([
    contentMods[`../content/${lang}.json`](),
    uiMods[`../content/ui/${lang}.json`](),
    cardMods[`../content/cards/${lang}.json`](),
  ]);
  return { content: c.default, ui: u.default, cards: k.default.cards };
}

export function detectLang(): Lang {
  return navigator.language.toLowerCase().startsWith('zh') ? 'zh-TW' : 'en';
}

// ---- sprite ----
const spriteUrls = import.meta.glob<string>('../assets/sprites/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});
export function sprite(name: string): string {
  return spriteUrls[`../assets/sprites/${name}.webp`] ?? '';
}

// ---- 存檔 ----
const SAVE_KEY = 'scam-hunter-save';
const SAVE_VERSION = 1;

/** 玩到一半的一局：主線記卡片 id 與判斷結果，特別案件記畫面與整份狀態。 */
export type Resume =
  | {
      kind: 'patrol';
      zone: string;
      day: string;
      rule: string | null;
      practice: { ch: string; before: number } | null;
      deck: string[];
      i: number;
      picked: 'scam' | 'safe' | null;
      marks: boolean[];
      combo: number;
      bestCombo: number;
      smash: number;
      badges: string[];
      had: number;
      fresh: number;
      /** 已經打到頭目；回來從頭目戰開頭繼續。 */
      boss: boolean;
    }
  | { kind: 'case'; screen: string; run: { caseId: string } };
export interface Save {
  saveVersion: number;
  lang?: Lang;
  muted?: boolean;
  cases: Record<string, { stars: number; minutes?: number }>;
  /** 主線各區的最佳成績：星數、答對張數、最長連擊、玩過幾局。 */
  rounds?: Record<string, { stars: number; best: number; combo: number; plays: number }>;
  /** 每張卡判斷過幾次、判對幾次、最近一次對不對。圖鑑、防騙報告、抽牌順序都看這個。 */
  cards?: Record<string, { seen: number; right: number; last: boolean }>;
  /** 每日挑戰：最近完成的日期（當地 YYYY-MM-DD）、總共完成幾天。 */
  daily?: { last: string; days: number };
  /** 選用的傢伙（WEAPONS 的索引）、一共砸過幾下、拿到的勳章、各種騙子抓過幾次。 */
  weapon?: number;
  smashes?: number;
  badges?: string[];
  /** 砸過騙子的傢伙（WEAPONS 的索引，不重複）。 */
  tools?: number[];
  caught?: Record<string, number>;
  /** 貓偵探的裝扮（OUTFITS 的索引）。 */
  outfit?: number;
  /** 正戴著哪個節日的限定裝扮；過了那個節日就換回 outfit。 */
  festive?: string;
  /** 「我家的防騙約定」勾了哪幾件（album.pledge.items 的索引）。 */
  pledge?: number[];
  /** 這個月（當地 YYYY-MM）各管道判斷過幾次、判對幾次；換月就重新算。 */
  month?: { key: string; channels: Record<string, { seen: number; right: number }> };
  /** 玩到一半的一局；打完或破案就清掉。 */
  resume?: Resume;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
/** 只留下每個數字欄位都完好的紀錄。 */
function cleanRecords<T>(v: unknown, nums: string[]): Record<string, T> {
  if (!isObj(v)) return {};
  return Object.fromEntries(Object.entries(v).filter(([, r]) => isObj(r) && nums.every((k) => isNum(r[k])))) as Record<string, T>;
}
/** 玩到一半的進度：有一項不對就整個不要，其他收藏照留。 */
function cleanResume(v: unknown): Resume | undefined {
  if (!isObj(v)) return undefined;
  if (v.kind === 'case') return typeof v.screen === 'string' && isObj(v.run) && typeof v.run.caseId === 'string' ? (v as unknown as Resume) : undefined;
  const all = (list: unknown, type: string): boolean => Array.isArray(list) && list.every((x) => typeof x === type);
  const count = (x: unknown): boolean => Number.isInteger(x) && (x as number) >= 0;
  const ok =
    v.kind === 'patrol' && typeof v.zone === 'string' && typeof v.day === 'string' && (v.rule === null || typeof v.rule === 'string') &&
    (v.practice === null || (isObj(v.practice) && typeof v.practice.ch === 'string' && isNum(v.practice.before))) &&
    all(v.deck, 'string') && all(v.marks, 'boolean') && all(v.badges, 'string') && [null, 'scam', 'safe'].includes(v.picked as null) &&
    [v.i, v.combo, v.bestCombo, v.smash, v.had, v.fresh].every(count) && typeof v.boss === 'boolean';
  return ok ? (v as unknown as Resume) : undefined;
}
/** 存檔逐欄檢查：壞掉的欄位當作沒有，其他進度照留。 */
function cleanSave(v: unknown): Save | null {
  if (!isObj(v) || v.saveVersion !== SAVE_VERSION) return null;
  const s: Save = { saveVersion: SAVE_VERSION, cases: cleanRecords(v.cases, ['stars']) };
  if (LANGS.includes(v.lang as Lang)) s.lang = v.lang as Lang;
  if (typeof v.muted === 'boolean') s.muted = v.muted;
  if (v.rounds) s.rounds = cleanRecords(v.rounds, ['stars', 'best', 'combo', 'plays']);
  if (v.cards) s.cards = cleanRecords(v.cards, ['seen', 'right']);
  if (isObj(v.daily) && typeof v.daily.last === 'string' && isNum(v.daily.days)) s.daily = { last: v.daily.last, days: v.daily.days };
  if (isNum(v.weapon)) s.weapon = v.weapon;
  if (isNum(v.smashes)) s.smashes = v.smashes;
  if (Array.isArray(v.badges)) s.badges = v.badges.filter((b): b is string => typeof b === 'string');
  if (Array.isArray(v.tools)) s.tools = [...new Set(v.tools.filter(isNum))];
  if (isNum(v.outfit)) s.outfit = v.outfit;
  if (typeof v.festive === 'string') s.festive = v.festive;
  if (Array.isArray(v.pledge)) s.pledge = [...new Set(v.pledge.filter((x): x is number => Number.isInteger(x) && x >= 0))].slice(0, 3);
  if (isObj(v.month) && typeof v.month.key === 'string') s.month = { key: v.month.key, channels: cleanRecords(v.month.channels, ['seen', 'right']) };
  const resume = cleanResume(v.resume);
  if (resume) s.resume = resume;
  if (isObj(v.caught)) s.caught = Object.fromEntries(Object.entries(v.caught).filter((x): x is [string, number] => isNum(x[1])));
  return s;
}
/** 別的分頁存檔時通知這一頁，免得拿舊進度蓋掉新的。 */
export function onSaveChange(fn: () => void): void {
  window.addEventListener('storage', (e) => {
    if (e.key === SAVE_KEY || e.key === null) fn();
  });
}
export function loadSave(): Save {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const s = cleanSave(JSON.parse(raw));
      if (s) return s;
    }
  } catch {
    // 存檔壞掉或無法存取 localStorage：當成新玩家。
  }
  return { saveVersion: SAVE_VERSION, cases: {} };
}

export function writeSave(save: Save): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // 無痕模式等情況存不了檔，遊戲照常進行。
  }
}
