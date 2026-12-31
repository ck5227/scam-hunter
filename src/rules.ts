// 主線的計分規則：純函式，畫面和 scripts/sim-power.mjs 共用同一份。

/** 槌子集滿要幾格。全按「騙人的！」最多 6 格、全按「看起來正常」最多 4 格，都到不了。 */
export const POWER_FULL = 7;
/** 集滿時開場一擊的力道；沒集滿是 1 +（格數 ÷ 2）。 */
const BLOW_FULL = 5;

export interface Answer {
  kind: 'scam' | 'safe';
  ok: boolean;
}
/** 依序算槌子力量：判對加 1；把正常訊息當成騙人的扣 1，最低 0；把詐騙當成正常不加不扣。 */
export function powerOf(answers: Answer[]): number {
  return answers.reduce((n, { kind, ok }) => (ok ? n + 1 : kind === 'safe' ? Math.max(0, n - 1) : n), 0);
}
export const blowOf = (power: number): number => (power >= POWER_FULL ? BLOW_FULL : 1 + Math.floor(power / 2));
