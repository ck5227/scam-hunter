import './style.css';
import { h, cx, type Child } from './dom';
import {
  LANGS,
  detectLang,
  loadLang,
  loadSave,
  sprite,
  writeSave,
  type Case,
  type Content,
  type Lang,
  type Persona,
  type Reply,
  type UiStrings,
} from './data';
import { setMuted, sfx } from './sfx';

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
const SEEK_COVERS = ['📦', '🧺', '🌳', '🛢️'];
const SEEK_JUNK = ['🐦', '📰', '🧦'];
/** 「整他」可以丟的東西；名稱在 content/ui 的 payback.items。 */
const PAYBACK_ITEMS = ['🧶', '🐟', '💦'];

// ---------- 狀態 ----------
type Screen = 'title' | 'hub' | 'intro' | 'spot' | 'plan' | 'disguise' | 'bait' | 'payback' | 'seek' | 'bust' | 'card';
/** 找完破綻後怎麼對付騙子：鬧他（反釣）、直接抓、整他。三條路都會結案。 */
type Mode = 'bait' | 'catch' | 'payback';
type Say =
  | { kind: 'prompt' }
  | { kind: 'miss'; n: number }
  | { kind: 'tell'; tellId: string }
  | { kind: 'hint' }
  | { kind: 'all' };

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
/** 從地圖直接看結案卡時使用。 */
let viewCaseId: string | null = null;
let toast: string | null = null;
let toastTimer = 0;
let missCount = 0;
/** 「整他」裡讓騙子換洞的計時器；每次重繪都先清掉。 */
let moveTimer = 0;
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
const zoneOpen = (z: string): boolean => {
  const i = ZONE_ORDER.indexOf(z);
  return i === 0 || (i > 0 && zoneDone(ZONE_ORDER[i - 1]));
};
const currentZone = (): string => (zone ??= nextOpenCase()?.zone ?? ZONE_ORDER[ZONE_ORDER.length - 1]);
const caseById = (id: string): Case => content.cases.find((c) => c.id === id)!;
const isDone = (id: string): boolean => !!save.cases[id];
const doneCount = (): number => allCases().filter((c) => isDone(c.id)).length;
const totalStars = (): number => allCases().reduce((n, c) => n + (save.cases[c.id]?.stars ?? 0), 0);
const totalMinutes = (): number => allCases().reduce((n, c) => n + (save.cases[c.id]?.minutes ?? 0), 0);
const nextOpenCase = (): Case | undefined => allCases().find((c) => !isDone(c.id));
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
    render();
  }, 2200);
  render();
}
async function setLang(next: Lang): Promise<void> {
  const loaded = await loadLang(next);
  lang = next;
  content = loaded.content;
  ui = loaded.ui;
  save.lang = next;
  writeSave(save);
  document.documentElement.lang = next;
  document.title = t('app.title');
  render();
}
function startCase(id: string): void {
  viewCaseId = null;
  zone = caseById(id).zone;
  run = {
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
    seekSpot: Math.floor(Math.random() * SEEK_COVERS.length),
    seekWrong: 0,
    seekMiss: null,
    seekJunk: 0,
    bustFrame: 0,
  };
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
function titleScreen(): Child {
  return [
    topbar('', false),
    h(
      'main',
      { class: 'screen title' },
      h('img', { class: 'banner', src: sprite('bg_title'), alt: '' }),
      h('h2', { class: 'logo bounce' }, t('app.title')),
      h('p', { class: 'tagline' }, t('app.tagline')),
      // 玩過的人不用再看一次玩法，把位置讓給成績和「繼續玩」。
      doneCount() === 0 && h('ol', { class: 'pitch' }, tList('title.pitch').map((s) => h('li', null, s))),
      doneCount() > 0 &&
        h(
          'p',
          { class: 'title-stats' },
          h('span', { class: 'rank' }, rankName()),
          t('title.stats', { n: totalMinutes(), stars: totalStars() }),
        ),
      h(
        'button',
        {
          class: 'btn-primary glow',
          onclick: () => {
            const next = doneCount() > 0 ? nextOpenCase() : undefined;
            if (next) startCase(next.id);
            else go('hub');
          },
        },
        doneCount() > 0 && nextOpenCase() ? t('app.resume') : t('app.start'),
      ),
      doneCount() > 0 && h('button', { class: 'btn-secondary', onclick: () => go('hub') }, t('app.home')),
      safety(t('title.notice')),
    ),
  ];
}

// ---------- 畫面：案件地圖 ----------
function hubScreen(): Child {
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
            zoneDone(z) && h('span', { class: 'zone-check', 'aria-hidden': 'true' }, '✓'),
          );
        }),
      ),
      h(
        'div',
        { class: 'scoreboard' },
        img('hero_face_smirk', '', 'face'),
        h(
          'div',
          null,
          h('strong', { class: 'rank' }, rankName()),
          h('span', null, t('hub.score', { stars: totalStars(), max: allCases().length * 3, n: totalMinutes() })),
        ),
      ),
      h('h2', { class: 'section-title' }, t('hub.cases', { n: ZONE_ORDER.indexOf(here) + 1, zone: t(`zones.${here}`) })),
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
                  { class: finished ? 'btn-secondary' : 'btn-primary glow', onclick: () => startCase(c.id) },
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
  if (!done) {
    moveTimer = window.setTimeout(
      () => {
        r.hole = otherThan(r.hole, PAYBACK_HOLES);
        r.lastHit = null;
        r.missed = false;
        render();
      },
      POP_MS[Math.min(POP_MS.length - 1, Math.floor(r.hits / 2))],
    );
  }
  return [
    topbar(c.villain.alias),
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
        ? h('div', { class: 'target' }, img('raccoon_mood_5', t('alt.raccoon'), 'raccoon-big ouch'))
        : h(
            'div',
            { class: 'holes' },
            Array.from({ length: PAYBACK_HOLES }, (_, i) =>
              h(
                'button',
                {
                  class: cx('hole', i === r.hole && 'up', i === r.lastHit && 'smacked'),
                  'aria-label': i === r.hole ? t('alt.raccoon') : t('payback.empty'),
                  onclick: () => tap(i),
                },
                i === r.hole && img(`raccoon_mood_${mood}`, '', 'popper'),
                i === r.lastHit && h('span', { class: 'splat', 'aria-hidden': 'true' }, PAYBACK_ITEMS[r.lastItem], '💥'),
                keyHint(i + 1),
              ),
            ),
          ),
      h('p', { class: 'bubble ouch-line', 'aria-live': 'polite' }, line),
      r.hits > 0 && h('p', { class: cx('tip-chip', r.lastHit !== null && 'fresh'), 'aria-live': 'polite' }, t('payback.tip', { text: c.tells[(r.hits - 1) % c.tells.length].label })),
      done && h('button', { class: 'btn-primary glow', onclick: () => go('bust') }, t('bait.toBust')),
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
      r.seekSpot = otherThan(i, SEEK_COVERS.length);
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
        ? h('div', { class: 'target' }, img('raccoon_mood_5', t('alt.raccoon'), 'raccoon-big ouch'))
        : h(
            'div',
            { class: 'hides' },
            SEEK_COVERS.map((cover, i) =>
              h(
                'button',
                { class: cx('hole', 'hide-spot', i === r.seekMiss && 'empty'), 'aria-label': places[i], onclick: () => tap(i) },
                i === r.seekSpot && h('span', { class: `peek-clip peek-${Math.min(2, r.seekFound)}` }, img('raccoon_mood_2', '', 'peeker')),
                h('span', { class: 'cover', 'aria-hidden': 'true' }, cover),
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

// ---------- 重繪 ----------
function render(): void {
  window.clearTimeout(moveTimer);
  let view: Child;
  const c = run ? caseById(run.caseId) : null;
  if (screen === 'title') view = titleScreen();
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

  root.replaceChildren(h('div', { class: `app screen-${screen}` }, view, toast && h('div', { class: 'toast', role: 'status' }, toast)));
}

// 電腦鍵盤：數字鍵選第幾個選項，Enter 按主要按鈕。手機不受影響。
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (/^[1-9]$/.test(e.key)) {
    const options = root.querySelectorAll<HTMLButtonElement>('.reply, .seg, .plan-option, .hole');
    options[Number(e.key) - 1]?.click();
  } else if (e.key === 'Enter' && !(document.activeElement instanceof HTMLButtonElement)) {
    const primary = [...root.querySelectorAll<HTMLButtonElement>('main .btn-primary:not(:disabled)')].pop();
    if (primary) {
      e.preventDefault();
      primary.click();
    }
  }
});

setLang(lang).catch(() => {
  // 連介面字串都載不到時，只能顯示語言中立的符號。
  root.replaceChildren(h('p', { class: 'fatal' }, '⚠️'));
});
