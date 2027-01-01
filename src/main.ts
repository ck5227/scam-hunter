import './style.css';
import { h, cx, type Child } from './dom';
import { type Card,
  LANGS,
  detectLang,
  loadLang,
  loadSave,
  onSaveChange,
  sprite,
  writeSave,
  type Case,
  type Content,
  type Lang,
  type Persona,
  type Reply,
  type Resume,
  type Save,
  type UiStrings,
} from './data';
import { music, setMuted, sfx, type Sfx } from './sfx';
import { keepFocus, startPad } from './pad';
import { POWER_FULL, blowOf, powerOf } from './rules';

// ---------- 遊戲規則常數（非玩家可見文字） ----------
/** 結案數達到門檻即解鎖該偽裝。戀愛腦留給後續區域。 */
const PERSONA_UNLOCK: Record<Persona, number> = { granny: 0, uncle: 1, tycoon: 3, lovestruck: Infinity };
const PERSONAS: Persona[] = ['granny', 'uncle', 'tycoon', 'lovestruck'];
const MINUTES_PER_STALL = 4;
/** 已做好內容的區域，依解鎖順序。前一區全部結案才開下一區。 */
const ZONE_ORDER = ['north-america', 'europe', 'japan'];
/** 各區在地圖上的位置（佔圖片寬高的百分比）。 */
const ZONE_PINS: Record<string, [number, number]> = {
  'north-america': [18, 36],
  europe: [52, 30],
  japan: [82, 24],
  taiwan: [89, 55],
  australia: [70, 82],
  mea: [49, 62],
  sea: [69, 47],
};
const OWL_FRAMES = ['owl_receive', 'owl_approve', 'owl_arrest'];
const CONFETTI_PIECES = 30;
/** 累計星數達到門檻就升一級；稱號文字在 content/ui 的 hub.ranks。 */
const RANK_STARS = [0, 4, 9, 15, 24];
/** 「整他」要丟中幾下才算數（拿第三顆星、出現收網按鈕）。沒有時間限制。 */
const PAYBACK_HITS = 8;
/** 「整他」有幾個洞、騙子每次露臉多久（毫秒，越後面越快，但不會快過最後一個數字）。 */
const PAYBACK_HOLES = 6;
const POP_MS = [1700, 1500, 1300, 1150];
/** 「直接抓」要找到他幾次、有幾個躲藏點。 */
const SEEK_ROUNDS = 3;
/** 捉迷藏的躲藏處，順序對應 `seek.places`；每次從裡面挑 SEEK_SHOW 個。 */
const SEEK_COVERS = ['📦', '🧺', '🌳', '🛢️', '🛋️', '🪴', '☂️'];
const SEEK_SHOW = 4;
const SEEK_JUNK = ['🐦', '📰', '🧦', '🐌', '🥾', '🕸️', '🪣'];
/** 主線一局：幾張詐騙、幾張正常；其中各有幾張從已開放的舊區抽（複習）。 */
const DECK_SCAM = 6;
const DECK_SAFE = 4;
const DECK_OLD_SCAM = 2;
const DECK_OLD_SAFE = 1;
/** 主線星數門檻：答對幾張拿第二顆、第三顆星。 */
const PATROL_STAR2 = 8;
const PATROL_STAR3 = 10;
/** 傢伙：圖示、聲音、圖鑑要收幾招才解鎖。名稱在 content/ui 的 weapon.names，順序要一致。 */
// 存檔記的是順序，新傢伙一律加在最後面；need 不必照大小排。tip 是選到它時多顯示的一句防騙提醒。
const WEAPONS: { icon: string; sound: Sfx; need: number; tip?: string }[] = [
  { icon: '🔨', sound: 'boom', need: 0 },
  { icon: '🐟', sound: 'splat', need: 4 },
  { icon: '🥊', sound: 'pop', need: 8 },
  { icon: '🍉', sound: 'splat', need: 14 },
  { icon: '🦆', sound: 'quack', need: 20 },
  { icon: '🎂', sound: 'splat', need: 28 },
  { icon: '🎸', sound: 'clang', need: 38 },
  { icon: '🧸', sound: 'boing', need: 50 },
  { icon: '🚀', sound: 'boom', need: 70 },
  { icon: '☎️', sound: 'ring', need: 11, tip: 'weapon.phoneTip' },
];
/** 貓偵探的裝扮：圖示、圖鑑要收幾招。名稱和口訣在 content/ui 的 outfit，順序要一致；存檔記的是順序，新的加在最後面。 */
const OUTFITS: [icon: string, need: number][] = [['', 0], ['🧢', 3], ['🎀', 10], ['👒', 18], ['⛑️', 26], ['🎓', 36], ['🎩', 48], ['👑', 64]];
/** 隨機考我一張：每考完幾張，貓偵探鼓勵一次。 */
const DRILL_CHEER = 5;
/** 每月小回顧：同一種管道這個月至少判斷幾次才算數。 */
const MONTH_MIN = 3;
/** 判對騙子之後，同一張卡還可以再砸幾下出氣。 */
const CARD_SMASHES = 5;
/** 連對幾張時貓偵探會換表情、說一句話；台詞在 content/ui 的 patrol.catCheers。 */
const CAT_CHEERS: Record<number, string> = { 3: 'hero_face_wink', 5: 'hero_face_laugh', 10: 'hero_face_gasp' };
/** 滑卡：拖超過幾像素算判斷。左邊是騙人的，右邊是沒問題（跟按鈕位置、方向鍵一致）。 */
const SWIPE_PX = 80;
/** 警探來電每一題講的是哪種管道，順序對應 `patrol.call.q`；空字串是不分管道。 */
const CALL_CHANNEL = ['call', 'call', 'call', 'popup', 'sms', 'email', '', '', '', 'letter', 'sms', '', 'sms', '', 'call', 'letter', 'email', 'email', 'sms', 'sms'];
/** 「我家的防騙約定」最多選幾件。 */
const PLEDGE_MAX = 3;
const CHANNEL_ICON: Record<string, string> = { sms: '💬', call: '📞', email: '✉️', popup: '🖥️', letter: '📮' };
/** 不在地圖上的卡包：隨時可玩，不用解鎖。內容在 scripts/cards-seed.py，加新聞就是加卡。 */
const PACKS = ['news', 'world', 'classic'];
const PACK_ICON: Record<string, string> = { news: '📰', world: '🌏', classic: '🎣' };
/** 每日挑戰的代號（不是地圖區域，也不是卡包）。 */
const DAILY = 'daily';
/** 加強練習：從防騙報告進來，專挑最常判錯的那種管道。 */
const PRACTICE = 'practice';
/** 考考家人輪流猜時每個人的代號；名字在 content/ui 的 quiz.names，順序一致。 */
const QUIZ_PLAYERS = ['🐱', '🐶', '🐰', '🐼'];
const newQuiz = (): Patrol['quiz'] => ({ i: 0, open: false, players: 0, pick: null });
/** 主線頭目：體力、剩多少時舉盾、大絕招力道。開場一擊看槌子力量（src/rules.ts 的 blowOf），判得越準越痛快。 */
const BOSS_HP = 30;
const SHIELD_AT = [18, 8];
const SUPER_HIT = 4;
/** 第二階段：體力剩三分之一時他慌了，只會繞著洞順時針跑，腳印標出下一個洞。每次露臉多久（毫秒）。 */
const PANIC_AT = BOSS_HP / 3;
const PANIC_MS = 1600;
const RUN_ORDER = [0, 1, 2, 5, 4, 3];
/** 連續打中幾下進入狂熱，每一下多 1 點力道。 */
const FEVER_AT = 5;
/** 體力剩多少時裝可憐求饒（要先慌過）。 */
const PLEAD_AT = 5;
/** 打中幾下之後，洞裡開始會冒出好人；每次換洞冒出來的機率。 */
const FRIEND_FROM = 2;
const FRIEND_CHANCE = 0.45;
const FRIENDS = ['disguise_granny', 'disguise_uncle'];
/** 出來道謝的路人；阿公和小朋友沒有圖，用表情符號。 */
const THANKERS: ((cls: string) => HTMLElement)[] = [
  ...FRIENDS.map((name) => (cls: string) => img(name, t('alt.friend'), cls)),
  (cls) => h('span', { class: cx(cls, 'emoji-face'), role: 'img', 'aria-label': t('alt.grandpa') }, '👴'),
  (cls) => h('span', { class: cx(cls, 'emoji-face'), role: 'img', 'aria-label': t('alt.kid') }, '👦'),
];
/** 頭目是誰、會哪一招。說明見 bossScreen 上方。 */
type Trick = 'none' | 'box' | 'voice' | 'clone' | 'bait';
interface BossKind {
  art: string;
  trick: Trick;
}
const VILLAINS = ['raccoon', 'hamster', 'weasel', 'fox'];
const BOSS_OF: Record<string, BossKind> = {
  'north-america': { art: 'raccoon', trick: 'none' },
  europe: { art: 'hamster', trick: 'box' },
  japan: { art: 'weasel', trick: 'voice' },
  news: { art: 'fox', trick: 'clone' },
  world: { art: 'hamster', trick: 'box' },
  classic: { art: 'raccoon', trick: 'bait' },
};
const DAILY_BOSSES = [BOSS_OF.europe, BOSS_OF.japan, BOSS_OF.news, BOSS_OF.classic];
const CLONES = 3;
/** 每日挑戰的今日規則，依星期輪流（星期日排第一個）。pick 決定今天抽哪些卡；沒寫就是全部。 */
interface DailyRule {
  id: 'toys' | 'news' | 'call' | 'free' | 'twins' | 'fever' | 'sms' | 'mail';
  icon: string;
  pick?: (c: Card) => boolean;
}
const DAILY_RULES: DailyRule[] = [
  { id: 'toys', icon: '🎸' },
  { id: 'news', icon: '📰', pick: (c) => c.zone === 'news' },
  { id: 'call', icon: '📞', pick: (c) => c.channel === 'call' },
  { id: 'free', icon: '🎁', pick: (c) => c.zone === 'classic' },
  { id: 'twins', icon: '👯' },
  { id: 'fever', icon: '🔥' },
  { id: 'sms', icon: '💬', pick: (c) => c.channel === 'sms' },
];
const MAIL_DAY: DailyRule = { id: 'mail', icon: '📮', pick: (c) => c.channel === 'email' || c.channel === 'letter' };
/** 「狂熱日」連中幾下就進入狂熱。 */
const FEVER_DAY_AT = 2;
/** 這幾招每次露臉多久（毫秒）；沒列的用 POP_MS。 */
const TRICK_MS: Partial<Record<Trick, number>> = { box: 2600, voice: 5000, clone: 2800 };
/** 勳章：id 與圖示；名稱在 content/ui 的 badge。id 上線後不要改，之後會對應 Steam 成就。 */
const BADGES: [string, string][] = [
  ['first', '🐾'], ['perfect', '🎯'], ['fever', '🔥'], ['clean', '🕊️'], ['comeback', '💡'], ['smash', '💥'],
  ['crew', '🚔'], ['album', '📖'], ['master', '👑'], ['daily', '📅'], ['cases', '🕵️'],
  ['ring', '📞'], ['tools', '🧰'],
];
/** 隱藏勳章：拿到之前只顯示 ？？？ 和一句提示（badge.<id>.hint）。 */
const SECRET_BADGES = ['ring', 'tools'];
/** 「換手高手」要用過幾種傢伙。 */
const TOOLS_NEEDED = 5;
/** 砸中時噴出幾片碎片。 */
const BITS = 14;
/** 節日換裝的小圖案。不用禮物盒：頭目戰裡禮物盒是誘餌。每個節日各帶一句提醒和頭目的開場白（content/ui 的 holiday）。 */
const HOLIDAYS = { xmas: ['🎄', '⭐', '🔔', '❄️'], newYear: ['🎆', '🎉', '✨', '🎊'], lunar: ['🧧', '🏮', '🍊', '🧨'], moon: ['🌕', '🥮', '🐇', '🏮'] };
/** 節日限定的裝扮，名稱和口訣在 content/ui 的 outfit.festive。 */
const FESTIVE: Record<keyof typeof HOLIDAYS, string> = { xmas: '🎄', newYear: '🎊', lunar: '🍊', moon: '🥮' };
/** 一串掛飾有幾個圖案。 */
const GARLAND = 7;
/** 打趴後的退場方式：道具圖示、離場的聲音。每種各帶一句防騙的話（content/ui 的 boss.exit）。 */
const EXITS = { balloon: { icon: '🎈', sound: 'boing' }, box: { icon: '📦', sound: 'pop' }, slip: { icon: '🍌', sound: 'boing' }, yarn: { icon: '🧶', sound: 'pop' }, rocket: { icon: '🚀', sound: 'boom' } } as const;
/** 騙子行李箱裡道具的圖示，順序對應 `patrol.suitcase.items`。 */
const SUITCASE: Record<string, string[]> = { raccoon: ['🎧', '⚠️', '🎁', '🧰', '💳', '📻', '📃', '🧮'], hamster: ['🧢', '📦', '🧾', '🎫', '🎀', '📷', '🪧', '🗝️'], weasel: ['📜', '🤧', '📱', '😭', '🚨', '👔', '🤫', '👜'], fox: ['👮', '📈', '🏷️', '👍', '🏆', '⏱️', '🗳️', '🪙'] };
/** 每次行李箱裡帶幾樣。 */
const SUITCASE_SHOW = 3;
const EXIT_IDS = Object.keys(EXITS) as (keyof typeof EXITS)[];
/** 離場動畫多久後換到結算（毫秒）；再按一次按鈕可以直接跳過。 */
const EXIT_MS = 900;
/** 防騙報告：總共判斷過幾張才顯示、一種管道判斷過幾張才列入「最要小心」。 */
const REPORT_MIN = 10;
const REPORT_CHANNEL_MIN = 3;
/** 「整他」可以丟的東西；名稱在 content/ui 的 payback.items。 */
const PAYBACK_ITEMS = ['🧶', '🐟', '💦'];

// ---------- 狀態 ----------
type Screen = 'title' | 'hub' | 'album' | 'patrol' | 'boss' | 'result' | 'quiz' | 'intro' | 'spot' | 'plan' | 'disguise' | 'bait' | 'payback' | 'seek' | 'bust' | 'card';
/** 找完破綻後怎麼對付騙子：鬧他（反釣）、直接抓、整他。三條路都會結案。 */
type Mode = 'bait' | 'catch' | 'payback';
type Say =
  | { kind: 'prompt' }
  | { kind: 'miss'; n: number }
  | { kind: 'tell'; tellId: string }
  | { kind: 'hint' }
  | { kind: 'all' };

/** 特別案件「整他」的打地鼠狀態。 */
interface Whack {
  hits: number;
  lastItem: number;
  hole: number;
  lastHit: number | null;
  combo: number;
  missed: boolean;
}
/** 從洞裡冒出來的東西。n 是亂數，用來挑好人的圖和要說的話。 */
interface Pop {
  hole: number;
  kind: 'boss' | 'friend' | 'bait';
  boxed: boolean;
  n: number;
}
/** 主線頭目戰。shield 是他現在拿來擋的那句話，要判斷真假才破得了。 */
interface Boss extends BossKind {
  hp: number;
  /** 還沒打出開場一擊。 */
  intro: boolean;
  shields: Card[];
  shield: Card | null;
  answer: Card['kind'] | null;
  used: number;
  pops: Pop[];
  lastHit: number | null;
  hits: number;
  combo: number;
  oops: 'empty' | 'friend' | 'bait' | 'open' | 'swap' | 'panic' | 'early' | 'busted' | null;
  /** 擋招時被看穿的那張卡（id）：他身上會一直戴著「詐騙」章；null 是還沒被看穿。 */
  busted: string | null;
  /** 第二階段開始了沒、跑到 RUN_ORDER 的第幾個、腳印在哪些洞。 */
  panic: boolean;
  spot: number;
  next: number[];
  /** 裝可憐：null 還沒演、ask 等玩家決定、fooled 玩家心軟了、done 演完了。 */
  plead: 'ask' | 'fooled' | 'done' | null;
  /** 剛打出去的力道，顯示成 -3。 */
  dealt: number;
  /** 還沒打到過好人或誘餌。 */
  clean: boolean;
  /** 打趴之後又多打了幾下。 */
  extra: number;
  /** 連中幾下進入狂熱。 */
  feverAt: number;
  /** 「雙胞胎日」：第一次擋招之後換誰上場；換下去的是誰。 */
  partner: BossKind | null;
  gone: string | null;
  /** 打趴後怎麼退場；已經交給警探、正在離場。 */
  exit: keyof typeof EXITS;
  leaving: boolean;
}
/** 主線一局的狀態。 */
interface Patrol {
  zone: string;
  /** 開局的日期：玩到跨過午夜，仍算開局那天的挑戰。 */
  day: string;
  /** 加強練習才有：練哪種管道、開局前的判對率。 */
  practice: { ch: string; before: number } | null;
  /** 每日挑戰才有：今天的規則。 */
  rule: DailyRule | null;
  deck: Card[];
  i: number;
  /** 這張卡玩家的判斷；null 表示還沒判斷。 */
  picked: 'scam' | 'safe' | null;
  /** 每張卡判對了沒有。 */
  marks: boolean[];
  combo: number;
  bestCombo: number;
  /** 這張卡判對後又多砸了幾下。 */
  smash: number;
  boss: Boss | null;
  /** 這一局新拿到的勳章；開始時圖鑑收了幾招（用來算新解鎖的傢伙）。 */
  badges: string[];
  had: number;
  /** 這一局新收進圖鑑幾張。 */
  fresh: number;
  stars: number;
  /** 這一局打完，有沒有開出新的一區。 */
  opened: string | null;
  /** 考考家人：第幾張、翻開答案了沒。 */
  /** 考考家人：第幾張、翻開沒、幾個人（0 還沒選、1 大家一起、2 以上輪流）、輪到的人按了什麼。 */
  quiz: { i: number; open: boolean; players: number; pick: Card['kind'] | null };
}
interface Run {
  caseId: string;
  found: string[];
  usedHint: boolean;
  hintSeg: string | null;
  missSeg: string | null;
  say: Say;
  /** 每回合選的回覆 id。 */
  picks: string[];
  /** 已看完反應、按過「繼續」的回合數。 */
  ack: number;
  mode: Mode;
  /** 「整他」：丟中次數、最後丟的東西、騙子現在在哪個洞、剛被丟中的洞、連續丟中幾下、剛才是否丟空。 */
  hits: number;
  lastItem: number;
  hole: number;
  lastHit: number | null;
  combo: number;
  missed: boolean;
  /** 「直接抓」：找到幾次、現在躲哪、找錯幾次、剛找錯的位置與翻出來的東西。 */
  seekFound: number;
  seekSpot: number;
  /** 這一次用哪幾個躲藏處（SEEK_COVERS 的索引）。 */
  seekCovers: number[];
  seekWrong: number;
  seekMiss: number | null;
  seekJunk: number;
  bustFrame: number;
}

