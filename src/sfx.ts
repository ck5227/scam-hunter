// 小音效：用 WebAudio 即時合成，不載入任何音檔。遊戲不依賴聲音，可隨時靜音。

export type Sfx = 'tap' | 'ding' | 'boop' | 'pop' | 'grr' | 'boom' | 'win';

type Note = [freq: number, start: number, dur: number, type?: OscillatorType];

const TUNES: Record<Sfx, Note[]> = {
  tap: [[520, 0, 0.06]],
  ding: [
    [880, 0, 0.1],
    [1320, 0.09, 0.18],
  ],
  boop: [[300, 0, 0.12]],
  pop: [
    [440, 0, 0.07],
    [660, 0.06, 0.09],
  ],
  grr: [
    [150, 0, 0.12, 'sawtooth'],
    [120, 0.1, 0.16, 'sawtooth'],
  ],
  boom: [
    [220, 0, 0.1, 'sawtooth'],
    [160, 0.09, 0.12, 'sawtooth'],
    [90, 0.2, 0.35, 'sawtooth'],
  ],
  win: [
    [523, 0, 0.12],
    [659, 0.11, 0.12],
    [784, 0.22, 0.12],
    [1047, 0.33, 0.3],
  ],
};

let ctx: AudioContext | null = null;
let muted = false;

export function setMuted(value: boolean): void {
  muted = value;
}

/** 重擊的悶響：一小段快速衰減的雜訊。 */
function thud(ac: AudioContext, at: number): void {
  const len = Math.floor(ac.sampleRate * 0.14);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  const src = ac.createBufferSource();
  const low = ac.createBiquadFilter();
  const gain = ac.createGain();
  src.buffer = buf;
  low.type = 'lowpass';
  low.frequency.value = 900;
  gain.gain.value = 0.3;
  src.connect(low).connect(gain).connect(ac.destination);
  src.start(at);
}
/** pitch 是音高倍率：連擊越高，聲音越高。 */
export function sfx(name: Sfx, delayMs = 0, pitch = 1): void {
  if (muted) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    const t0 = ctx.currentTime + delayMs / 1000;
    if (name === 'boom') thud(ctx, t0);
    for (const [freq, start, dur, type = 'triangle'] of TUNES[name]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq * pitch;
      gain.gain.setValueAtTime(0.0001, t0 + start);
      gain.gain.exponentialRampToValueAtTime(type === 'sawtooth' ? 0.08 : 0.16, t0 + start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + start + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0 + start);
      osc.stop(t0 + start + dur + 0.02);
    }
  } catch {
    // 裝置不支援或被瀏覽器擋下：安靜地玩。
  }
}
