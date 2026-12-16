// 手把支援（Steam Deck、Xbox 類手把）：十字鍵或左搖桿移動焦點，A 確定，B 回地圖。
// 沒接手把時什麼都不做。畫面是整頁重繪，所以每次重繪後要把焦點找回來。

const DEAD_ZONE = 0.6;
let active = false;
/** 正在用 Tab 鍵操作。 */
let tabbing = false;
let timer = 0;
let before: Record<string, boolean> = {};

const buttons = (): HTMLElement[] =>
  [...document.querySelectorAll<HTMLElement>('#app button:not(:disabled), #app summary, #app a')].filter((b) => b.getClientRects().length > 0);

function focus(el: HTMLElement | undefined): void {
  el?.focus({ preventScroll: true });
  el?.scrollIntoView({ block: 'nearest' });
}
/** 畫面上最該先選的按鈕。 */
function first(): HTMLElement | undefined {
  const list = buttons();
  return list.find((b) => b.matches('main .btn-primary, .judge, .hole, .reply, .seg, .plan-option')) ?? list[0];
}
function move(dx: number, dy: number): void {
  const from = document.activeElement;
  if (!(from instanceof HTMLElement) || !buttons().includes(from)) return focus(first());
  const a = from.getBoundingClientRect();
  let best: HTMLElement | undefined;
  let bestScore = Infinity;
  for (const b of buttons()) {
    if (b === from) continue;
    const r = b.getBoundingClientRect();
    const x = r.left + r.width / 2 - (a.left + a.width / 2);
    const y = r.top + r.height / 2 - (a.top + a.height / 2);
    const ahead = x * dx + y * dy;
    if (ahead <= 4) continue;
    const score = ahead + 2.5 * Math.abs(x * dy + y * dx);
    if (score < bestScore) [best, bestScore] = [b, score];
  }
  focus(best);
}
function poll(onBack: () => void): void {
  if (document.hidden) return;
  const pad = [...navigator.getGamepads()].find((p) => p?.connected);
  if (!pad) return;
  const [x = 0, y = 0] = pad.axes;
  const now: Record<string, boolean> = {
    up: !!pad.buttons[12]?.pressed || y < -DEAD_ZONE,
    down: !!pad.buttons[13]?.pressed || y > DEAD_ZONE,
    left: !!pad.buttons[14]?.pressed || x < -DEAD_ZONE,
    right: !!pad.buttons[15]?.pressed || x > DEAD_ZONE,
    ok: !!pad.buttons[0]?.pressed,
    back: !!pad.buttons[1]?.pressed,
  };
  const hit = Object.keys(now).find((k) => now[k] && !before[k]);
  before = now;
  if (!hit) return;
  active = true;
  if (hit === 'up') move(0, -1);
  else if (hit === 'down') move(0, 1);
  else if (hit === 'left') move(-1, 0);
  else if (hit === 'right') move(1, 0);
  else if (hit === 'back') onBack();
  else {
    const el = document.activeElement;
    if (el instanceof HTMLElement && buttons().includes(el)) el.click();
    else focus(first());
  }
}
export function startPad(onBack: () => void): void {
  window.addEventListener('gamepadconnected', () => {
    if (!timer) timer = window.setInterval(() => poll(onBack), 33);
  });
  window.addEventListener('gamepaddisconnected', () => {
    if ([...navigator.getGamepads()].some((p) => p?.connected)) return;
    window.clearInterval(timer);
    timer = 0;
    before = {};
    active = false;
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') tabbing = true;
  });
  window.addEventListener('pointerdown', () => (active = tabbing = false));
}
/** 重繪前記下焦點；重繪後呼叫回傳的函式找回來。只在用手把或 Tab 鍵時動作。 */
export function keepFocus(): () => void {
  const el = document.activeElement;
  if (!active && !(tabbing && el instanceof HTMLElement && buttons().includes(el))) return () => {};
  const kind = el instanceof HTMLElement ? el.classList[0] : undefined;
  const same = (): HTMLElement[] => (kind ? [...document.querySelectorAll<HTMLElement>(`#app .${kind}`)] : []);
  const at = same().indexOf(el as HTMLElement);
  return () => focus((at >= 0 ? same()[at] : undefined) ?? first());
}