const root = document.getElementById('app')!;
const save = loadSave();
setMuted(!!save.muted);
let lang: Lang = save.lang ?? detectLang();
let content: Content;
let ui: UiStrings;
let screen: Screen = 'title';
let run: Run | null = null;
let patrol: Patrol | null = null;
let cards: Card[] = [];
/** 這次開啟網頁後出現過的卡，抽牌時排後面，盡量不重複。 */
const seenCards = new Set<string>();
/** 從地圖直接看結案卡時使用。 */
let viewCaseId: string | null = null;
let toast: string | null = null;
let toastTimer = 0;
let missCount = 0;
/** 「整他」裡讓騙子換洞的計時器；每次重繪都先清掉。 */
let moveTimer = 0;
/** 下一次重繪時整個畫面震一下。 */
let quake = false;
/** 玩家在系統裡開了「減少動態效果」。 */
const calm = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
/** 隨機挑一個跟現在不同的位置。 */
const otherThan = (n: number, size: number): number => (n + 1 + Math.floor(Math.random() * (size - 1))) % size;
/** 案件地圖目前顯示的區域；null 表示還沒決定（預設跳到下一個沒破的案子所在的區）。 */
let zone: string | null = null;

// ---------- 工具 ----------
function t(path: string, vars?: Record<string, string | number>): string {
  let node: unknown = ui;
  for (const key of path.split('.')) node = (node as UiStrings | undefined)?.[key];
  let s = typeof node === 'string' ? node : path;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
  return s;
}
function tList(path: string): string[] {
  let node: unknown = ui;
  for (const key of path.split('.')) node = (node as UiStrings | undefined)?.[key];
  return Array.isArray(node) ? node : [];
}
const zoneCases = (z: string): Case[] => content.cases.filter((c) => c.zone === z).sort((a, b) => a.level - b.level);
/** 全部案件，依區域順序再依關卡排序。偽裝解鎖與「下一案」都照這個順序。 */
const allCases = (): Case[] => ZONE_ORDER.flatMap(zoneCases);
const zoneDone = (z: string): boolean => zoneCases(z).every((c) => isDone(c.id));
const roundOf = (z: string) => save.rounds?.[z];
/** 一區開放的條件：第一區，或前一區的主線打完過一局（舊存檔：前一區案件全破也算）。 */
const zoneOpen = (z: string): boolean => {
  const i = ZONE_ORDER.indexOf(z);
  if (i <= 0) return i === 0;
  const prev = ZONE_ORDER[i - 1];
  return zoneOpen(prev) && ((roundOf(prev)?.plays ?? 0) > 0 || zoneDone(prev));
};
const roundStars = (): number => [...ZONE_ORDER, ...PACKS].reduce((n, z) => n + (roundOf(z)?.stars ?? 0), 0);
const hasPlayed = (): boolean => doneCount() > 0 || [...ZONE_ORDER, ...PACKS].some((z) => (roundOf(z)?.plays ?? 0) > 0);
const maxStars = (): number => allCases().length * 3 + (ZONE_ORDER.length + PACKS.length) * 3;
/** 最新快報裡最近一則的發布日，顯示成當地日期。 */
function newsDate(pack: string): string {
  const latest = cards.map((c) => (c.zone === pack ? c.source?.published : undefined) ?? '').sort().pop();
  return latest ? shortDate(latest) : '';
}
function shortDate(iso: string): string {
  try {
    return new Date(`${iso}T00:00:00`).toLocaleDateString(lang, { month: 'numeric', day: 'numeric' });
  } catch {
    return iso;
  }
}
const currentZone = (): string => (zone ??= [...ZONE_ORDER].reverse().find(zoneOpen) ?? ZONE_ORDER[0]);
const caseById = (id: string): Case => content.cases.find((c) => c.id === id)!;
const isDone = (id: string): boolean => !!save.cases[id];
const doneCount = (): number => allCases().filter((c) => isDone(c.id)).length;
const totalStars = (): number => roundStars() + allCases().reduce((n, c) => n + (save.cases[c.id]?.stars ?? 0), 0);
const totalMinutes = (): number => allCases().reduce((n, c) => n + (save.cases[c.id]?.minutes ?? 0), 0);
function rankName(): string {
  const ranks = tList('hub.ranks');
  const level = RANK_STARS.filter((need) => totalStars() >= need).length - 1;
  return ranks[Math.min(level, ranks.length - 1)] ?? '';
}
/** 桌機鍵盤提示：只在有滑鼠的裝置顯示（見 style.css）。 */
const keyHint = (n: number): HTMLElement => h('kbd', { class: 'key-hint', 'aria-hidden': 'true' }, String(n));
const img = (name: string, alt: string, cls?: string): HTMLElement =>
  h('img', { src: sprite(name), alt, class: cls, draggable: 'false' });

function pickedReplies(c: Case, r: Run): Reply[] {
  return r.picks.map((id, i) => c.bait.rounds[i].replies.find((x) => x.id === id)!);
}
const bonusOf = (c: Case, reply: Reply): number => (reply.persona === c.bait.recommendedPersona ? 1 : 0);
function stallTotal(c: Case, r: Run): number {
  return pickedReplies(c, r).reduce((sum, x) => sum + x.stall + bonusOf(c, x), 0);
}
function starsOf(c: Case, r: Run): { detective: boolean; staller: boolean; total: number } {
  const detective = !r.usedHint && r.found.length === c.tells.length;
  const staller =
    r.mode === 'payback'
      ? r.hits >= PAYBACK_HITS
      : r.mode === 'catch'
        ? r.seekFound >= SEEK_ROUNDS && r.seekWrong === 0
        : stallTotal(c, r) >= c.patience;
  return { detective, staller, total: 1 + Number(detective) + Number(staller) };
}
function regionName(code: string): string {
  try {
    return new Intl.DisplayNames([lang], { type: 'region' }).of(code) ?? code;
  } catch {
    return code;
  }
}

function listOf(items: string[]): string {
  try {
    return new Intl.ListFormat(lang, { style: 'short', type: 'conjunction' }).format(items);
  } catch {
    return items.join(' / ');
  }
}

