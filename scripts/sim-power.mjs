// 模擬槌子力量：三種玩法各打 N 局，列出集滿的比例。用法：node scripts/sim-power.mjs [局數]
// 規則直接用遊戲的 src/rules.ts（需要 Node 22.18 以上，能直接讀 .ts）。
import { POWER_FULL, blowOf, powerOf } from '../src/rules.ts';

const N = Number(process.argv[2] ?? 1000);
const DECK = [...Array(6).fill('scam'), ...Array(4).fill('safe')]; // 跟 main.ts 的 DECK_SCAM、DECK_SAFE 一致
const shuffled = (a) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};
const styles = {
  '全按「騙人的！」': (deck) => deck.map((kind) => ({ kind, ok: kind === 'scam' })),
  '全按「看起來正常」': (deck) => deck.map((kind) => ({ kind, ok: kind === 'safe' })),
  '每張八成答對': (deck) => deck.map((kind) => ({ kind, ok: Math.random() < 0.8 })),
  '剛好答對 8 張': (deck) => {
    const wrong = new Set(shuffled(deck.map((_, i) => i)).slice(0, 2));
    return deck.map((kind, i) => ({ kind, ok: !wrong.has(i) }));
  },
};
console.log(`集滿 = ${POWER_FULL} 格，每種玩法 ${N} 局`);
for (const [name, play] of Object.entries(styles)) {
  // 看整局過程中有沒有集滿過，不只看最後。
  let ever = 0, end = 0, sum = 0, blow = 0, top = 0;
  for (let g = 0; g < N; g++) {
    const a = play(shuffled(DECK));
    const steps = a.map((_, i) => powerOf(a.slice(0, i + 1)));
    const last = steps.at(-1);
    ever += steps.some((p) => p >= POWER_FULL);
    end += last >= POWER_FULL;
    top = Math.max(top, ...steps);
    sum += last;
    blow += blowOf(last);
  }
  console.log(`${name}：集滿 ${((end / N) * 100).toFixed(1)}%（途中集滿過 ${((ever / N) * 100).toFixed(1)}%），最高 ${top} 格，平均 ${(sum / N).toFixed(1)} 格，開場平均 -${(blow / N).toFixed(1)}`);
}