function go(next: Screen): void {
  screen = next;
  render();
  window.scrollTo(0, 0);
}
function showToast(text: string): void {
  toast = text;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast = null;
    render(false);
  }, 2200);
  render();
}
async function setLang(next: Lang): Promise<void> {
  const loaded = await loadLang(next);
  lang = next;
  content = loaded.content;
  ui = loaded.ui;
  cards = loaded.cards;
  // 換語言時，進行中的一局換成同一批卡的新語言版本。
  if (patrol) {
    const swap = (d: Card): Card => cards.find((x) => x.id === d.id) ?? d;
    patrol.deck = patrol.deck.map(swap);
    if (patrol.boss) {
      patrol.boss.shields = patrol.boss.shields.map(swap);
      patrol.boss.shield = patrol.boss.shield && swap(patrol.boss.shield);
    }
  }
  save.lang = next;
  writeSave(save);
  document.documentElement.lang = next;
  document.title = t('app.title');
  render();
}
const shuffled = <T,>(list: T[]): T[] => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const today = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
/** 今天是哪個節日。農曆由瀏覽器內建的曆法換算（可能差一天，所以都留了前後幾天）；不支援就只過國曆的節。 */
function holiday(): keyof typeof HOLIDAYS | null {
  const d = new Date();
  const md = (d.getMonth() + 1) * 100 + d.getDate();
  if (md >= 1215 && md <= 1226) return 'xmas';
  if (md >= 1227 || md <= 103) return 'newYear';
  const f = new Intl.DateTimeFormat('en-u-ca-chinese', { month: 'numeric', day: 'numeric' });
  if (f.resolvedOptions().calendar !== 'chinese') return null;
  const part = (type: string): number => Number(f.formatToParts(d).find((p) => p.type === type)?.value);
  const lunar = part('month') * 100 + part('day');
  if (lunar >= 1224 || lunar <= 115) return 'lunar';
  return lunar >= 809 && lunar <= 816 ? 'moon' : null;
}
const dailyDone = (): boolean => save.daily?.last === today();
/** 星期六隔週輪流：簡訊日、信箱日。 */
function dailyRule(): DailyRule {
  const week = Math.floor(Date.parse(`${today()}T00:00:00Z`) / (7 * 86400000));
  const day = new Date().getDay();
  return day === 6 && week % 2 === 0 ? MAIL_DAY : DAILY_RULES[day];
}
/** 今日規則第一張卡的貓偵探短句：同一種規則每次輪到就換下一句（星期六兩種規則隔週輪，所以除以二）。 */
function dailyCatLine(rule: DailyRule): string {
  const lines = tList(`daily.${rule.id}.cat`);
  const week = Math.floor(Date.parse(`${today()}T00:00:00Z`) / (7 * 86400000));
  const turn = rule.id === 'sms' || rule.id === 'mail' ? Math.floor(week / 2) : week;
  return lines[turn % lines.length] ?? '';
}
/** 記下一張卡判對或判錯；第一次判對的詐騙卡會收進圖鑑，回傳是不是新收的。 */
function record(card: Card, ok: boolean): boolean {
  const all = (save.cards ??= {});
  const old = all[card.id] ?? { seen: 0, right: 0, last: false };
  all[card.id] = { seen: old.seen + 1, right: old.right + Number(ok), last: ok };
  const key = today().slice(0, 7);
  if (save.month?.key !== key) save.month = { key, channels: {} };
  const m = (save.month.channels[card.channel] ??= { seen: 0, right: 0 });
  m.seen++;
  m.right += Number(ok);
  writeSave(save);
  return ok && card.kind === 'scam' && old.right === 0;
}
const collected = (c: Card): boolean => (save.cards?.[c.id]?.right ?? 0) > 0;
const scamCards = (): Card[] => cards.filter((c) => c.kind === 'scam');
/** 這一區的騙術全收進圖鑑了。之後加了新卡，會自動變回還沒收齊。 */
const zoneFull = (z: string): boolean => {
  const list = scamCards().filter((c) => c.zone === z);
  return list.length > 0 && list.every(collected);
};
/** 抽牌順序：從沒判斷過的（每週新加的卡會先出現）→ 上次判錯的 → 其他 → 這次開遊戲已出現過的。 */
function drawRank(c: Card): number {
  if (seenCards.has(c.id)) return 3;
  const r = save.cards?.[c.id];
  return !r ? 0 : r.last ? 2 : 1;
}
/** 用日期當種子的洗牌：同一天、同一版題庫，每個人抽到同一組。 */
function seeded<T>(list: T[], seed: string): T[] {
  let n = 2166136261;
  for (const ch of seed) n = Math.imul(n ^ ch.charCodeAt(0), 16777619);
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    n = (Math.imul(n ^ (n >>> 15), 2246822519) + 0x6d2b79f5) | 0;
    const j = ((n ^ (n >>> 13)) >>> 0) % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
/** 正常卡至少留這麼多張給「很像詐騙但其實正常」的（Card.tricky）。 */
const TRICKY_MIN = 1;
/** 從排好順序的正常卡裡拿 n 張，保證裡面有 TRICKY_MIN 張很像詐騙的。 */
function pickSafe(list: Card[], n: number): Card[] {
  const must = list.filter((c) => c.tricky).slice(0, TRICKY_MIN);
  return [...must, ...list.filter((c) => !must.includes(c))].slice(0, n);
}
function drawDaily(rule: DailyRule, seed: string): Card[] {
  const all = (kind: Card['kind']): Card[] => seeded(cards.filter((c) => c.kind === kind && (!rule.pick || rule.pick(c))), seed + kind);
  const deck = seeded([...all('scam').slice(0, DECK_SCAM), ...pickSafe(all('safe'), DECK_SAFE)], seed);
  deck.forEach((c) => seenCards.add(c.id));
  return deck;
}
/** 抽一局的卡：大部分來自這一區，少數從已開放的舊區抽來複習。順序見 drawRank。 */
function drawDeck(z: string): Card[] {
  const older = ZONE_ORDER.slice(0, Math.max(0, ZONE_ORDER.indexOf(z)));
  const take = (kind: Card['kind'], zones: string[], n: number): Card[] => {
    const pool = shuffled(cards.filter((c) => c.kind === kind && zones.includes(c.zone)));
    pool.sort((a, b) => drawRank(a) - drawRank(b));
    // 很像詐騙的正常卡從這一區抽；複習舊區的那張不用保證。
    return kind === 'safe' && zones !== older ? pickSafe(pool, n) : pool.slice(0, n);
  };
  const oldScam = take('scam', older, DECK_OLD_SCAM);
  const oldSafe = take('safe', older, DECK_OLD_SAFE);
  const deck = shuffled([
    ...oldScam,
    ...take('scam', [z], DECK_SCAM - oldScam.length),
    ...oldSafe,
    ...take('safe', [z], DECK_SAFE - oldSafe.length),
  ]);
  deck.forEach((c) => seenCards.add(c.id));
  return deck;
}
/** 卡片夠一局的管道才練。真假太懸殊（例如幾乎沒有詐騙卡）會練成「這種都沒問題」，反而教錯。 */
const canPractice = (ch: string): boolean => {
  const n = (kind: Card['kind']): number => cards.filter((c) => c.channel === ch && c.kind === kind).length;
  return n('scam') >= DECK_SCAM && n('safe') >= DECK_SAFE;
};
/** 加強練習的一局：這種管道判錯過的先來，再來是沒看過的。 */
function drawPractice(ch: string): Card[] {
  const rank = (c: Card): number => {
    const r = save.cards?.[c.id];
    return !r ? 1 : r.last ? 2 : 0;
  };
  const all = (kind: Card['kind']): Card[] => shuffled(cards.filter((c) => c.kind === kind && c.channel === ch)).sort((a, b) => rank(a) - rank(b));
  const deck = shuffled([...all('scam').slice(0, DECK_SCAM), ...pickSafe(all('safe'), DECK_SAFE)]);
  deck.forEach((c) => seenCards.add(c.id));
  return deck;
}
/** 這一局的名字；加強練習要帶管道。 */
const roundName = (p: Patrol): string => (p.practice ? t('practice.title', { channel: t(`enums.channel.${p.practice.ch}`) }) : t(`zones.${p.zone}`));
function startPatrol(z: string, ch = ''): void {
  run = null;
  viewCaseId = null;
  if (ZONE_ORDER.includes(z)) zone = z;
  const rule = z === DAILY ? dailyRule() : null;
  const day = today();
  patrol = { zone: z, practice: ch ? { ch, before: channelRate(ch) } : null, day, rule, deck: ch ? drawPractice(ch) : rule ? drawDaily(rule, day) : drawDeck(z), i: 0, picked: null, marks: [], combo: 0, bestCombo: 0, smash: 0, boss: null, badges: [], had: collectedCount(), fresh: 0, stars: 0, opened: null, quiz: newQuiz() };
  sfx('tap');
  go('patrol');
}
function finishPatrol(p: Patrol): void {
  const right = p.marks.filter(Boolean).length;
  p.stars = 1 + Number(right >= PATROL_STAR2) + Number(right >= PATROL_STAR3);
  const next = ZONE_ORDER.includes(p.zone) ? ZONE_ORDER[ZONE_ORDER.indexOf(p.zone) + 1] : undefined;
  const wasOpen = !next || zoneOpen(next);
  const old = roundOf(p.zone);
  (save.rounds ??= {})[p.zone] = {
    stars: Math.max(old?.stars ?? 0, p.stars),
    best: Math.max(old?.best ?? 0, right),
    combo: Math.max(old?.combo ?? 0, p.bestCombo),
    plays: (old?.plays ?? 0) + 1,
  };
  if (p.zone === DAILY && save.daily?.last !== p.day) save.daily = { last: p.day, days: (save.daily?.days ?? 0) + 1 };
  for (const art of [p.boss?.art, p.boss?.gone]) if (art) (save.caught ??= {})[art] = (save.caught?.[art] ?? 0) + 1;
  checkBadges(p, right);
  delete save.resume;
  writeSave(save);
  p.opened = next && !wasOpen ? next : null;
}
/** 特別案件剛開始時的狀態。 */
function newRun(id: string): Run {
  return {
    caseId: id,
    found: [],
    usedHint: false,
    hintSeg: null,
    missSeg: null,
    say: { kind: 'prompt' },
    picks: [],
    ack: 0,
    mode: 'bait',
    hits: 0,
    lastItem: 0,
    hole: 0,
    lastHit: null,
    combo: 0,
    missed: false,
    seekFound: 0,
    seekSpot: Math.floor(Math.random() * SEEK_SHOW),
    seekCovers: shuffled(SEEK_COVERS.map((_, i) => i)).slice(0, SEEK_SHOW),
    seekWrong: 0,
    seekMiss: null,
    seekJunk: 0,
    bustFrame: 0,
  };
}
function startCase(id: string): void {
  patrol = null;
  viewCaseId = null;
  zone = caseById(id).zone;
  run = newRun(id);
  sfx('tap');
  go('intro');
}

// ---------- 共用元件 ----------
function topbar(title: string, showHome = true): HTMLElement {
  const other = LANGS.find((l) => l !== lang)!;
  return h(
    'header',
    { class: 'topbar' },
    showHome
      ? h('button', { class: 'btn-ghost', onclick: () => go('hub') }, '‹ ', t('app.home'))
      : h('span', { class: 'topbar-spacer' }),
    h('h1', { class: 'topbar-title' }, title),
    h(
      'div',
      { class: 'topbar-tools' },
      h(
        'button',
        {
          class: 'btn-ghost btn-sound',
          'aria-label': t(save.muted ? 'app.soundOff' : 'app.soundOn'),
          'aria-pressed': String(!save.muted),
          onclick: () => {
            save.muted = !save.muted;
            setMuted(save.muted);
            writeSave(save);
            sfx('tap');
            render();
          },
        },
        save.muted ? '🔇' : '🔊',
      ),
      h('button', { class: 'btn-ghost', lang: other, onclick: () => void setLang(other) }, t('app.switchLang')),
    ),
  );
}
function stars(n: number): HTMLElement {
  return h(
    'span',
    { class: 'stars', role: 'img', 'aria-label': t('alt.star', { n }) },
    [0, 1, 2].map((i) => h('span', { class: cx('star', i < n && 'on'), 'aria-hidden': 'true' }, '★')),
  );
}
function confetti(): HTMLElement {
  return h(
    'div',
    { class: 'confetti', 'aria-hidden': 'true' },
    Array.from({ length: CONFETTI_PIECES }, (_, i) =>
      h('i', { style: `left:${(i * 37) % 100}%;animation-delay:${(i % 6) * 0.13}s;background:var(--c${i % 4})` }),
    ),
  );
}
/** 節日掛飾；平常日子不出現。 */
function garland(): Child {
  const day = holiday();
  return day && h('span', { class: 'garland', 'aria-hidden': 'true' }, Array.from({ length: GARLAND }, (_, i) => h('i', null, HOLIDAYS[day][i % HOLIDAYS[day].length])));
}
/** 砸中時四散的碎片；節日時有一半換成節日圖案。 */
function bits(): HTMLElement {
  const day = holiday();
  return h(
    'span',
    { class: 'bits', 'aria-hidden': 'true' },
    Array.from({ length: BITS }, (_, i) => {
      const a = (i / BITS) * Math.PI * 2;
      const d = 80 + ((i * 53) % 70);
      const to = `--x:${Math.round(Math.cos(a) * d)}px;--y:${Math.round(Math.sin(a) * d)}px`;
      if (day && i % 2) return h('i', { class: 'pic', style: to }, HOLIDAYS[day][(i >> 1) % HOLIDAYS[day].length]);
      return h('i', { style: `${to};background:var(--c${i % 4})` });
    }),
  );
}
/** 手機輕震一下。關掉聲音或要求減少動態時不震。 */
function buzz(ms: number): void {
  if (!save.muted && !calm()) navigator.vibrate?.(ms);
}
/** 這一關第一次玩時會登場的新偽裝。 */
function freshPersona(c: Case): Persona | undefined {
  if (isDone(c.id)) return undefined;
  const index = allCases().findIndex((x) => x.id === c.id);
  return PERSONAS.find((p) => PERSONA_UNLOCK[p] > 0 && PERSONA_UNLOCK[p] === index);
}
function chip(text: string, cls?: string): HTMLElement {
  return h('span', { class: cx('chip', cls) }, text);
}
function safety(text: string): HTMLElement {
  return h('p', { class: 'safety', role: 'note' }, h('span', { 'aria-hidden': 'true' }, '🛡️ '), text);
}

// ---------- 畫面：標題 ----------
// ---------- 繼續上次 ----------
// 一局玩到一半的進度放在存檔的 resume（選填）。卡片只記 id；頭目戰只記「到頭目了」，回來從開頭打。
const RUN_SCREENS: Screen[] = ['intro', 'spot', 'plan', 'disguise', 'bait', 'payback', 'seek', 'bust'];
function remember(): void {
  let next: Resume | null = null;
  // stars 大於 0 表示已經結算過，不用再記。
  if (patrol && patrol.stars === 0 && (screen === 'patrol' || screen === 'boss')) {
    const p = patrol;
    next = {
      kind: 'patrol', zone: p.zone, day: p.day, rule: p.rule?.id ?? null, practice: p.practice, deck: p.deck.map((c) => c.id), i: p.i, picked: p.picked, marks: p.marks,
      combo: p.combo, bestCombo: p.bestCombo, smash: p.smash, badges: p.badges, had: p.had, fresh: p.fresh, boss: screen === 'boss',
    };
  } else if (run && RUN_SCREENS.includes(screen)) next = { kind: 'case', screen, run: { ...run } };
  if (!next || JSON.stringify(next) === JSON.stringify(save.resume)) return;
  save.resume = JSON.parse(JSON.stringify(next)) as Resume;
  writeSave(save);
}
/** 把記下來的一局還原；對不上現在的題庫就回傳 null，當作沒有。 */
function savedPatrol(): Patrol | null {
  const r = save.resume;
  if (r?.kind !== 'patrol') return null;
  const deck = r.deck.map((id) => cards.find((c) => c.id === id)).filter((c): c is Card => !!c);
  const known = [...ZONE_ORDER, ...PACKS, DAILY, PRACTICE].includes(r.zone);
  const rule = r.rule === null ? null : ([...DAILY_RULES, MAIL_DAY].find((x) => x.id === r.rule) ?? undefined);
  const judged = r.boss ? deck.length : r.i + Number(r.picked !== null);
  if (!known || rule === undefined || deck.length < r.deck.length || r.i >= deck.length || r.marks.length !== judged) return null;
  if ((r.zone === DAILY) !== (rule !== null) || (r.zone === PRACTICE) !== (r.practice !== null)) return null;
  return {
    zone: r.zone, day: r.day, practice: r.practice, rule, deck, i: r.i, picked: r.picked, marks: r.marks, combo: r.combo, bestCombo: r.bestCombo, smash: r.smash,
    boss: null, badges: r.badges, had: r.had, fresh: r.fresh, stars: 0, opened: null, quiz: newQuiz(),
  };
}
function savedRun(): { run: Run; screen: Screen } | null {
  const r = save.resume;
  if (r?.kind !== 'case') return null;
  const at = r.screen as Screen;
  const c = content.cases.find((x) => x.id === r.run.caseId);
  if (!c || !RUN_SCREENS.includes(at)) return null;
  const base = newRun(c.id);
  const old = r.run as Partial<Run>;
  const num = (v: unknown, or: number): number => (typeof v === 'number' && Number.isInteger(v) && v >= 0 ? v : or);
  const picks = (Array.isArray(old.picks) ? old.picks : []).filter((id, i) => c.bait.rounds[i]?.replies.some((x) => x.id === id));
  const covers = Array.isArray(old.seekCovers) && old.seekCovers.length === SEEK_SHOW && old.seekCovers.every((x) => SEEK_COVERS[x]) ? old.seekCovers : base.seekCovers;
  return {
    screen: at,
    run: {
      ...base,
      found: (Array.isArray(old.found) ? old.found : []).filter((id) => c.tells.some((x) => x.id === id)),
      usedHint: old.usedHint === true,
      picks,
      ack: Math.min(num(old.ack, 0), picks.length),
      mode: old.mode === 'catch' || old.mode === 'payback' ? old.mode : 'bait',
      hits: num(old.hits, 0),
      seekFound: num(old.seekFound, 0),
      seekSpot: Math.min(num(old.seekSpot, 0), SEEK_SHOW - 1),
      seekCovers: covers,
      seekWrong: num(old.seekWrong, 0),
      bustFrame: Math.min(num(old.bustFrame, 0), OWL_FRAMES.length - 1),
    },
  };
}
/** 上次玩到哪裡，給標題畫面看的一句話；沒有就是空字串。 */
function resumeLabel(): string {
  const p = savedPatrol();
  if (p) return t(save.resume?.kind === 'patrol' && save.resume.boss ? 'title.atBoss' : 'title.atCard', { zone: roundName(p), n: p.i + 1 });
  const r = savedRun();
  return r ? t('title.atCase', { name: caseById(r.run.caseId).title }) : '';
}
function resume(): void {
  const atBoss = save.resume?.kind === 'patrol' && save.resume.boss;
  const p = savedPatrol();
  const r = savedRun();
  viewCaseId = null;
  sfx('tap');
  if (p) {
    run = null;
    patrol = p;
    if (ZONE_ORDER.includes(p.zone)) zone = p.zone;
    p.deck.forEach((c) => seenCards.add(c.id));
    if (atBoss) p.boss = newBoss(p);
    go(atBoss ? 'boss' : 'patrol');
  } else if (r) {
    patrol = null;
    run = r.run;
    zone = caseById(r.run.caseId).zone;
    go(r.screen);
  } else go('hub');
}
/** 重新開始：同一種再開一局新的。收藏、星星都不動。 */
function restart(): void {
  const r = save.resume;
  delete save.resume;
  writeSave(save);
  if (r?.kind === 'patrol') startPatrol(r.zone, r.practice?.ch);
  else if (r) startCase(r.run.caseId);
  else startPatrol(currentZone());
}
function titleScreen(): Child {
  const left = resumeLabel();
  const day = holiday();
  // 家裡的約定選滿了，就跟裝扮口訣輪流出現，一次一件；畫面才不會越疊越長。
  const promises = (save.pledge ?? []).map((i) => tList('album.pledge.items')[i]).filter(Boolean);
  const promise = promises.length >= PLEDGE_MAX && (look().icon === '' || totalPlays() % 2 === 0) ? promises[Math.floor(totalPlays() / 2) % promises.length] : '';
  return [
    topbar('', false),
    h(
      'main',
      { class: 'screen title' },
      h('div', { class: 'banner' }, h('img', { src: sprite('bg_title'), alt: '' }), hat(), garland()),
      h('h2', { class: 'logo bounce' }, t('app.title')),
      h('p', { class: 'tagline' }, t('app.tagline')),
      // 有上次的進度時口號移到按鈕下面，小手機不用捲動就看得到兩個選項。
      !left && h('p', { class: 'motto' }, t('app.motto')),
      hasPlayed() &&
        h(
          'p',
          { class: 'title-stats' },
          h('span', { class: 'rank' }, rankName()),
          t('title.stats', { n: totalMinutes(), stars: totalStars() }),
        ),
      left
        ? [
            h('button', { class: 'btn-primary glow', onclick: resume }, '▶ ', t('title.resume')),
            h('button', { class: 'btn-secondary', onclick: restart }, '🔄 ', t('title.restart')),
            h('p', { class: 'resume-note' }, h('strong', null, left), ' ', t('title.resumeNote')),
          ]
        : h(
            'button',
            {
              class: 'btn-primary glow',
              onclick: () => startPatrol(currentZone()),
            },
            hasPlayed() ? t('app.resume') : t('app.start'),
          ),
      hasPlayed() && h('button', { class: 'btn-secondary', onclick: () => go('hub') }, t('app.home')),
      left && h('p', { class: 'motto' }, t('app.motto')),
      // 戴節日款時，下面那句節日提醒就夠了。
      promise !== '' && h('p', { class: 'tip-chip' }, '🏠 ', t('title.pledge', { text: promise })),
      promise === '' && look().icon !== '' && look().id !== day && h('p', { class: 'tip-chip' }, look().icon, ' ', look().rhyme),
      day && h('p', { class: 'tip-chip' }, HOLIDAYS[day][0], ' ', t(`holiday.${day}.tip`)),
      // 玩過的人不用再看一次玩法。放在按鈕下面，小手機不用捲動就看得到「開始」。
      !hasPlayed() && h('ol', { class: 'pitch' }, tList('title.pitch').map((s) => h('li', null, s))),
      safety(t('title.notice')),
    ),
  ];
}

// ---------- 畫面：案件地圖 ----------
/** 地圖海面上的小牢房：抓到過的騙子一種一個，點了直接到收押所。一個都還沒抓到就不出現。 */
function mapJail(): Child {
  const inside = VILLAINS.filter((v) => (save.caught?.[v] ?? 0) > 0);
  if (!inside.length) return null;
  return h(
    'button',
    {
      class: 'map-jail',
      'aria-label': t('hub.jail', { n: inside.length }),
      onclick: () => {
        sfx('boing');
        go('album');
        const jail = root.querySelector('.jail');
        jail?.closest('section')?.scrollIntoView();
        jail?.querySelector('button')?.focus({ preventScroll: true });
      },
    },
    inside.map((v) => h('span', { class: `mug mug-${v}`, 'aria-hidden': 'true' }, villain(v, 5, 'mug-shot'))),
  );
}
function hubScreen(): Child {
  const left = resumeLabel();
  const here = currentZone();
  const cases = zoneCases(here);
  const done = doneCount();
  const pickZone = (z: string): void => {
    const i = ZONE_ORDER.indexOf(z);
    if (i < 0) return showToast(t('hub.zoneLocked', { zone: t(`zones.${z}`) }));
    if (!zoneOpen(z)) return showToast(t('hub.zoneNeed', { zone: t(`zones.${ZONE_ORDER[i - 1]}`) }));
    zone = z;
    sfx('tap');
    render();
  };
  return [
    topbar(t('hub.heading'), false),
    h(
      'main',
      { class: 'screen hub' },
      h(
        'div',
        { class: 'map' },
        h('img', { src: sprite('bg_map'), alt: t('alt.map') }),
        Object.entries(ZONE_PINS).map(([z, [x, y]]) => {
          const open = ZONE_ORDER.includes(z) && zoneOpen(z);
          return h(
            'button',
            {
              class: cx('pin', open ? 'open' : 'locked', z === here && 'here'),
              style: `left:${x}%;top:${y}%`,
              'aria-label': t(`zones.${z}`),
              onclick: () => pickZone(z),
            },
            open ? '' : '🔒',
          );
        }),
        mapJail(),
      ),
      h(
        'div',
        { class: 'zone-tabs', role: 'tablist' },
        ZONE_ORDER.map((z, i) => {
          const open = zoneOpen(z);
          return h(
            'button',
            {
              class: cx('zone-tab', z === here && 'selected', !open && 'locked'),
              role: 'tab',
              'aria-selected': String(z === here),
              onclick: () => pickZone(z),
            },
            h('span', { class: 'zone-num' }, open ? String(i + 1) : '🔒'),
            h('span', null, t(`zones.${z}`)),
            (roundOf(z)?.plays ?? 0) > 0 && h('span', { class: 'zone-check', 'aria-hidden': 'true' }, '✓'),
          );
        }),
      ),
      h('h2', { class: cx('section-title', zoneFull(here) && 'gold') }, t('hub.cases', { n: ZONE_ORDER.indexOf(here) + 1, zone: t(`zones.${here}`) })),
      h(
        'div',
        { class: 'patrol-box' },
        img('raccoon_mood_3', '', 'patrol-art'),
        h(
          'div',
          null,
          h('p', { class: 'patrol-pitch' }, t('hub.patrolPitch')),
          roundOf(here) &&
            h('p', { class: 'patrol-best' }, stars(roundOf(here)!.stars), ' ', t('hub.best', { n: roundOf(here)!.best, combo: roundOf(here)!.combo })),
        ),
        h('button', { class: 'btn-primary glow', onclick: () => startPatrol(here) }, t(roundOf(here) ? 'patrol.again' : 'hub.patrol')),
        // 玩到一半回地圖，也能接回去。
        left && h('button', { class: 'btn-secondary hub-resume', onclick: resume }, h('span', null, '▶ ', t('title.resume')), h('small', null, left)),
      ),
      h('h2', { class: 'section-title' }, t('hub.special')),
      h('p', { class: 'section-note' }, t('hub.specialNote')),
      h(
        'ul',
        { class: 'case-list' },
        cases.map((c, i) => {
          const unlocked = i === 0 || isDone(cases[i - 1].id);
          const finished = isDone(c.id);
          return h(
            'li',
            { class: cx('case-row', !unlocked && 'locked', finished && 'done') },
            h(
              'div',
              { class: 'case-row-head' },
              h('span', { class: 'case-level' }, t('hub.levelLabel', { n: c.level })),
              finished ? stars(save.cases[c.id].stars) : chip(t(`enums.channel.${c.channel}`)),
            ),
            h('h3', null, unlocked ? c.title : '？？？'),
            unlocked ? h('p', { class: 'case-summary' }, c.summary) : h('p', { class: 'case-summary' }, t('hub.locked')),
            unlocked &&
              h(
                'div',
                { class: 'row-actions' },
                h(
                  'button',
                  { class: 'btn-secondary', onclick: () => startCase(c.id) },
                  finished ? t('hub.replay') : t('hub.play'),
                ),
                finished &&
                  h(
                    'button',
                    {
                      class: 'btn-secondary',
                      onclick: () => {
                        run = null;
                        viewCaseId = c.id;
                        go('card');
                      },
                    },
                    t('hub.card'),
                  ),
              ),
          );
        }),
      ),
      h(
        'div',
        { class: 'duo' },
        h(
          'button',
          { class: 'pack', onclick: () => startPatrol(DAILY) },
          h('span', { class: 'pack-icon', 'aria-hidden': 'true' }, dailyDone() ? '✅' : dailyRule().icon),
          h('strong', null, t('zones.daily')),
          h('span', { class: 'pack-note' }, t('hub.dailyToday', { rule: t(`daily.${dailyRule().id}.name`) })),
          save.daily && h('span', { class: 'pack-note' }, t('hub.dailyDays', { n: save.daily.days })),
        ),
        h(
          'button',
          { class: 'pack', onclick: () => go('album') },
          h('span', { class: 'pack-icon', 'aria-hidden': 'true' }, '📖'),
          h('strong', null, t('album.heading')),
          h('span', { class: 'pack-note' }, t('album.count', { n: scamCards().filter(collected).length, total: scamCards().length })),
        ),
      ),
      h(
        'div',
        { class: 'scoreboard' },
        img('hero_face_smirk', '', 'face'),
        h(
          'div',
          null,
          h('strong', { class: 'rank' }, rankName()),
          h('span', null, t('hub.score', { stars: totalStars(), max: maxStars(), n: totalMinutes() })),
        ),
      ),
      h('h2', { class: 'section-title' }, t('hub.packs')),
      h(
        'div',
        { class: 'pack-row' },
        PACKS.map((k) =>
          h(
            'button',
            { class: 'pack', onclick: () => startPatrol(k) },
            h('span', { class: 'pack-icon', 'aria-hidden': 'true' }, PACK_ICON[k]),
            h('strong', null, t(`zones.${k}`)),
            h('span', { class: 'pack-note' }, newsDate(k) ? t('hub.newsDate', { date: newsDate(k) }) : t('hub.classicNote')),
            roundOf(k) && stars(roundOf(k)!.stars),
          ),
        ),
      ),
      h('h2', { class: 'section-title' }, t('hub.ladder')),
      h(
        'figure',
        { class: 'ladder' },
        h('img', { src: sprite('bg_ladder'), alt: '', loading: 'lazy' }),
        h('figcaption', null, t('hub.ladderHint', { done, total: allCases().length })),
      ),
      safety(content.defaultSafetyNotice),
    ),
  ];
}

// ---------- 畫面：接案 ----------
function introScreen(c: Case): Child {
  return [
    topbar(t('hub.levelLabel', { n: c.level })),
    h(
      'main',
      { class: 'screen intro', style: `background-image:url(${sprite('bg_hideout')})` },
      h(
        'div',
        { class: 'panel intro-panel' },
        h('div', { class: 'ring' }, img('hero_face_gasp', t('alt.hero'), 'face'), h('p', null, t('intro.ring'))),
        h('div', { class: 'chips' }, chip(t(`enums.channel.${c.channel}`)), chip(t(`enums.villain.${c.villain.tier}`))),
        h('h2', null, c.title),
        h('p', null, c.summary),
        c.level === 1 && safety(t('intro.tutorial')),
        h('button', { class: 'btn-primary', onclick: () => go('spot') }, t('intro.accept')),
      ),
    ),
  ];
}

// ---------- 畫面：找破綻 ----------
function spotScreen(c: Case, r: Run): Child {
  const total = c.tells.length;
  const tap = (segId: string, tellId?: string): void => {
    r.hintSeg = null;
    r.missSeg = null;
    if (tellId) {
      if (!r.found.includes(tellId)) r.found.push(tellId);
      r.say = { kind: 'tell', tellId };
      sfx(r.found.length === total ? 'win' : 'ding');
    } else {
      sfx('boop');
      r.missSeg = segId;
      r.say = { kind: 'miss', n: missCount++ };
    }
    render();
  };
  const hint = (): void => {
    const seg = c.message.segments.find((s) => s.tellId && !r.found.includes(s.tellId));
    if (!seg) return;
    r.usedHint = true;
    r.hintSeg = seg.id;
    r.say = { kind: 'hint' };
    render();
  };

  const allFound = r.found.length === total;
  let face = 'hero_face_think';
  let bubble: Child = t('spot.prompt');
  if (r.say.kind === 'miss') {
    const lines = tList('spot.miss');
    bubble = lines[r.say.n % lines.length];
  } else if (r.say.kind === 'hint') {
    face = 'hero_face_wink';
    bubble = t('spot.hintLine');
  } else if (r.say.kind === 'tell') {
    const { tellId } = r.say;
    const tell = c.tells.find((x) => x.id === tellId)!;
    face = allFound ? 'hero_face_laugh' : 'hero_face_inspect';
    bubble = [
      h('strong', null, tell.label),
      ' ',
      chip(t(`enums.tellCategory.${tell.category}`), 'chip-tell'),
      h('span', { class: 'explain' }, tell.explanation),
      allFound && h('span', { class: 'all-found' }, t('spot.allFound')),
    ];
  }

  return [
    topbar(t('spot.heading')),
    h(
      'main',
      { class: 'screen spot' },
      h(
        'section',
        { class: cx('message', `ch-${c.channel}`) },
        h(
          'div',
          { class: 'message-head' },
          h('span', { 'aria-hidden': 'true' }, c.channel === 'popup' ? '⚠️' : c.channel === 'call' ? '📞' : c.channel === 'sms' ? '💬' : '✉️'),
          h('span', null, c.message.senderLabel),
          chip(t(`enums.channel.${c.channel}`)),
        ),
        c.message.segments.map((s, i) => {
          const found = !!s.tellId && r.found.includes(s.tellId);
          const just = found && r.say.kind === 'tell' && r.say.tellId === s.tellId;
          return h(
            'button',
            {
              class: cx('seg', found && 'found', just && 'just', r.hintSeg === s.id && 'hinted', r.missSeg === s.id && 'missed'),
              'aria-pressed': String(found),
              onclick: () => tap(s.id, s.tellId),
            },
            keyHint(i + 1),
            s.text,
          );
        }),
      ),
      h(
        'section',
        { class: 'dock' },
        h(
          'div',
          { class: 'cat-says', 'aria-live': 'polite' },
          img(face, t('alt.hero'), 'face'),
          h('div', { class: 'bubble' }, bubble),
        ),
        h(
          'div',
          { class: 'dock-actions' },
          h(
            'span',
            { class: 'paws', role: 'img', 'aria-label': t('spot.progress', { found: r.found.length, total }) },
            c.tells.map((_, i) => h('span', { class: cx('paw', i < r.found.length && 'on'), 'aria-hidden': 'true' }, '🐾')),
          ),
          h(
            'button',
            { class: 'btn-secondary btn-icon', disabled: allFound, onclick: hint },
            img('item_bot', '', 'icon'),
            t('spot.hint'),
          ),
          h(
            'button',
            { class: cx('btn-primary', allFound && 'glow'), disabled: r.found.length === 0, onclick: () => go('plan') },
            r.found.length === 0 ? t('spot.needOne') : t('spot.next'),
          ),
        ),
      ),
    ),
  ];
}

// ---------- 畫面：怎麼對付他 ----------
function planScreen(c: Case, r: Run): Child {
  const choose = (mode: Mode): void => {
    r.mode = mode;
    sfx('tap');
    if (mode === 'bait') go(freshPersona(c) ? 'disguise' : 'bait');
    else if (mode === 'payback') go('payback');
    else go('seek');
  };
  const option = (mode: Mode, icon: string, n: number): HTMLElement =>
    h(
      'button',
      { class: 'plan-option', onclick: () => choose(mode) },
      icon.startsWith('item_') ? img(icon, '', 'plan-icon') : h('span', { class: 'plan-icon plan-emoji', 'aria-hidden': 'true' }, icon),
      h('span', null, h('strong', null, t(`plan.${mode}.name`)), h('span', { class: 'plan-desc' }, t(`plan.${mode}.desc`))),
      keyHint(n),
    );
  return [
    topbar(t('plan.heading')),
    h(
      'main',
      { class: 'screen plan' },
      h(
        'div',
        { class: 'cat-says' },
        img('hero_face_smirk', t('alt.hero'), 'face'),
        h('div', { class: 'bubble' }, t('plan.prompt')),
      ),
      option('catch', 'item_dossier', 1),
      option('payback', PAYBACK_ITEMS[0], 2),
      option('bait', 'item_voice', 3),
    ),
  ];
}

// ---------- 畫面：整他 ----------
// 打地鼠式的卡通小報復：騙子從洞裡冒出來，點到就丟中。沒丟中不扣分，丟滿就交給警探。
// 沒有倒數：騙子會一直冒出來，直到玩家丟滿為止。
function paybackScreen(c: Case, r: Run): Child {
  return whackView(c.villain.alias, c.villain.tier, r, (n) => t('payback.tip', { text: c.tells[n % c.tells.length].label }), () => go('bust'), t('bait.toBust'));
}
/** 打地鼠本體。tip(n) 回傳第 n 下（從 0 起算）丟中時要顯示的防騙重點。 */
/** art 是這一關的騙子（案件的 villain.tier）：名字寫誰，洞裡冒出來的就是誰。 */
function whackView(title: string, art: string, r: Whack, tip: (n: number) => string, onDone: () => void, doneLabel: string): Child {
  const done = r.hits >= PAYBACK_HITS;
  const lines = tList('payback.ouch');
  const mood = Math.min(5, 1 + Math.floor((r.hits * 5) / PAYBACK_HITS));
  const line = r.missed
    ? t('payback.miss')
    : r.hits === 0
      ? t('payback.prompt')
      : lines[Math.max(0, Math.ceil((r.hits * lines.length) / PAYBACK_HITS) - 1)];
  const tap = (i: number): void => {
    if (i === r.hole) {
      r.hits++;
      r.combo++;
      r.missed = false;
      r.lastHit = i;
      r.lastItem = Math.floor(Math.random() * PAYBACK_ITEMS.length);
      r.hole = otherThan(i, PAYBACK_HOLES);
      sfx(r.hits >= PAYBACK_HITS ? 'boom' : 'pop');
    } else {
      r.combo = 0;
      r.missed = true;
      sfx('boop');
    }
    render();
  };
  if (!done && !calm()) {
    moveTimer = window.setTimeout(
      () => {
        r.hole = otherThan(r.hole, PAYBACK_HOLES);
        r.lastHit = null;
        r.missed = false;
        render(false);
      },
      POP_MS[Math.min(POP_MS.length - 1, Math.floor(r.hits / 2))],
    );
  }
  return [
    topbar(title),
    h(
      'main',
      { class: 'screen payback' },
      h(
        'div',
        { class: 'hit-count', role: 'img', 'aria-label': t('payback.count', { n: r.hits, total: PAYBACK_HITS }) },
        Array.from({ length: PAYBACK_HITS }, (_, i) => h('span', { class: cx('hit', i < r.hits && 'on', i === r.hits - 1 && r.lastHit !== null && 'fresh'), 'aria-hidden': 'true' }, '💥')),
      ),
      h('p', { class: cx('combo', r.combo >= 2 && r.lastHit !== null && 'fresh'), 'aria-live': 'polite' }, r.combo >= 2 ? t('payback.combo', { n: r.combo }) : ' '),
      done
        ? h('div', { class: 'target' }, villain(art, 5, 'raccoon-big ouch'))
        : h(
            'div',
            { class: 'holes' },
            Array.from({ length: PAYBACK_HOLES }, (_, i) =>
              h(
                'button',
                {
                  class: cx('hole', i === r.hole && 'up', i === r.lastHit && 'smacked'),
                  'aria-label': i === r.hole ? t(`alt.${art}`) : t('payback.empty'),
                  onclick: () => tap(i),
                },
                i === r.hole && villain(art, mood, 'popper'),
                i === r.lastHit && h('span', { class: 'splat', 'aria-hidden': 'true' }, PAYBACK_ITEMS[r.lastItem], '💥'),
                keyHint(i + 1),
              ),
            ),
          ),
      h('p', { class: 'bubble ouch-line', 'aria-live': 'polite' }, line),
      r.hits > 0 && h('p', { class: cx('tip-chip', r.lastHit !== null && 'fresh'), 'aria-live': 'polite' }, tip(r.hits - 1)),
      done && h('button', { class: 'btn-primary glow', onclick: onDone }, doneLabel),
      safety(t('payback.notice')),
    ),
  ];
}

// ---------- 畫面：直接抓 ----------
// 捉迷藏：騙子躲在某個東西後面，露出一點點頭。找到三次就收網。找錯只會翻出好笑的東西。
function seekScreen(c: Case, r: Run): Child {
  const done = r.seekFound >= SEEK_ROUNDS;
  const places = tList('seek.places');
  const junk = tList('seek.empty');
  const found = tList('seek.found');
  const line =
    r.seekMiss !== null ? junk[r.seekJunk % junk.length] : r.seekFound === 0 ? t('seek.prompt') : found[Math.min(r.seekFound, found.length) - 1];
  const tap = (i: number): void => {
    if (i === r.seekSpot) {
      r.seekFound++;
      r.seekMiss = null;
      r.seekSpot = otherThan(i, SEEK_SHOW);
      sfx(r.seekFound >= SEEK_ROUNDS ? 'boom' : 'ding');
    } else {
      if (r.seekMiss !== i) r.seekJunk++;
      r.seekMiss = i;
      r.seekWrong++;
      sfx('boop');
    }
    render();
  };
  return [
    topbar(t('seek.heading')),
    h(
      'main',
      { class: 'screen seek' },
      h(
        'div',
        { class: 'hit-count', role: 'img', 'aria-label': t('seek.count', { n: r.seekFound, total: SEEK_ROUNDS }) },
        Array.from({ length: SEEK_ROUNDS }, (_, i) => h('span', { class: cx('hit', i < r.seekFound && 'on', i === r.seekFound - 1 && r.seekMiss === null && 'fresh'), 'aria-hidden': 'true' }, '🐾')),
      ),
      done
        ? h('div', { class: 'target' }, villain(c.villain.tier, 5, 'raccoon-big ouch'))
        : h(
            'div',
            { class: 'hides' },
            r.seekCovers.map((ci, i) =>
              h(
                'button',
                { class: cx('hole', 'hide-spot', i === r.seekMiss && 'empty'), 'aria-label': places[ci], onclick: () => tap(i) },
                i === r.seekSpot && h('span', { class: `peek-clip peek-${Math.min(2, r.seekFound)}` }, villain(c.villain.tier, 2, 'peeker')),
                h('span', { class: 'cover', 'aria-hidden': 'true' }, SEEK_COVERS[ci]),
                i === r.seekMiss && h('span', { class: 'junk', 'aria-hidden': 'true' }, SEEK_JUNK[r.seekJunk % SEEK_JUNK.length]),
                keyHint(i + 1),
              ),
            ),
          ),
      h('p', { class: 'bubble ouch-line', 'aria-live': 'polite' }, line),
      r.seekFound > 0 &&
        h(
          'p',
          { class: cx('tip-chip', r.seekMiss === null && 'fresh'), 'aria-live': 'polite' },
          t('seek.tip', { text: c.debrief.whatToDo[(r.seekFound - 1) % c.debrief.whatToDo.length] }),
        ),
      done && h('button', { class: 'btn-primary glow', onclick: () => go('bust') }, t('bait.toBust')),
    ),
  ];
}

// ---------- 畫面：新偽裝登場 ----------
function disguiseScreen(c: Case): Child {
  const p = freshPersona(c) ?? c.bait.recommendedPersona;
  return [
    topbar(t('disguise.heading')),
    h(
      'main',
      { class: 'screen disguise' },
      h('p', { class: 'unlock-title bounce' }, t('disguise.unlocked')),
      h(
        'div',
        { class: 'unlock-card pop' },
        img(`disguise_${p}`, '', 'unlock-img'),
        h('strong', null, t(`disguise.personas.${p}.name`)),
        h('span', { class: 'persona-style' }, t(`disguise.personas.${p}.style`)),
      ),
      h('p', { class: 'lead' }, t('disguise.prompt')),
      h('button', { class: 'btn-primary', onclick: () => go('bait') }, t('disguise.go')),
    ),
  ];
}

// ---------- 畫面：反釣 ----------
// 一次只演一個來回：對方說一句 → 選回覆 → 看反應 → 繼續。不用捲動。
function baitScreen(c: Case, r: Run): Child {
  const rounds = c.bait.rounds;
  const finished = r.picks.length === rounds.length;
  const total = stallTotal(c, r);
  // 回合用完必定氣炸：沒有失敗，只有星數差別。氣炸留給最後一回合。
  const rage = finished ? 1 : Math.min(0.9, total / c.patience);
  const mood = finished ? 5 : Math.min(4, 1 + Math.floor((total / c.patience) * 4));
  const reviewing = r.picks.length > r.ack;

  const pick = (reply: Reply): void => {
    r.picks.push(reply.id);
    sfx('pop');
    sfx(r.picks.length === rounds.length ? 'boom' : 'grr', 450);
    go('bait');
  };
  const villain = (line: string, cls?: string): HTMLElement =>
    h(
      'div',
      { class: cx('villain-row', cls) },
      h(
        'div',
        { class: 'villain-art' },
        img(`raccoon_mood_${mood}`, t('alt.raccoon'), cx('raccoon', mood >= 4 && 'shake')),
        c.villain.tier !== 'raccoon' && img(`villain_${c.villain.tier}`, t(`alt.${c.villain.tier}`), 'weasel'),
      ),
      h('div', { class: 'bubble says-them' }, line),
    );

  let turn: Child;
  if (reviewing) {
    const i = r.picks.length - 1;
    const reply = pickedReplies(c, r)[i];
    const gained = reply.stall + bonusOf(c, reply);
    const grades = tList('bait.grades');
    const clue = rounds[i].revealsClueId ? c.clues.find((k) => k.id === rounds[i].revealsClueId) : undefined;
    turn = [
      h(
        'div',
        { class: 'mine-row d0' },
        h(
          'div',
          { class: 'bubble says-me' },
          h('span', { class: 'msg-who' }, t(`disguise.personas.${reply.persona}.name`)),
          reply.text,
        ),
        img(`disguise_${reply.persona}`, '', 'mine-img'),
      ),
      villain(reply.reaction, 'd1'),
      h(
        'div',
        { class: 'gain d2' },
        h('strong', { class: 'gain-num' }, t('bait.gain', { n: gained * MINUTES_PER_STALL })),
        h('span', { class: 'gain-grade' }, grades[Math.min(grades.length, gained) - 1]),
        bonusOf(c, reply) > 0 && chip(t('bait.bonus'), 'chip-good'),
      ),
      clue &&
        h(
          'div',
          { class: 'clue d3' },
          img('item_folder', '', 'icon'),
          h('div', null, h('strong', null, t('bait.clue')), h('span', null, clue.label)),
        ),
      finished && h('p', { class: 'hangup d3' }, t('bait.hangup')),
      h(
        'button',
        {
          class: 'btn-primary d3',
          onclick: () => {
            r.ack = r.picks.length;
            sfx('tap');
            go(finished ? 'bust' : 'bait');
          },
        },
        finished ? t('bait.toBust') : t('bait.next'),
      ),
    ];
  } else {
    const current = rounds[r.picks.length];
    turn = [
      villain(current.scammer, 'pop'),
      h('p', { class: 'replies-label' }, t('bait.pick')),
      current.replies.map((reply, i) =>
        h(
          'button',
          { class: 'reply', onclick: () => pick(reply) },
          keyHint(i + 1),
          img(`disguise_${reply.persona}`, '', 'reply-img'),
          h('span', null, h('span', { class: 'reply-who' }, t(`disguise.personas.${reply.persona}.name`)), reply.text),
        ),
      ),
    ];
  }

  return [
    topbar(c.villain.alias),
    h(
      'main',
      { class: 'screen bait' },
      h(
        'section',
        { class: 'rage' },
        h('div', { class: 'meter-label' }, h('span', null, t('bait.rage')), h('strong', null, tList('bait.moods')[mood - 1])),
        h(
          'div',
          {
            class: `meter mood-${mood}`,
            role: 'progressbar',
            'aria-label': t('bait.rage'),
            'aria-valuemin': '0',
            'aria-valuemax': '100',
            'aria-valuenow': String(Math.round(rage * 100)),
          },
          h('div', { class: 'meter-fill', style: `width:${rage * 100}%` }),
        ),
        h(
          'div',
          { class: 'wasted' },
          img('item_stopwatch', '', 'icon'),
          t('bait.wasted', { n: total * MINUTES_PER_STALL }),
          h('span', { class: 'round-count' }, t('bait.round', { n: Math.min(r.picks.length + (reviewing ? 0 : 1), rounds.length), total: rounds.length })),
        ),
      ),
      h('section', { class: 'turn', 'aria-live': 'polite' }, turn),
    ),
  ];
}

// ---------- 畫面：收網 ----------
function finishCase(c: Case, r: Run): void {
  const s = starsOf(c, r).total;
  const prev = save.cases[c.id];
  save.cases[c.id] = {
    stars: Math.max(s, prev?.stars ?? 0),
    minutes: Math.max(stallTotal(c, r) * MINUTES_PER_STALL, prev?.minutes ?? 0),
  };
  delete save.resume;
  writeSave(save);
  go('card');
}
function bustScreen(c: Case, r: Run): Child {
  const lines = [t('bust.line1'), c.debrief.owlSummary, t('bust.line3')];
  const last = r.bustFrame === OWL_FRAMES.length - 1;
  const next = (): void => {
    if (last) return finishCase(c, r);
    r.bustFrame++;
    sfx(r.bustFrame === OWL_FRAMES.length - 1 ? 'win' : 'tap');
    render();
  };
  return [
    topbar(c.title),
    h(
      'main',
      { class: 'screen bust' },
      last && confetti(),
      h('div', { class: 'bust-stage' }, img(OWL_FRAMES[r.bustFrame], t('alt.owl'), 'owl pop')),
      h('p', { class: 'bubble owl-says', 'aria-live': 'polite' }, lines[r.bustFrame]),
      h(
        'div',
        { class: 'row-actions' },
        h('button', { class: 'btn-primary', onclick: next }, last ? t('bust.toCard') : t('bust.next')),
      ),
    ),
  ];
}

// ---------- 畫面：結案卡 ----------
function cardScreen(c: Case, r: Run | null): Child {
  const result = r ? starsOf(c, r) : null;
  const starCount = result ? result.total : (save.cases[c.id]?.stars ?? 1);
  const cases = allCases();
  const nextCase = cases[cases.findIndex((x) => x.id === c.id) + 1];
  const opensZone = nextCase && nextCase.zone !== c.zone;
  const section = (title: string, ...body: Child[]): HTMLElement =>
    h('section', { class: 'card-section' }, h('h3', null, title), body);

  return [
    topbar(t('card.heading')),
    h(
      'main',
      { class: 'screen card' },
      r && confetti(),
      h(
        'div',
        { class: 'card-head' },
        img(r ? 'hero_face_laugh' : 'hero_face_wink', t('alt.hero'), cx('face', r && 'bounce')),
        h('h2', null, c.title),
        h('div', { class: cx('big-stars', r && 'animate') }, stars(starCount)),
        r &&
          h(
            'p',
            { class: 'wasted-total' },
            r.mode === 'bait'
              ? t('card.wasted', { n: stallTotal(c, r) * MINUTES_PER_STALL })
              : r.mode === 'payback'
                ? t('card.paidBack', { n: r.hits })
                : t('card.caught'),
          ),
      ),
      result &&
        h(
          'ul',
          { class: 'star-list' },
          h('li', { class: 'on' }, '★ ', t('card.starSolved')),
          h('li', { class: cx(result.detective && 'on') }, '★ ', t('card.starDetective')),
          h('li', { class: cx(result.staller && 'on') }, '★ ', t(r?.mode === 'payback' ? 'card.starPayback' : r?.mode === 'catch' ? 'card.starCatch' : 'card.starStaller', {
                n: c.patience * MINUTES_PER_STALL,
                hits: PAYBACK_HITS,
              })),
        ),
      h('section', { class: 'lesson' }, h('h3', null, t('card.lesson')), h('p', null, c.debrief.lesson)),
      safety(c.safetyNotice),
      r && excuseBox(cases.indexOf(c)),
      section(t('card.todo'), h('ol', { class: 'todo' }, c.debrief.whatToDo.map((x) => h('li', null, x)))),
      r && opensZone && h('p', { class: 'zone-unlocked pop' }, t('card.zoneUnlocked', { zone: t(`zones.${nextCase.zone}`) })),
      h(
        'div',
        { class: 'row-actions' },
        h(
          'button',
          {
            class: 'btn-secondary',
            onclick: () => {
              // 剛開了新地區，回地圖就直接看新地區。
              if (r && opensZone) zone = nextCase.zone;
              go('hub');
            },
          },
          t('card.hub'),
        ),
        r && nextCase && h('button', { class: 'btn-primary glow', onclick: () => startCase(nextCase.id) }, t('card.next')),
      ),
      h(
        'details',
        { class: 'more' },
        h('summary', null, t('card.more')),
        h(
          'dl',
          { class: 'facts' },
          h('dt', null, t('card.type')),
          h('dd', null, t(`enums.scamType.${c.scamType}`)),
          h('dt', null, t('card.channel')),
          h('dd', null, t(`enums.channel.${c.channel}`)),
          h('dt', null, t('card.countries')),
          h('dd', null, listOf(c.origin.countries.map(regionName))),
        ),
        section(t('card.tactics'), h('div', { class: 'chips' }, c.tactics.map((x) => chip(t(`enums.tactic.${x}`))))),
        section(
          t('card.tells'),
          h(
            'ul',
            { class: 'tell-list' },
            c.tells.map((tell) =>
              h(
                'li',
                null,
                h('strong', null, tell.label),
                ' ',
                chip(t(`enums.tellCategory.${tell.category}`), 'chip-tell'),
                r && !r.found.includes(tell.id) && chip(t('card.missed'), 'chip-miss'),
                h('span', { class: 'explain' }, tell.explanation),
              ),
            ),
          ),
        ),
        section(t('card.clues'), h('ul', null, c.clues.map((k) => h('li', null, k.label)))),
        section(
          t('card.report'),
          h(
            'ul',
            { class: 'report-list' },
            content.reportChannels.map((ch) =>
              h(
                'li',
                null,
                h('strong', null, regionName(ch.country)),
                h('span', null, ch.name),
                h('span', { class: 'how' }, ch.how),
                !ch.verified && chip(t('card.unverified'), 'chip-miss'),
              ),
            ),
          ),
        ),
        section(
          t('card.sources'),
          h(
            'ul',
            { class: 'sources' },
            c.sources.map((s) =>
              h(
                'li',
                null,
                h('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer' }, s.reference),
                h('span', { class: 'publisher' }, s.publisher),
                !s.verified && chip(t('card.unverified'), 'chip-miss'),
              ),
            ),
          ),
        ),
      ),
    ),
  ];
}

// ---------- 畫面：主線「真假快打」 ----------
// 一次一張卡，判斷是不是詐騙。判對騙子就砸下去；判錯不扣分，只是連擊歸零。沒有倒數。
/** 連砸時一次蹦出一小段破綻：照標點切開，砸完就輪完。口號 No pain, no gain 不切開。 */
function whyPiece(card: Card, n: number): string {
  const parts = card.why.split(/[，。！？；]+|[.!?;]+(?:\s|$)|,\s(?!no gain)/i).map((s) => s.trim()).filter(Boolean);
  return parts[n % parts.length] ?? card.why;
}
const flyWhy = (text: string): HTMLElement => h('span', { class: cx('fly-why', text.length > 24 && 'long'), 'aria-hidden': 'true' }, text);
/** 判斷完，把訊息裡最可疑的那幾個字畫線圈出來；判對判錯都畫。fresh 只在剛判斷完時播一次畫線動畫。 */
function circled(card: Card, fresh: boolean): Child {
  const at = card.clue ? card.text.indexOf(card.clue) : -1;
  if (!card.clue || at < 0) return card.text;
  return [card.text.slice(0, at), h('mark', { class: cx('red-flag', fresh && 'fresh') }, card.clue), card.text.slice(at + card.clue.length)];
}
/** 判對正常訊息：訊息點點頭，飄出幾個小圖。很像詐騙的那種（tricky）多一個「好險」的臉。 */
const PASS_ICONS = ['💌', '💚', '✨', '🐾', '💚'];
const cheers = (tricky: boolean): HTMLElement =>
  h('span', { class: 'cheers', 'aria-hidden': 'true' }, PASS_ICONS.map((icon, i) => h('i', { style: `left:${14 + i * 16}%;animation-delay:${(i * 3) % 5 * 0.09}s` }, tricky && i === 2 ? '😅' : icon)));
function messageCard(card: Card, picked: Card['kind'] | null, again?: { n: number; hit: () => void }): HTMLElement {
  const answered = picked !== null;
  const hit = picked === 'scam' && card.kind === 'scam';
  const more = hit && again && again.n < CARD_SMASHES;
  const passed = picked === 'safe' && card.kind === 'safe';
  return h(
    'article',
    { class: cx('msg-card', answered && (card.kind === 'scam' ? 'is-scam' : 'is-safe'), hit && 'smashed', passed && 'passed') },
    h(
      'header',
      { class: 'msg-head' },
      h('span', { class: 'msg-icon', 'aria-hidden': 'true' }, CHANNEL_ICON[card.channel] ?? '💬'),
      h('span', { class: 'msg-sender' }, card.sender),
      chip(t(`enums.channel.${card.channel}`)),
    ),
    h('p', { class: 'msg-text' }, answered ? circled(card, !again?.n) : card.text),
    hit && again && h('span', { class: 'cracks', 'aria-hidden': 'true' }, Array.from({ length: again.n }, (_, i) => h('i', { class: `crack crack-${i}` }))),
    answered && h('span', { class: 'stamp-mark', 'aria-hidden': 'true' }, t(card.kind === 'scam' ? 'patrol.stampScam' : 'patrol.stampSafe')),
    hit && h('span', { class: 'smash', 'aria-hidden': 'true' }, weapon().icon, '💥'),
    hit && bits(),
    passed && cheers(!!card.tricky),
    hit && again && again.n > 0 && flyWhy(whyPiece(card, again.n - 1)),
    more && h('button', { class: 'again', onclick: again.hit }, h('span', null, t('patrol.smashMore'))),
  );
}
/** 讓卡片可以用手指或滑鼠左右滑來判斷。只是多一種方式，下面的按鈕照樣能用。 */
function swipeable(card: HTMLElement, judge: (pick: Card['kind']) => void): HTMLElement {
  let x0: number | null = null;
  let dx = 0;
  card.classList.add('swipe');
  const reset = (): void => {
    x0 = null;
    dx = 0;
    card.style.transform = '';
    card.removeAttribute('data-lean');
  };
  card.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    x0 = e.clientX;
    card.setPointerCapture(e.pointerId);
  });
  card.addEventListener('pointermove', (e) => {
    if (x0 === null) return;
    dx = e.clientX - x0;
    card.style.transform = `translateX(${dx}px) rotate(${calm() ? 0 : dx / 22}deg)`;
    if (Math.abs(dx) > SWIPE_PX / 2) card.dataset.lean = dx < 0 ? 'scam' : 'safe';
    else card.removeAttribute('data-lean');
  });
  card.addEventListener('pointerup', () => {
    const far = x0 !== null && Math.abs(dx) >= SWIPE_PX;
    const pick = dx < 0 ? 'scam' : 'safe';
    reset();
    if (far) judge(pick);
  });
  card.addEventListener('pointercancel', reset);
  return card;
}
function judgeRow(judge: (pick: Card['kind']) => void): HTMLElement {
  return h(
    'div',
    { class: 'judge-row' },
    h('button', { class: 'judge judge-scam', onclick: () => judge('scam') }, h('span', { 'aria-hidden': 'true' }, '🔨'), t('patrol.scam'), keyHint(1)),
    h('button', { class: 'judge judge-safe', onclick: () => judge('safe') }, h('span', { 'aria-hidden': 'true' }, '👌'), t('patrol.safe'), keyHint(2)),
  );
}
/** 蓋在騙子身上的「詐騙」小章。 */
const brand = (): HTMLElement => h('span', { class: 'brand', 'aria-hidden': 'true' }, t('patrol.stampScam'));
function verdictRow(card: Card, right: boolean, verdict: string, mood: number, art = 'raccoon', cat = true, stamped = false): HTMLElement {
  return h(
    'div',
    { class: 'verdict', 'aria-live': 'polite' },
    right && card.kind === 'scam'
      ? stamped
        ? h('span', { class: 'branded' }, villain(art, mood, 'face ouch'), brand())
        : villain(art, mood, 'face ouch')
      : cat && img(right ? 'hero_face_smirk' : 'hero_face_think', t('alt.hero'), 'face'),
    h(
      'div',
      { class: 'bubble' },
      h('strong', { class: right || card.kind === 'safe' ? 'good' : 'oops' }, verdict),
      h('span', null, card.why),
      card.source &&
        h(
          'small',
          { class: 'src-line' },
          card.source.published
            ? t('patrol.newsFrom', { publisher: card.source.publisher, date: shortDate(card.source.published) })
            : t('patrol.from', { publisher: card.source.publisher }),
        ),
    ),
  );
}
/** 連對 3、5、10 張：貓偵探換個表情，順便說一句防騙的話。取代原本那行連擊字。 */
function catCheer(p: Patrol, face: string): HTMLElement {
  return h(
    'div',
    { class: cx('cat-cheer', p.smash === 0 && 'fresh'), 'aria-live': 'polite' },
    img(face, t('alt.hero'), 'face'),
    h('p', { class: 'bubble' }, pickLine(`patrol.catCheers.${p.combo}`, p.i + p.deck[p.i].text.length)),
  );
}
/** 判斷完，說明比訊息重要：畫面放不下時捲到看得見說明的地方。 */
function showWhy(): void {
  const more = document.documentElement.scrollHeight - window.innerHeight;
  if (more > 0) window.scrollTo({ top: more, behavior: calm() ? 'auto' : 'smooth' });
}
/** 這一局目前的槌子力量。 */
const powerNow = (p: Patrol): number => powerOf(p.marks.map((ok, i) => ({ kind: p.deck[i].kind, ok })));
function patrolScreen(p: Patrol): Child {
  const card = p.deck[p.i];
  const answered = p.picked !== null;
  const right = answered && p.picked === card.kind;
  const last = p.i === p.deck.length - 1;
  const judge = (pick: Card['kind']): void => {
    p.picked = pick;
    const ok = pick === card.kind;
    p.marks[p.i] = ok;
    p.combo = ok ? p.combo + 1 : 0;
    p.bestCombo = Math.max(p.bestCombo, p.combo);
    if (record(card, ok)) p.fresh++;
    if (ok && card.kind === 'scam') {
      countSmash();
      quake = p.combo >= 3;
      buzz(40);
    }
    sfx(!ok ? 'boop' : card.kind === 'scam' ? weapon().sound : 'ding', 0, 1 + Math.min(p.combo, 10) * 0.05);
    render();
    showWhy();
  };
  const next = (): void => {
    if (last) {
      sfx('grr');
      p.boss = newBoss(p);
      go('boss');
      return;
    }
    p.i++;
    p.smash = 0;
    p.picked = null;
    sfx('tap');
    render();
    window.scrollTo(0, 0);
  };
  const power = powerNow(p);
  // 剛才把正常訊息砸下去了：溫和說明，槌子有少一格才提。
  const oopsSafe = answered && !right && card.kind === 'safe';
  const lost = oopsSafe && power < powerOf(p.marks.slice(0, p.i).map((ok, i) => ({ kind: p.deck[i].kind, ok })));
  const scamsHit = p.deck.filter((d, i) => d.kind === 'scam' && p.marks[i]).length;
  const cheerFace = right ? CAT_CHEERS[p.combo] : undefined;
  const verdict = !answered
    ? ''
    : right
      ? pickLine(card.kind === 'scam' ? 'patrol.rightScam' : card.tricky ? 'patrol.rightTricky' : 'patrol.rightSafe', p.i)
      : t(card.kind === 'scam' ? 'patrol.wrongScam' : 'patrol.wrongSafe');
  return [
    topbar(roundName(p)),
    h(
      'main',
      { class: 'screen patrol' },
      h(
        'div',
        { class: 'dots', role: 'img', 'aria-label': t('patrol.progress', { n: p.i + 1, total: p.deck.length }) },
        p.deck.map((_, i) =>
          h('span', { class: cx('dot', i === p.i && 'now', p.marks[i] === true && 'ok', p.marks[i] === false && 'no'), 'aria-hidden': 'true' }),
        ),
      ),
      h(
        'div',
        { class: cx('power', power >= POWER_FULL && 'full'), role: 'img', 'aria-label': t('patrol.power', { n: Math.min(power, POWER_FULL), max: POWER_FULL }) },
        h('span', { 'aria-hidden': 'true' }, '🔨'),
        h('span', { class: 'power-bar', 'aria-hidden': 'true' }, h('i', { style: `width:${Math.min(1, power / POWER_FULL) * 100}%` })),
      ),
      cheerFace
        ? catCheer(p, cheerFace)
        : oopsSafe
        ? h('p', { class: 'combo gentle', 'aria-live': 'polite' }, '🔨 ', t(lost ? 'patrol.powerLost' : 'patrol.powerNone'))
        : h('p', { class: cx('combo', p.combo >= 2 && answered && 'fresh', p.combo >= 5 && 'hot') }, p.combo >= 2 ? `${pickLine('patrol.cheers', Math.min(Math.floor(p.combo / 2), tList('patrol.cheers').length) - 1)} ${t('patrol.combo', { n: p.combo })}` : t('patrol.progress', { n: p.i + 1, total: p.deck.length })),
      answered
        ? messageCard(card, p.picked, {
            n: p.smash,
            hit: () => {
              p.smash++;
              countSmash();
              buzz(25);
              sfx(weapon().sound, 0, 1 + p.smash * 0.08);
              render();
            },
          })
        : swipeable(messageCard(card, null), judge),
      !answered && judgeRow(judge),
      answered && verdictRow(card, right, verdict, Math.min(5, 1 + scamsHit), 'raccoon', !cheerFace),
      answered && h('button', { class: cx('btn-primary', last && 'glow'), onclick: next }, t(last ? 'patrol.toBoss' : 'patrol.next')),
      p.practice && !answered && p.i === 0 && h('p', { class: 'tip-chip rule-chip' }, '🎯 ', t('practice.how', { channel: t(`enums.channel.${p.practice.ch}`) })),
      p.rule && !answered && p.i === 0 && [ruleChip(p.rule), h('div', { class: 'cat-cheer' }, img('hero_face_wink', t('alt.hero'), 'face'), h('p', { class: 'bubble' }, dailyCatLine(p.rule)))],
      !answered && p.i === 0 && safety(t('patrol.hint')),
    ),
  ];
}
const ruleChip = (rule: DailyRule): HTMLElement =>
  h('p', { class: 'tip-chip rule-chip' }, h('strong', null, rule.icon, ' ', t(`daily.${rule.id}.name`)), ' ', t(`daily.${rule.id}.how`));
/** 從一組句子裡固定挑一句（同一張卡重繪時不會變）。 */
function pickLine(path: string, n: number): string {
  const lines = tList(path);
  return lines.length ? lines[n % lines.length] : t(path);
}

// ---------- 畫面：主線頭目 ----------
// 判對越多，開場一擊越重。每個頭目有自己的一招（Trick），都對應一種現實騙術：
//   box 躲在包裹裡（先拆開看清楚）、voice 關燈看不到臉（大家影子都一樣，只能從說的話認人）、
//   clone 分身（一次好幾個帳號）、bait 丟免費禮物當餌（不想不勞而獲就不會上當）。
// 打到一半他會拿一句話擋你：判斷對了打出大絕招，判錯也能繼續打。打到好人或誘餌不扣分，只會被提醒。
/** 今日頭目：四種照日期輪流，不會連兩天一樣。next = 1 是搭檔。 */
const dailyBoss = (day: string, next: number): BossKind => DAILY_BOSSES[(Math.round(Date.parse(`${day}T00:00:00Z`) / 86400000) + next) % DAILY_BOSSES.length];
/** 加強練習依管道派頭目：電話派黃鼠狼（關燈，看不到臉），簡訊和信件派倉鼠，電子郵件派狐狸，跳出視窗派浣熊。 */
const PRACTICE_BOSS: Record<string, BossKind> = { call: BOSS_OF.japan, sms: BOSS_OF.europe, letter: BOSS_OF.europe, email: BOSS_OF.news };
const bossOf = (p: Patrol): BossKind => (p.practice ? (PRACTICE_BOSS[p.practice.ch] ?? BOSS_OF['north-america']) : p.zone === DAILY ? dailyBoss(p.day, 0) : (BOSS_OF[p.zone] ?? BOSS_OF['north-america']));
/** 騙子的圖。浣熊有五種表情，其他人只有一張，用頭上的星星和貼布表示被打多慘。 */
function villain(art: string, mood: number, cls: string): HTMLElement {
  if (art === 'raccoon') return img(`raccoon_mood_${mood}`, t('alt.raccoon'), cls);
  return img(`villain_${art}`, t(`alt.${art}`), cx(cls, `is-${art}`));
}
/** 開場嗆聲：抓過他的人，每隔一次會聽到「又是你！」；節日時換成節日台詞。 */
function bossGreeting(art: string): string {
  const met = save.caught?.[art] ?? 0;
  if (met % 2 === 1) return pickLine(`boss.again.${art}`, (met - 1) / 2);
  const day = holiday();
  return day ? t(`holiday.${day}.taunt`) : pickLine(`boss.taunt.${art}`, met / 2);
}
/** 上一次的退場方式：不連續兩次一樣。 */
let lastExit = Math.floor(Math.random() * EXIT_IDS.length);
function newBoss(p: Patrol): Boss {
  lastExit = otherThan(lastExit, EXIT_IDS.length);
  const wrong = p.deck.filter((_, i) => !p.marks[i]);
  const pool = p.practice ? cards.filter((c) => c.channel === p.practice?.ch) : p.zone === DAILY ? cards.filter(p.rule?.pick ?? (() => true)) : cards.filter((c) => c.zone === p.zone);
  const extra = shuffled(pool.filter((c) => !p.deck.includes(c))).sort((x, y) => drawRank(x) - drawRank(y));
  const shields = [...shuffled(wrong), ...extra, ...shuffled(p.deck)].slice(0, SHIELD_AT.length);
  shields.forEach((c) => seenCards.add(c.id));
  const b: Boss = {
    ...bossOf(p),
    hp: BOSS_HP, intro: true, shields, shield: null, answer: null, used: 0, pops: [],
    lastHit: null, hits: 0, combo: 0, oops: null, busted: null, dealt: 0, clean: true, extra: 0,
    feverAt: p.rule?.id === 'fever' ? FEVER_DAY_AT : FEVER_AT, partner: p.rule?.id === 'twins' ? dailyBoss(p.day, 1) : null, gone: null,
    exit: EXIT_IDS[lastExit], leaving: false, panic: false, spot: 0, next: [], plead: null,
  };
  popUp(b);
  return b;
}
/** 扣頭目體力；低到門檻就舉盾。 */
function hurt(b: Boss, n: number): void {
  b.hp = Math.max(0, b.hp - n);
  b.dealt = n;
  if (n >= SUPER_HIT || b.hp <= 0) quake = true;
  if (b.hp > 0 && b.used < b.shields.length && b.hp <= SHIELD_AT[b.used]) {
    b.shield = b.shields[b.used++];
    b.answer = null;
  }
  // 要先破了擋招才會慌，說明才不會被蓋掉。
  if (b.hp > 0 && !b.shield && !b.panic && b.hp <= PANIC_AT) {
    b.panic = true;
    b.oops = 'panic';
    popUp(b);
  } else if (b.hp > 0 && !b.shield && b.panic && !b.plead && b.hp <= PLEAD_AT) b.plead = 'ask';
}
/** 第二階段不再關燈：已經看穿他了，而且腳印會洩漏答案，不用看他說的話。 */
const isDark = (b: Boss): boolean => b.trick === 'voice' && !b.panic;
/** 重新決定哪些洞冒出誰。騙子不會留在原本的洞。 */
function popUp(b: Boss): void {
  const dark = isDark(b);
  const bosses = b.trick !== 'clone' ? 1 : b.panic ? CLONES - 1 : CLONES;
  const old = b.pops.filter((x) => x.kind === 'boss').map((x) => x.hole);
  const all = shuffled(Array.from({ length: PAYBACK_HOLES }, (_, i) => i));
  let holes = [...all.filter((i) => !old.includes(i)), ...all.filter((i) => old.includes(i))];
  if (b.panic) {
    b.spot++;
    const along = (step: number): number[] => Array.from({ length: bosses }, (_, i) => RUN_ORDER[(b.spot + step + (i * PAYBACK_HOLES) / bosses) % PAYBACK_HOLES]);
    const now = along(0);
    b.next = along(1);
    // 好人和誘餌不站在腳印上。
    holes = [...now, ...all.filter((i) => !now.includes(i) && !b.next.includes(i))];
  }
  const pop = (kind: Pop['kind']): Pop => ({ hole: holes.shift()!, kind, boxed: kind === 'boss' && b.trick === 'box', n: Math.floor(Math.random() * 60) });
  b.pops = Array.from({ length: bosses }, () => pop('boss'));
  if (dark) {
    b.pops.push(pop('friend'));
    if (b.hits >= FRIEND_FROM) b.pops.push(pop('friend'));
  } else if (b.trick === 'bait') {
    b.pops.push(pop('bait'));
  }
  if (!dark && b.hits >= FRIEND_FROM && Math.random() < FRIEND_CHANCE) b.pops.push(pop('friend'));
}
const inFever = (b: Boss): boolean => b.combo >= b.feverAt;

function bossScreen(p: Patrol): Child {
  const b = p.boss!;
  const power = powerNow(p);
  const blow = blowOf(power);
  const whys = p.deck.filter((d) => d.kind === 'scam').map((d) => d.why);
  const mood = Math.min(5, 1 + Math.floor(((BOSS_HP - b.hp) * 4) / BOSS_HP));
  const ouch = tList(`boss.ouch.${b.art}`);
  const hpBar = h(
    'div',
    { class: 'boss-hp', role: 'progressbar', 'aria-label': t('boss.hp'), 'aria-valuemin': '0', 'aria-valuemax': String(BOSS_HP), 'aria-valuenow': String(b.hp) },
    h('i', { style: `width:${(b.hp / BOSS_HP) * 100}%` }),
    b.dealt > 0 && h('span', { class: cx('dealt', b.dealt >= SUPER_HIT && 'big'), 'aria-hidden': 'true' }, `-${b.dealt}`),
  );
  const frame = (cls: string, ...body: Child[]): Child => [
    topbar(t(`patrol.boss.${p.zone}`)),
    h('main', { class: cx('screen payback', cls) }, hpBar, body),
  ];
  const bossTip = (n: number): Child => whys.length > 0 && h('p', { class: 'tip-chip' }, t('patrol.bossTip', { text: whys[n % whys.length] }));

  if (b.intro) {
    return frame(
      'boss-intro',
      h('div', { class: 'target' }, garland(), villain(b.art, 1, 'raccoon-big pop')),
      h('p', { class: 'bubble ouch-line' }, bossGreeting(b.art)),
      h('p', { class: 'tip-chip' }, t(power >= POWER_FULL ? 'boss.chargeFull' : 'boss.charge', { n: power, max: POWER_FULL, hit: blow })),
      // 跟頭目有關的今日規則，開打前再提醒一次。
      // 玩具日不再重複規則：傢伙列下面有貓偵探的話，手機上按鈕才不會被擠太遠。
      p.rule && !p.rule.pick && p.rule.id !== 'toys' && ruleChip(p.rule),
      weaponRow(),
      h(
        'button',
        {
          class: 'btn-primary glow',
          onclick: () => {
            b.intro = false;
            hurt(b, blow);
            quake = true;
            countSmash();
            buzz(60);
            sfx('boom');
            render();
          },
        },
        `${weapon().icon} `,
        t('boss.blow'),
      ),
      safety(`${t(`boss.trick.${b.trick}`)} ${t('boss.rule')}`),
    );
  }
  if (b.hp <= 0) {
    // 打趴之後可以盡情再打，想停就停；每一下都帶出這一局的一個破綻。
    return frame(
      'boss-done',
      h('strong', { class: 'ko' }, t('boss.ko')),
      h(
        'button',
        {
          class: 'target ko-target',
          'aria-label': t('boss.more'),
          onclick: () => {
            if (b.leaving) return;
            b.extra++;
            b.dealt = 0;
            countSmash();
            buzz(25);
            sfx(weapon().sound, 0, 1 + (b.extra % 8) * 0.05);
            render();
          },
        },
        garland(),
        h(
          'span',
          { class: cx('exit', `exit-${b.exit}`, b.extra === 0 && !b.leaving && 'fresh', b.leaving && 'leaving') },
          villain(b.art, 5, cx('raccoon-big', b.extra > 0 && !b.leaving && 'ouch')),
          h('span', { class: 'exit-prop', 'aria-hidden': 'true' }, EXITS[b.exit].icon),
        ),
        b.art !== 'raccoon' && !b.leaving && b.exit !== 'box' && h('span', { class: 'dizzy', 'aria-hidden': 'true' }, '💫'),
        b.extra > 0 && !b.leaving && h('span', { class: 'splat', style: `rotate:${(b.extra * 47) % 70 - 35}deg;translate:${(b.extra * 29) % 90 - 45}px ${(b.extra * 17) % 60 - 30}px`, 'aria-hidden': 'true' }, weapon().icon, '💥', h('b', { class: 'thud' }, tList('weapon.thud')[WEAPONS.indexOf(weapon())] ?? '')),
        !b.leaving && bits(),
      ),
      h('p', { class: 'bubble ouch-line', 'aria-live': 'polite' }, ouch[b.extra === 0 ? ouch.length - 1 : b.extra % ouch.length]),
      h('p', { class: 'combo' }, b.extra > 0 ? t('boss.extra', { n: b.extra }) : t('boss.more')),
      b.extra > 0 ? bossTip(b.extra - 1) : h('p', { class: 'tip-chip' }, EXITS[b.exit].icon, ' ', t(`boss.exit.${b.exit}`)),
      h(
        'button',
        {
          class: 'btn-primary glow',
          onclick: () => {
            const done = (): void => {
              sfx('win');
              go('result');
            };
            if (b.leaving) return done();
            finishPatrol(p);
            if (calm()) return done();
            b.leaving = true;
            sfx(EXITS[b.exit].sound);
            render();
            window.setTimeout(() => {
              if (patrol === p && screen === 'boss') done();
            }, EXIT_MS);
          },
        },
        t('bait.toBust'),
      ),
      // 沒打錯人：路人出來道謝，順便說一個防騙習慣。
      b.clean &&
        h('div', { class: 'thanks' }, THANKERS[b.hits % THANKERS.length]('face'), h('p', { class: 'bubble' }, h('strong', null, t('boss.thanks')), ' ', pickLine('boss.habits', b.hits))),
      safety(t('payback.notice')),
    );
  }
  if (b.shield) {
    const card = b.shield;
    if (b.answer === null) {
      const judge = (pick: Card['kind']): void => {
        b.answer = pick;
        b.dealt = 0;
        const before = save.cards?.[card.id];
        const hit = pick === card.kind;
        if (hit && before && !before.last) earn('comeback', p);
        if (record(card, hit)) p.fresh++;
        sfx(hit ? 'ding' : 'boop');
        if (hit && card.kind === 'scam') {
          // 蓋章：重重一下。
          sfx('splat', 160);
          buzz(40);
        }
        render();
        showWhy();
      };
      return frame(
        'boss-shield',
        h('div', { class: 'shield-line' }, villain(b.art, mood, 'face'), h('strong', null, t('boss.shield'))),
        swipeable(messageCard(card, null), judge),
        judgeRow(judge),
      );
    }
    const ok = b.answer === card.kind;
    const stamped = ok && card.kind === 'scam';
    return frame(
      cx('boss-shield', stamped && 'stamped'),
      messageCard(card, b.answer),
      verdictRow(card, ok, t(ok ? 'boss.shieldRight' : card.kind === 'scam' ? 'patrol.wrongScam' : 'patrol.wrongSafe'), mood, b.art, true, stamped),
      h(
        'button',
        {
          class: cx('btn-primary', ok && 'glow'),
          onclick: () => {
            b.shield = null;
            b.lastHit = null;
            b.oops = stamped && card.clue ? 'busted' : null;
            if (stamped) b.busted = card.id;
            hurt(b, ok ? SUPER_HIT : 1);
            if (b.partner) {
              b.busted = null;
              b.gone = b.art;
              Object.assign(b, b.partner);
              b.partner = null;
              b.oops = 'swap';
              popUp(b);
            }
            countSmash();
            buzz(ok ? 80 : 30);
            sfx(ok ? 'boom' : 'pop');
            go('boss');
          },
        },
        t(ok ? 'boss.super' : 'boss.resume'),
      ),
    );
  }

  if (b.plead === 'ask' || b.plead === 'fooled') {
    // 快輸了就裝可憐。看穿他或心軟都能打出最後一擊，心軟只會被他偷笑。
    const finish = (): void => {
      b.plead = 'done';
      b.oops = null;
      hurt(b, b.hp);
      countSmash();
      buzz(80);
      sfx('boom');
      go('boss');
    };
    const asking = b.plead === 'ask';
    return frame(
      'boss-plead',
      h('div', { class: cx('target', asking && 'begging') }, villain(b.art, asking ? 5 : 1, 'raccoon-big pop'), h('span', { class: 'tear', 'aria-hidden': 'true' }, asking ? '💧' : '😏')),
      h('p', { class: 'bubble ouch-line', 'aria-live': 'polite' }, asking ? pickLine(`boss.plead.${b.art}`, totalPlays()) : t('boss.plead.gotcha')),
      asking
        ? h('p', { class: 'plead-ask' }, t('boss.plead.ask'))
        : h('p', { class: 'tip-chip' }, '🛡️ ', t('boss.plead.tip')),
      asking
        ? h(
            'div',
            { class: 'judge-row' },
            h('button', { class: 'judge judge-scam', onclick: finish }, h('span', { 'aria-hidden': 'true' }, weapon().icon), t('boss.plead.no'), keyHint(1)),
            h(
              'button',
              {
                class: 'judge judge-safe',
                onclick: () => {
                  b.plead = 'fooled';
                  b.dealt = 0;
                  sfx('boop');
                  render();
                },
              },
              h('span', { 'aria-hidden': 'true' }, '🥺'),
              t('boss.plead.yes'),
              keyHint(2),
            ),
          )
        : h('button', { class: 'btn-primary glow', onclick: finish }, `${weapon().icon} `, t('boss.plead.finish')),
    );
  }

  // 沒有倒數：騙子一直換洞，直到玩家打完為止。「聽聲音」那招要看字，停留久一點。
  // 開了「減少動態效果」的人：騙子停在原地，等玩家打了才換洞。
  if (!calm()) moveTimer = window.setTimeout(
    () => {
      popUp(b);
      b.lastHit = null;
      // 換人上場、他慌了的說明留到玩家動手為止。
      if (b.oops !== 'swap' && b.oops !== 'panic' && b.oops !== 'busted') b.oops = null;
      b.dealt = 0;
      render(false);
    },
    b.panic ? (b.trick === 'box' ? TRICK_MS.box : PANIC_MS) : TRICK_MS[b.trick] ?? POP_MS[Math.min(POP_MS.length - 1, Math.floor(b.hits / 2))],
  );
  const tap = (i: number): void => {
    const who = b.pops.find((x) => x.hole === i);
    b.dealt = 0;
    b.lastHit = null;
    b.oops = null;
    if (who?.kind === 'boss' && who.boxed) {
      who.boxed = false;
      b.oops = 'open';
      sfx('pop');
    } else if (who?.kind === 'boss') {
      b.hits++;
      b.combo++;
      b.lastHit = i;
      countSmash();
      if (b.combo === b.feverAt) quake = true;
      if (b.combo === FEVER_AT) earn('fever', p);
      const base = b.panic || b.trick === 'box' || b.trick === 'voice' ? 2 : 1;
      b.pops = b.pops.filter((x) => x !== who);
      if (!b.pops.some((x) => x.kind === 'boss')) popUp(b);
      hurt(b, base + Number(inFever(b)));
      buzz(25);
      sfx(b.hp <= 0 ? 'boom' : b.shield || b.plead === 'ask' || b.oops === 'panic' ? 'grr' : weapon().sound, 0, 1 + Math.min(b.combo, 10) * 0.06);
    } else if (!who && b.next.includes(i)) {
      // 看腳印先猜到了，不算打空。
      b.oops = 'early';
      sfx('tap');
    } else {
      b.combo = 0;
      b.oops = who ? (who.kind as 'friend' | 'bait') : 'empty';
      if (who) b.clean = false;
      sfx('boop');
    }
    render();
  };
  const voice = isDark(b);
  const paw = (i: number): boolean => b.next.includes(i) && !b.pops.some((x) => x.hole === i);
  const spoken = (x: Pop): string => {
    const list = tList(x.kind === 'boss' ? 'boss.linesScam' : 'boss.linesSafe');
    return list[x.n % list.length] ?? '';
  };
  const label = (x: Pop | undefined): string =>
    !x ? t('payback.empty') : voice ? spoken(x) : x.boxed ? t('boss.box') : x.kind === 'boss' ? t(`alt.${b.art}`) : x.kind === 'bait' ? t('boss.gift') : t('alt.friend');
  const line = b.oops === 'swap'
    ? `${t('boss.swap')} ${t(`boss.trick.${b.trick}`)}`
    : b.oops === 'panic'
    ? b.trick === 'voice' ? t('boss.panic.lights') : pickLine('boss.panic.go', totalPlays())
    : b.oops === 'early'
    ? t('boss.panic.early')
    : b.oops === 'busted'
    ? t('boss.busted', { text: cards.find((c) => c.id === b.busted)?.clue ?? '' })
    : b.oops
    ? t(b.oops === 'empty' ? 'payback.miss' : `boss.${b.oops}`)
    : b.hits === 0
      ? t(`boss.trick.${b.trick}`)
      : ouch[(b.hits - 1) % (ouch.length - 1)]; // 最後一句是投降，留到打趴才說
  return frame(
    cx('boss-fight', inFever(b) && 'fever', voice && 'dark'),
    h(
      'p',
      { class: cx('combo', b.combo >= 2 && b.lastHit !== null && 'fresh'), 'aria-live': 'polite' },
      inFever(b) ? t('boss.fever', { n: b.combo }) : b.combo >= 2 ? t('payback.combo', { n: b.combo }) : ' ',
    ),
    h(
      'div',
      { class: 'holes' },
      Array.from({ length: PAYBACK_HOLES }, (_, i) => {
        const who = b.pops.find((x) => x.hole === i);
        return h(
          'button',
          {
            class: cx('hole', who?.kind === 'boss' && 'up', who && who.kind !== 'boss' && !voice && 'friend', i === b.lastHit && 'smacked'),
            'aria-label': paw(i) ? t('boss.panic.next') : label(who),
            onclick: () => tap(i),
          },
          who?.boxed && h('span', { class: 'popper gift', 'aria-hidden': 'true' }, '📦'),
          who?.kind === 'bait' && h('span', { class: 'popper gift', 'aria-hidden': 'true' }, '🎁', h('b', null, t('boss.gift'))),
          who && voice && h('span', { class: 'popper shadow', 'aria-hidden': 'true' }, '👤'),
          who?.kind === 'boss' && !who.boxed && !voice && villain(b.art, mood, 'popper'),
          who?.kind === 'boss' && !who.boxed && !voice && b.busted !== null && brand(),
          who?.kind === 'friend' && !voice && img(FRIENDS[who.n % FRIENDS.length], '', 'popper'),
          who && voice && h('span', { class: 'spoken' }, spoken(who)),
          paw(i) && h('span', { class: 'paw-hint', 'aria-hidden': 'true' }, '🐾'),
          i === b.lastHit && h('span', { class: 'splat', 'aria-hidden': 'true' }, weapon().icon, '💥'),
          i === b.lastHit && bits(),
          keyHint(i + 1),
        );
      }),
    ),
    h('p', { class: 'bubble ouch-line', 'aria-live': 'polite' }, line),
    b.oops === 'panic' ? h('p', { class: 'tip-chip' }, '🐾 ', pickLine('boss.panic.tip', totalPlays())) : b.hits > 0 && bossTip(b.hits - 1),
  );
}

// ---------- 武器、勳章 ----------
const collectedCount = (): number => scamCards().filter(collected).length;
const weaponOpen = (i: number): boolean => patrol?.rule?.id === 'toys' || collectedCount() >= WEAPONS[i].need;
const weapon = (): (typeof WEAPONS)[number] => WEAPONS[save.weapon !== undefined && WEAPONS[save.weapon] && weaponOpen(save.weapon) ? save.weapon : 0];
const weaponName = (i: number): string => tList('weapon.names')[i] ?? '';
/** 挑傢伙：已解鎖的都能選，另外露出下一個還沒解鎖的。只有樣子和聲音不同，不影響強弱。 */
function weaponRow(): HTMLElement {
  const tip = weapon().tip;
  const next = Math.min(...WEAPONS.filter((_, i) => !weaponOpen(i)).map((w) => w.need));
  return h(
    'div',
    { class: 'weapons' },
    h('p', null, t('weapon.pick'), ' ', h('strong', null, weaponName(WEAPONS.indexOf(weapon())))),
    h(
      'div',
      { class: 'weapon-row' },
      WEAPONS.map(
        (w, i) =>
          weaponOpen(i) &&
          h(
            'button',
            {
              class: cx('weapon', w === weapon() && 'selected'),
              'aria-label': weaponName(i),
              'aria-pressed': String(w === weapon()),
              onclick: () => {
                save.weapon = i;
                writeSave(save);
                sfx(w.sound);
                render();
              },
            },
            w.icon,
          ),
      ),
    ),
    tip && h('small', { class: 'weapon-tip' }, t(tip)),
    // 玩具日：每種傢伙配一句貓偵探的話。
    patrol?.rule?.id === 'toys' && h('div', { class: 'cat-cheer' }, img('hero_face_wink', t('alt.hero'), 'face'), h('p', { class: 'bubble' }, tList('weapon.cat')[WEAPONS.indexOf(weapon())] ?? '')),
    Number.isFinite(next) && h('small', null, '🔒 ', t('weapon.next', { n: next - collectedCount() })),
  );
}
const outfitOpen = (i: number): boolean => collectedCount() >= OUTFITS[i][1];
const outfit = (): number => (save.outfit !== undefined && OUTFITS[save.outfit] && outfitOpen(save.outfit) ? save.outfit : 0);
/** 現在戴的裝扮；節日款只在那個節日期間有效。 */
function look(): { id: string; icon: string; name: string; rhyme: string } {
  const day = holiday();
  if (day && save.festive === day) return { id: day, icon: FESTIVE[day], name: t(`outfit.festive.${day}.name`), rhyme: t(`outfit.festive.${day}.rhyme`) };
  const i = outfit();
  return { id: String(i), icon: OUTFITS[i][0], name: tList('outfit.names')[i] ?? '', rhyme: tList('outfit.rhymes')[i] ?? '' };
}
/** 戴在貓偵探頭上的裝扮。 */
const hat = (): Child => look().icon !== '' && h('span', { class: cx('hat', `hat-${look().id}`), 'aria-hidden': 'true' }, look().icon);
/** 衣櫃：只換這一格，不重繪，免得展開的圖鑑收起來。 */
function wardrobe(): HTMLElement {
  const day = holiday();
  const next = OUTFITS.findIndex((_, i) => !outfitOpen(i));
  const cat = h('div', { class: 'wardrobe-cat' });
  const say = h('p', { class: 'bubble', 'aria-live': 'polite' });
  const choice = (id: string, icon: string, name: string, wear: () => void): [string, HTMLElement] => [
    id,
    h(
      'button',
      {
        class: 'weapon',
        'aria-label': name,
        onclick: () => {
          wear();
          writeSave(save);
          sfx('pop');
          show();
        },
      },
      icon || '🐱',
    ),
  ];
  const choices = OUTFITS.flatMap(([icon], i) =>
    outfitOpen(i)
      ? [
          choice(String(i), icon, tList('outfit.names')[i] ?? '', () => {
            save.outfit = i;
            delete save.festive;
          }),
        ]
      : [],
  );
  // 節日款不用解鎖，過節時人人都能戴。
  if (day) choices.push(choice(day, FESTIVE[day], t(`outfit.festive.${day}.name`), () => (save.festive = day)));
  const show = (): void => {
    const now = look();
    for (const [id, b] of choices) {
      b.classList.toggle('selected', id === now.id);
      b.setAttribute('aria-pressed', String(id === now.id));
    }
    const worn = hat();
    cat.replaceChildren(img('hero_front', t('alt.hero')), ...(worn instanceof Node ? [worn] : []));
    say.replaceChildren(h('strong', null, now.name), h('br'), now.rhyme);
  };
  show();
  return h(
    'section',
    { class: 'report-box' },
    h('h2', { class: 'section-title' }, t('outfit.heading')),
    h('div', { class: 'wardrobe' }, cat, say),
    h('div', { class: 'weapon-row' }, choices.map(([, b]) => b)),
    day && h('small', null, FESTIVE[day], ' ', t('outfit.festiveNote')),
    next > 0 && h('small', null, '🔒 ', t('outfit.next', { n: OUTFITS[next][1] - collectedCount() })),
    h('small', { class: 'src-line' }, t('outfit.hint')),
  );
}
/** 這個月最會認的管道；判斷得不夠多就先不說。 */
function monthLine(): Child {
  const key = today().slice(0, 7);
  if (save.month?.key !== key) return null;
  const all = Object.entries(save.month.channels).filter(([ch]) => CHANNEL_ICON[ch]);
  const best = all.filter(([, x]) => x.seen >= MONTH_MIN && x.right > 0).sort(([, x], [, y]) => y.right / y.seen - x.right / x.seen || y.seen - x.seen)[0];
  if (!best) return null;
  const month = new Date(`${key}-01T00:00:00`).toLocaleDateString(lang, { month: 'long' });
  return h('p', { class: 'month' }, '📅 ', t('album.month', { month, n: all.reduce((sum, [, x]) => sum + x.seen, 0), channel: t(`enums.channel.${best[0]}`) }), ' ', t('album.monthNote'));
}
function countSmash(): void {
  save.smashes = (save.smashes ?? 0) + 1;
  const tool = WEAPONS.indexOf(weapon());
  if (!save.tools?.includes(tool)) (save.tools ??= []).push(tool);
  writeSave(save);
}
/** 拿到一枚勳章；已經有的不重複給。p 是正在玩的那一局，結算時會列出來。 */
function earn(id: string, p: Patrol): void {
  const got = (save.badges ??= []);
  if (got.includes(id)) return;
  got.push(id);
  p.badges.push(id);
  writeSave(save);
}
/** 一局打完時檢查所有看累計成績的勳章。 */
function checkBadges(p: Patrol, right: number): void {
  const n = collectedCount();
  const rules: Record<string, boolean> = {
    first: true,
    perfect: right === p.deck.length,
    clean: !!p.boss?.clean,
    smash: (save.smashes ?? 0) >= 100,
    crew: VILLAINS.every((v) => (save.caught?.[v] ?? 0) > 0),
    album: n >= 25,
    master: n >= scamCards().length,
    daily: (save.daily?.days ?? 0) >= 3,
    cases: doneCount() >= 3,
    ring: weapon().sound === 'ring',
    tools: (save.tools?.length ?? 0) >= TOOLS_NEEDED,
  };
  for (const [id, ok] of Object.entries(rules)) if (ok) earn(id, p);
}

// ---------- 畫面：騙術圖鑑與防騙報告 ----------
// 判對過的詐騙卡會收進來，隨時可以複習。報告只用本機存檔算，不上傳。
/** 隨機考我一張：從收過的騙術抽一張，先想再翻面。上次判錯的先考；抽完一輪才重複。只換這一格，不記錄。 */
function drillBox(): Child {
  const got = scamCards().filter(collected);
  if (!got.length) return null;
  const body = h('div', { class: 'drill', 'aria-live': 'polite' });
  let pile: Card[] = [];
  let flips = 0;
  const draw = (): void => {
    if (!pile.length) pile = shuffled(got).sort((x, y) => Number(save.cards![y.id].last) - Number(save.cards![x.id].last));
    const c = pile.pop()!;
    sfx('tap');
    const flip = h(
      'button',
      {
        class: 'btn-secondary',
        onclick: () => {
          sfx('ding');
          const again = h('button', { class: 'btn-secondary', onclick: draw }, '🎲 ', t('album.drill.again'));
          // 每考完 5 張，貓偵探出來鼓勵一下。
          const cheer = ++flips % DRILL_CHEER === 0 && h('div', { class: 'cat-cheer' }, img('hero_face_laugh', t('alt.hero'), 'face'), h('p', { class: 'bubble' }, pickLine('album.drill.cheers', flips / DRILL_CHEER - 1)));
          body.replaceChildren(face, h('p', { class: 'tip-chip' }, '🛡️ ', c.why), ...(cheer ? [cheer] : []), again);
          again.focus({ preventScroll: true });
        },
      },
      '🔄 ',
      t('album.drill.flip'),
    );
    const face = h('div', { class: 'drill-card' }, h('span', { class: 'review-q' }, CHANNEL_ICON[c.channel], ' ', c.sender), h('strong', null, t('patrol.quote', { text: c.text })));
    body.replaceChildren(face, h('p', null, '🤔 ', t('album.drill.ask')), flip);
    flip.focus({ preventScroll: true });
  };
  body.append(h('p', null, t('album.drill.hint')), h('button', { class: 'btn-secondary', onclick: draw }, '🎲 ', t('album.drill.start')));
  return h('section', { class: 'report-box' }, h('h2', { class: 'section-title' }, t('album.drill.heading')), body);
}
/** 我家的防騙約定：跟家人挑三件說好的事。只存在這台裝置；只換這一格，不重繪。 */
function pledgeBox(): Child {
  const items = tList('album.pledge.items');
  const say = h('p', { class: 'pledge-say', 'aria-live': 'polite' });
  const picked = (): number[] => (save.pledge ?? []).filter((i) => i < items.length);
  const show = (full = false): void => {
    const n = picked().length;
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(picked().includes(i))));
    say.textContent = full ? t('album.pledge.full') : n >= PLEDGE_MAX ? t('album.pledge.done') : t('album.pledge.count', { n, total: PLEDGE_MAX });
    say.classList.toggle('done', !full && n >= PLEDGE_MAX);
    read.hidden = n < PLEDGE_MAX;
  };
  // 唸給家人聽：三件約定排成一張蓋滿畫面的大字卡，唸完按一下收起來。
  const openReader = (): void => {
    const close = (): void => {
      card.remove();
      read.focus();
    };
    const done = h('button', { class: 'btn-primary', onclick: close }, t('album.pledge.readClose'));
    const card = h(
      'div',
      { class: 'reader', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('album.pledge.heading') },
      h('h2', { class: 'reader-title' }, '🏠 ', t('album.pledge.heading')),
      h('ol', { class: 'reader-list' }, picked().map((i) => h('li', null, items[i]))),
      h('p', { class: 'reader-hint' }, t('album.pledge.readHint')),
      done,
    );
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') close();
      // 大字卡開著的時候，鍵盤不要按到後面的畫面。
      if (e.key !== 'Tab') e.stopPropagation();
    });
    root.firstElementChild?.append(card);
    sfx('tap');
    done.focus({ preventScroll: true });
  };
  const read = h('button', { class: 'btn-secondary pledge-read', onclick: openReader }, '📣 ', t('album.pledge.read'));
  const buttons = items.map((text, i) =>
    h(
      'button',
      {
        class: 'pledge-item',
        'aria-pressed': 'false',
        onclick: () => {
          const now = picked();
          if (!now.includes(i) && now.length >= PLEDGE_MAX) {
            sfx('boop');
            return show(true);
          }
          save.pledge = now.includes(i) ? now.filter((x) => x !== i) : [...now, i];
          writeSave(save);
          sfx(save.pledge.length >= PLEDGE_MAX ? 'win' : 'ding');
          show();
        },
      },
      h('span', { class: 'pledge-mark', 'aria-hidden': 'true' }),
      text,
    ),
  );
  show();
  return h('section', { class: 'report-box' }, h('h2', { class: 'section-title' }, '🏠 ', t('album.pledge.heading')), h('p', null, t('album.pledge.hint')), h('div', { class: 'pledge' }, buttons), say, read);
}
/** 各種管道判斷過幾次、判對率多少；只算這台裝置的存檔。 */
function channelStats(): { ch: string; seen: number; rate: number }[] {
  const rec = (c: Card) => save.cards?.[c.id];
  return Object.keys(CHANNEL_ICON)
    .map((ch) => {
      const list = cards.filter((c) => c.channel === ch && rec(c));
      const seen = list.reduce((n, c) => n + rec(c)!.seen, 0);
      const right = list.reduce((n, c) => n + rec(c)!.right, 0);
      return { ch, seen, rate: seen ? right / seen : 0 };
    })
    .filter((x) => x.seen > 0);
}
const channelRate = (ch: string): number => channelStats().find((x) => x.ch === ch)?.rate ?? 0;
function albumScreen(): Child {
  const all = scamCards();
  const channels = channelStats();
  const judged = channels.reduce((n, x) => n + x.seen, 0);
  const weakest = channels.filter((x) => x.seen >= REPORT_CHANNEL_MIN && x.rate < 1).sort((a, b) => a.rate - b.rate);
  const weak = weakest[0];
  const drill = weakest.find((x) => canPractice(x.ch));
  const report: Child =
    judged < REPORT_MIN
      ? h('p', null, t('album.reportSoon', { n: REPORT_MIN - judged }))
      : [
          h('p', { class: 'report-weak' }, weak ? t('album.weak', { channel: t(`enums.channel.${weak.ch}`) }) : t('album.strong')),
          h(
            'ul',
            { class: 'bars' },
            channels.map((x) =>
              h(
                'li',
                null,
                h('span', null, CHANNEL_ICON[x.ch], ' ', t(`enums.channel.${x.ch}`)),
                h('span', { class: 'bar', 'aria-hidden': 'true' }, h('i', { style: `width:${x.rate * 100}%` })),
                h('strong', null, `${Math.round(x.rate * 100)}%`),
              ),
            ),
          ),
          drill && h('button', { class: 'btn-secondary practice-go', onclick: () => startPatrol(PRACTICE, drill.ch) }, '🎯 ', t('practice.go', { channel: t(`enums.channel.${drill.ch}`) })),
          h('small', { class: 'src-line' }, t('album.reportNote', { n: judged })),
        ];
  // 探監：點牢房，他說一句後悔的話，順便複習他的招式。只換這一格的字，不重繪，免得展開的圖鑑收起來。
  const anyone = VILLAINS.some((v) => (save.caught?.[v] ?? 0) > 0);
  const visitBox = h('div', { class: 'visit', 'aria-live': 'polite' }, anyone && h('p', { class: 'src-line' }, t('album.visit')));
  let visits = 0;
  const visit = (v: string): void => {
    sfx('boing');
    visitBox.replaceChildren(h('p', { class: 'bubble' }, pickLine(`album.regret.${v}`, visits++)), h('p', { class: 'tip-chip' }, '🛡️ ', t(`album.trick.${v}`)));
  };
  // 抓到兩種以上，就能偷聽他們聊天；content/ui 的 album.chat 每一對、每三句一段：前一個說、後一個說、破綻。全部的對聽過一輪才換下一段。
  const inside = VILLAINS.filter((v) => (save.caught?.[v] ?? 0) > 0);
  const pairs = inside.flatMap((a, i) => inside.slice(i + 1).map((b) => [a, b]));
  let heard = 0;
  const listen = (): void => {
    const pair = pairs[heard % pairs.length];
    const all = tList(`album.chat.${pair.join('-')}`);
    const at = (Math.floor(heard++ / pairs.length) * 3) % Math.max(3, all.length);
    const lines = all.slice(at, at + 3);
    sfx('pop');
    visitBox.replaceChildren(...pair.map((v, i) => h('div', { class: cx('chat-line', i === 1 && 'right') }, villain(v, 4, 'face'), h('p', { class: 'bubble' }, lines[i] ?? ''))), h('p', { class: 'tip-chip' }, '🛡️ ', lines[2] ?? ''));
  };
  return [
    topbar(t('album.heading')),
    h(
      'main',
      { class: 'screen album' },
      h('section', { class: 'report-box' }, h('h2', { class: 'section-title' }, t('album.report')), report, monthLine()),
      drillBox(),
      pledgeBox(),
      wardrobe(),
      h(
        'section',
        { class: 'report-box' },
        h('h2', { class: 'section-title' }, t('album.jail')),
        h(
          'ul',
          { class: 'jail' },
          VILLAINS.map((v) => {
            const n = save.caught?.[v] ?? 0;
            return h(
              'li',
              { class: cx(n === 0 && 'free') },
              n > 0
                ? h('button', { class: 'cell', onclick: () => visit(v) }, villain(v, 4, 'inmate'))
                : h('div', { class: 'cell' }, h('span', { class: 'inmate-none', 'aria-hidden': 'true' }, '❓')),
              h('span', null, n > 0 ? t('album.caught', { n }) : t('album.free')),
            );
          }),
        ),
        pairs.length > 0 && h('button', { class: 'btn-secondary', onclick: listen }, '👂 ', t('album.listen')),
        visitBox,
      ),
      h(
        'section',
        { class: 'report-box' },
        h('h2', { class: 'section-title' }, t('badge.heading'), ' ', t('album.count', { n: (save.badges ?? []).length, total: BADGES.length })),
        h(
          'ul',
          { class: 'badges' },
          BADGES.map(([id, icon]) => {
            const got = save.badges?.includes(id);
            const secret = !got && SECRET_BADGES.includes(id);
            return h('li', { class: cx(got && 'on') }, h('span', { class: 'badge-icon', 'aria-hidden': 'true' }, got ? icon : secret ? '❓' : '🔒'), h('div', null, h('strong', null, t(secret ? 'badge.secret' : `badge.${id}.name`)), h('span', null, t(`badge.${id}.${secret ? 'hint' : 'how'}`, { n: TOOLS_NEEDED }))));
          }),
        ),
      ),
      h('p', { class: 'section-note' }, t('album.note')),
      [...PACKS, ...ZONE_ORDER].map((z) => {
        const list = all.filter((c) => c.zone === z);
        const got = list.filter(collected);
        return h(
          'details',
          { class: cx('more', zoneFull(z) && 'gold') },
          h(
            'summary',
            null,
            h('span', null, t(`zones.${z}`)),
            h('strong', { class: 'album-count' }, t('album.count', { n: got.length, total: list.length }), got.length === list.length && ' 🏅'),
          ),
          zoneFull(z) && h('p', { class: 'album-full' }, t('album.full')),
          h(
            'ul',
            { class: 'album-list' },
            got.map((c) =>
              // 先看訊息、想一下，再翻開看破綻。
              h(
                'li',
                null,
                h(
                  'details',
                  { class: 'flip' },
                  h('summary', null, h('span', { class: 'review-q' }, CHANNEL_ICON[c.channel], ' ', c.sender), h('span', null, t('patrol.quote', { text: c.text })), h('span', { class: 'flip-ask' }, '🤔 ', t('album.flip'))),
                  h('strong', null, '🛡️ ', c.why),
                ),
              ),
            ),
            got.length < list.length && h('li', { class: 'album-left' }, t('album.left', { n: list.length - got.length })),
          ),
        );
      }),
      safety(t('patrol.verify')),
    ),
  ];
}

// ---------- 畫面：主線結算 ----------
/** 騙子的爛藉口，附上為什麼站不住腳。 */
function excuseBox(n: number): Child {
  const list = tList('patrol.excuses');
  if (!list.length) return null;
  const i = n % list.length;
  return h(
    'section',
    { class: 'excuse' },
    h('h3', null, '🙄 ', t('patrol.excuse')),
    h('span', { class: 'review-q' }, t('patrol.quote', { text: list[i] })),
    h('strong', null, '🛡️ ', tList('patrol.excuseWhy')[i] ?? ''),
  );
}
/** 行李箱：點道具，看它是哪一種破綻。只換說明文字，不重繪。 */
function suitcaseBox(art: string, k: number): Child {
  const names = tList(`patrol.suitcase.items.${art}`);
  const whys = tList(`patrol.suitcase.whys.${art}`);
  const say = h('p', { 'aria-live': 'polite' }, t('patrol.suitcase.hint'));
  // 用局數當種子：每次帶的不一樣，但同一個結算畫面重繪時不會變。
  const packed = seeded(names.map((_, i) => i), `${art}${k}`).slice(0, SUITCASE_SHOW);
  const buttons = packed.map((i, at) =>
    h(
      'button',
      {
        class: 'tool',
        'aria-pressed': 'false',
        onclick: () => {
          sfx('pop');
          buttons.forEach((b, k) => b.setAttribute('aria-pressed', String(k === at)));
          say.replaceChildren(h('strong', null, '🛡️ ', whys[i] ?? ''));
        },
      },
      h('span', { class: 'tool-icon', 'aria-hidden': 'true' }, SUITCASE[art]?.[i] ?? '🧳'),
      names[i],
    ),
  );
  return h('section', { class: 'excuse' }, h('h3', null, '🧳 ', t('patrol.suitcase.heading')), h('div', { class: 'tools' }, buttons), say);
}
/** 警探來電：兩個選項都好笑、都不算錯，答完才說真的該怎麼做。 */
function callBox(n: number, channel = ''): Child {
  const qs = tList('patrol.call.q');
  if (!qs.length) return null;
  // 這一局判錯過的管道先問；其他題照原本的順序接在後面。
  const turn = qs.map((_, i) => (n + i) % qs.length);
  const mine = channel ? turn.filter((i) => CALL_CHANNEL[i] === channel) : [];
  const order = [...mine, ...turn.filter((i) => !mine.includes(i))];
  const body = h('div', { class: 'call-body' });
  // 答完可以「再接一通」，換下一題；只換這一格，不重繪。
  const ask = (at: number, focus: boolean): void => {
    const i = order[at % order.length];
    const say = h('div', { class: 'call-say', 'aria-live': 'polite' });
    const buttons = (['a', 'b'] as const).map((k) =>
      h(
        'button',
        {
          class: 'btn-secondary',
          'aria-pressed': 'false',
          onclick: (e: Event) => {
            sfx('ding');
            buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
            const more = h(
              'button',
              {
                class: 'btn-secondary',
                onclick: () => {
                  sfx('ring');
                  ask(at + 1, true);
                },
              },
              '📞 ',
              t('patrol.call.more'),
            );
            say.replaceChildren(h('p', null, tList(`patrol.call.r${k}`)[i] ?? ''), h('strong', null, '🛡️ ', tList('patrol.call.do')[i] ?? ''), more);
          },
        },
        tList(`patrol.call.${k}`)[i] ?? '',
      ),
    );
    body.replaceChildren(
      ...(at === 0 && mine.length ? [h('p', { class: 'call-why' }, CHANNEL_ICON[channel], ' ', t('patrol.call.picked', { channel: t(`enums.channel.${channel}`) }))] : []),
      h('p', null, qs[i], ' ', h('strong', null, t('patrol.call.ask'))), h('div', { class: 'call-row' }, buttons), say);
    if (focus) buttons[0].focus({ preventScroll: true });
  };
  ask(0, false);
  return h('section', { class: 'excuse' }, h('h3', null, '📞 ', t('patrol.call.heading')), body);
}
/** 狐狸說溜嘴：最近一則新聞卡，優先挑這一局沒出現的。 */
function foxTipBox(p: Patrol): Child {
  const card = scamCards()
    .filter((c) => c.source?.published)
    .sort((x, y) => Number(p.deck.includes(x)) - Number(p.deck.includes(y)) || y.source!.published!.localeCompare(x.source!.published!))[0];
  if (!card) return null;
  return h(
    'section',
    { class: 'excuse' },
    h('h3', null, '🦊 ', t('patrol.foxTip.heading')),
    h('p', null, t('patrol.foxTip.line')),
    h('span', { class: 'review-q' }, t('patrol.quote', { text: card.text })),
    h('strong', null, '🛡️ ', card.why),
    h('small', { class: 'src-line' }, t('patrol.newsFrom', { publisher: card.source!.publisher, date: shortDate(card.source!.published!) })),
  );
}
/** 紀念照：貓偵探和這一局的頭目合照。貓頭鷹畫風不同，所以由牠掌鏡、不入鏡。 */
function photoBox(p: Patrol, art: string, k: number): Child {
  return h(
    'section',
    { class: 'excuse' },
    h('h3', null, '📸 ', t('patrol.photo.heading')),
    h(
      'figure',
      { class: 'photo' },
      h('div', { class: 'photo-shot' }, h('div', { class: 'wardrobe-cat' }, img('hero_front', t('alt.hero')), hat()), villain(art, 5, 'photo-villain')),
      h('figcaption', null, pickLine(`patrol.photo.captions.${art}`, k), h('small', { class: 'src-line' }, t('patrol.photo.note', { date: shortDate(p.day) }))),
    ),
  );
}
/** 全部主線一共打完幾局；結算的小語和彩蛋靠它輪流。 */
const totalPlays = (): number => Object.values(save.rounds ?? {}).reduce((sum, r) => sum + (r?.plays ?? 0), 0);
/** 每局結算輪流端出一個小彩蛋，一次只放一個，畫面才不會太長。 */
function encore(p: Patrol): Child {
  const art = p.boss?.art ?? 'raccoon';
  const n = totalPlays();
  const acts: ((k: number) => Child)[] = [excuseBox, (k) => suitcaseBox(art, k), (k) => callBox(k, p.deck.find((_, i) => !p.marks[i])?.channel), (k) => photoBox(p, art, k)];
  if (art === 'fox') acts.push(() => foxTipBox(p));
  return acts[n % acts.length](Math.floor(n / acts.length));
}
/** 練完的一句話：判對率有進步就說從幾 % 到幾 %，沒進步只鼓勵，不說退步。 */
function practiceLine({ ch, before }: { ch: string; before: number }): string {
  const [from, to] = [before, channelRate(ch)].map((x) => Math.round(x * 100));
  return t(to > from ? 'practice.better' : 'practice.keep', { channel: t(`enums.channel.${ch}`), from, to });
}
function resultScreen(p: Patrol): Child {
  const right = p.marks.filter(Boolean).length;
  const wrong = p.deck.filter((_, i) => !p.marks[i]);
  // 判錯的第一張交給貓頭鷹的小筆記，其他的列在下面；連小筆記一共三條，不夠就補這一局的詐騙卡。
  const noted = wrong[0];
  const review = [...wrong.slice(1), ...p.deck.filter((d, i) => p.marks[i] && d.kind === 'scam')].slice(0, noted ? 2 : 3);
  const sources = [...new Map(p.deck.flatMap((d) => (d.source ? [[d.source.url, d.source] as const] : []))).values()];
  const nextStar = p.stars >= 3 ? '' : t(p.stars === 2 ? 'patrol.star3' : 'patrol.star2', { n: PATROL_STAR2 });
  // 這一局新拿到的東西收成一格，一樣一行。
  const got = [
    p.opened && ['🗺️', t('card.zoneUnlocked', { zone: t(`zones.${p.opened}`) })],
    ...WEAPONS.map((w, i) => w.need > p.had && collectedCount() >= w.need && [w.icon, t('weapon.fresh', { name: weaponName(i) })]),
    ...OUTFITS.map(([icon, need], i) => need > p.had && collectedCount() >= need && [icon, t('outfit.fresh', { name: tList('outfit.names')[i] ?? '' })]),
    ...p.badges.map((id) => [BADGES.find(([x]) => x === id)?.[1] ?? '', t('badge.fresh', { name: t(`badge.${id}.name`) })]),
    p.fresh > 0 && zoneFull(p.zone) && ['🏅', t('album.fullFresh', { zone: t(`zones.${p.zone}`) })],
  ].filter((x): x is string[] => !!x);
  return [
    topbar(t('patrol.resultHeading')),
    h(
      'main',
      { class: 'screen card' },
      confetti(),
      h('div', { class: 'card-head' }, img('owl_arrest', t('alt.owl'), 'face'), h('h2', null, t('patrol.caught', { boss: t(`patrol.boss.${p.zone}`) })), h('div', { class: 'big-stars' }, stars(p.stars))),
      h('p', { class: 'wasted-total center' }, t('patrol.score', { n: right, total: p.deck.length, combo: p.bestCombo })),
      p.practice && h('p', { class: 'practice-line' }, '🎯 ', practiceLine(p.practice)),
      nextStar && h('p', { class: 'next-star center' }, '☆ ', t('patrol.nextStar', { how: nextStar })),
      // 放在分數下面，不用滑到底就能再玩。
      h(
        'div',
        { class: 'card-actions' },
        h('button', { class: 'btn-primary glow', onclick: () => startPatrol(p.opened ?? p.zone, p.practice?.ch) }, t(p.opened ? 'patrol.nextZone' : 'patrol.again')),
        h(
          'button',
          {
            class: 'btn-secondary',
            onclick: () => {
              if (p.opened) zone = p.opened;
              go('hub');
            },
          },
          t('card.hub'),
        ),
      ),
      (got.length > 0 || p.fresh > 0) &&
        h(
          'section',
          { class: 'prizes' },
          h('h3', null, '🎁 ', t('patrol.prizes')),
          got.length > 0 && h('ul', null, got.map(([icon, text]) => h('li', null, h('span', { 'aria-hidden': 'true' }, icon), text))),
          p.fresh > 0 && h('button', { class: 'album-new', onclick: () => go('album') }, t('album.fresh', { n: p.fresh })),
        ),
      noted &&
        h(
          'section',
          { class: 'owl-note' },
          h('h3', null, '📝 ', t('patrol.note')),
          h('span', { class: 'review-q' }, t('patrol.quote', { text: noted.text })),
          h('strong', null, noted.why),
          h('p', null, '👀 ', pickLine(noted.kind === 'safe' ? 'patrol.look.safe' : `patrol.look.${noted.channel}`, totalPlays())),
        ),
      h(
        'section',
        { class: 'lesson' },
        h('h3', null, t('patrol.review')),
        h('ul', { class: 'review-list' }, review.map((d) => h('li', null, h('span', { class: 'review-q' }, t('patrol.quote', { text: d.text })), h('strong', null, d.why)))),
      ),
      encore(p),
      h('button', { class: 'btn-secondary', onclick: () => { p.quiz = newQuiz(); go('quiz'); } }, '🙋 ', t('quiz.button')),
      h('p', { class: 'smash-total' }, t('patrol.smashes', { n: save.smashes ?? 0 })),
      h('p', { class: 'motto' }, t('app.motto')),
      sources.length > 0 &&
        h(
          'details',
          { class: 'more' },
          h('summary', null, t('card.sources')),
          h(
            'ul',
            { class: 'src-list' },
            sources.map((so) =>
              h('li', null, h('a', { href: so.url, target: '_blank', rel: 'noopener noreferrer' }, so.reference), ' ', so.publisher, so.published ? ` · ${shortDate(so.published)}` : ''),
            ),
          ),
        ),
      h('div', { class: 'safety-pair' }, safety(t('patrol.verify')), safety(content.defaultSafetyNotice)),
    ),
  ];
}

// ---------- 畫面：考考家人 ----------
// 把這一局的卡拿給旁邊的人猜。不記錄、不計分；這一局判錯的排前面，剛好一起複習。
function quizScreen(p: Patrol): Child {
  const { i, open, players, pick } = p.quiz;
  const order = [...p.deck.filter((_, k) => !p.marks[k]), ...p.deck.filter((_, k) => p.marks[k])];
  const show = (next: Partial<Patrol['quiz']>, sound: Sfx = 'tap'): void => {
    p.quiz = { ...p.quiz, ...next };
    sfx(sound);
    render();
    window.scrollTo(0, 0);
  };
  const back = h('button', { class: 'btn-secondary', onclick: () => go('result') }, t('quiz.back'));
  const frame = (...body: Child[]): Child => [topbar(t('quiz.heading')), h('main', { class: 'screen quiz' }, body)];

  // 先選幾個人。1 是大家一起猜，2 以上是輪流。
  if (players === 0) {
    return frame(
      h('p', { class: 'quiz-ask' }, t('quiz.howMany')),
      h('button', { class: 'btn-primary', onclick: () => show({ players: 1 }) }, '🙌 ', t('quiz.together')),
      Array.from({ length: QUIZ_PLAYERS.length - 1 }, (_, k) =>
        h('button', { class: 'btn-secondary', onclick: () => show({ players: k + 2 }) }, QUIZ_PLAYERS.slice(0, k + 2).join(''), ' ', t('quiz.turns', { n: k + 2 })),
      ),
      back,
    );
  }
  // 每個人猜的張數一樣多；猜完就收尾，不排名次。
  const total = Math.floor(order.length / players) * players;
  if (i >= total) {
    return frame(
      h('div', { class: 'card-head' }, img('hero_face_laugh', t('alt.hero'), 'face'), h('h2', null, t('quiz.doneHeading', { n: total }))),
      players > 1 && h('p', { class: 'quiz-team', 'aria-hidden': 'true' }, QUIZ_PLAYERS.slice(0, players).join(' ')),
      h('p', { class: 'tip-chip' }, '🏠 ', t('quiz.done')),
      h('button', { class: 'btn-primary', onclick: () => show(newQuiz()) }, t('quiz.replay')),
      back,
      safety(t('patrol.verify')),
    );
  }
  const card = order[i];
  const last = i === total - 1;
  const next = (label: string, name = ''): HTMLElement => h('button', { class: 'btn-primary glow', onclick: () => show({ i: i + 1, open: false, pick: null }) }, t(last ? 'quiz.finish' : label, { name }));

  if (players > 1) {
    // 輪流猜：拿到手機的人自己按，按完直接看答案。
    const who = (k: number): string => `${QUIZ_PLAYERS[k % players]} ${tList('quiz.names')[k % players] ?? ''}`;
    const right = pick === card.kind;
    const judge = (kind: Card['kind']): void => show({ open: true, pick: kind }, kind === card.kind ? 'ding' : 'boop');
    return frame(
      h('p', { class: 'quiz-turn', 'aria-live': 'polite' }, t(open ? (right ? 'quiz.turnRight' : 'quiz.turnWrong') : 'quiz.turn', { name: who(i) })),
      open ? messageCard(card, pick) : swipeable(messageCard(card, null), judge),
      !open && judgeRow(judge),
      open && verdictRow(card, right, t(`quiz.${card.kind}`), 4),
      open && h('p', { class: 'tip-chip' }, '💬 ', pickLine(right ? 'quiz.cheerRight' : 'quiz.cheerWrong', i)),
      open && next('quiz.pass', who(i + 1)),
      back,
      open && safety(t('patrol.verify')),
    );
  }

  // 大家一起猜：問一聲猜得怎麼樣，只換這一格的字；不記錄。
  const guess = h('div', { class: 'quiz-guess', 'aria-live': 'polite' });
  const cheer = (path: string): void => {
    sfx('ding');
    guess.replaceChildren(h('p', { class: 'tip-chip' }, '💬 ', pickLine(path, i)));
  };
  guess.append(
    h('p', { class: 'quiz-ask' }, t('quiz.who')),
    h('div', { class: 'quiz-row' }, h('button', { class: 'btn-secondary', onclick: () => cheer('quiz.cheerRight') }, '🙌 ', t('quiz.right')), h('button', { class: 'btn-secondary', onclick: () => cheer('quiz.cheerWrong') }, '🤔 ', t('quiz.wrong'))),
  );
  return frame(
    !open && h('p', { class: 'quiz-ask' }, t('quiz.ask')),
    messageCard(card, open ? card.kind : null),
    open && verdictRow(card, true, t(`quiz.${card.kind}`), 4),
    open && guess,
    open ? next('quiz.next') : h('button', { class: 'btn-primary glow', onclick: () => show({ open: true }, 'ding') }, t('quiz.open')),
    back,
    open && safety(t('patrol.verify')),
  );
}

// ---------- 重繪 ----------
/** keep = false：不是玩家動作引起的重繪（計時器、別的分頁存檔），不記進度，免得兩個分頁互相觸發。 */
function render(keep = true): void {
  window.clearTimeout(moveTimer);
  const refocus = keepFocus();
  let view: Child;
  const c = run ? caseById(run.caseId) : null;
  if (screen === 'title') view = titleScreen();
  else if (screen === 'album') view = albumScreen();
  else if (patrol && screen === 'patrol') view = patrolScreen(patrol);
  else if (patrol && screen === 'boss') view = bossScreen(patrol);
  else if (patrol && screen === 'result') view = resultScreen(patrol);
  else if (patrol && screen === 'quiz') view = quizScreen(patrol);
  else if (screen === 'card' && !run && viewCaseId) view = cardScreen(caseById(viewCaseId), null);
  else if (!c || !run || screen === 'hub') view = hubScreen();
  else if (screen === 'intro') view = introScreen(c);
  else if (screen === 'spot') view = spotScreen(c, run);
  else if (screen === 'plan') view = planScreen(c, run);
  else if (screen === 'payback') view = paybackScreen(c, run);
  else if (screen === 'seek') view = seekScreen(c, run);
  else if (screen === 'disguise') view = disguiseScreen(c);
  else if (screen === 'bait') view = baitScreen(c, run);
  else if (screen === 'bust') view = bustScreen(c, run);
  else view = cardScreen(c, run);

  music(screen === 'boss' && patrol?.boss && !patrol.boss.intro && patrol.boss.hp > 0 ? (inFever(patrol.boss) ? 'fever' : 'boss') : null);
  root.replaceChildren(h('div', { class: cx('app', `screen-${screen}`, quake && 'quake') }, view, toast && h('div', { class: 'toast', role: 'status' }, toast)));
  quake = false;
  refocus();
  if (keep) remember();
}

// 電腦鍵盤：空白鍵再砸一下：數字鍵選第幾個選項，Enter 按主要按鈕。手機不受影響。
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (/^[1-9]$/.test(e.key)) {
    const options = root.querySelectorAll<HTMLButtonElement>('.reply, .seg, .plan-option, .hole, .judge');
    options[Number(e.key) - 1]?.click();
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    root.querySelector<HTMLButtonElement>(e.key === 'ArrowLeft' ? '.judge-scam' : '.judge-safe')?.click();
  } else if (e.key === ' ' && !(document.activeElement instanceof HTMLElement && document.activeElement.matches('button, summary, a'))) {
    const again = root.querySelector<HTMLButtonElement>('.again, .ko-target');
    if (again) {
      e.preventDefault();
      again.click();
    }
  } else if (e.key === 'Enter' && !(document.activeElement instanceof HTMLButtonElement)) {
    const primary = [...root.querySelectorAll<HTMLButtonElement>('main .btn-primary:not(:disabled)')].pop();
    if (primary) {
      e.preventDefault();
      primary.click();
    }
  }
});

// 開兩個分頁時，以剛存的那份為準。
onSaveChange(() => {
  for (const k of Object.keys(save)) delete (save as Partial<Save>)[k as keyof Save];
  Object.assign(save, loadSave());
  setMuted(!!save.muted);
  if (ui) render(false);
});
startPad(() => {
  if (screen !== 'title' && screen !== 'hub') go('hub');
});
setLang(lang).catch(() => {
  // 連介面字串都載不到時，只能顯示語言中立的符號。
  root.replaceChildren(h('button', { class: 'fatal', onclick: () => location.reload() }, '⚠️ 🔄'));
});
