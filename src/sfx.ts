// 小音效：用 WebAudio 即時合成，不載入任何音檔。遊戲不依賴聲音，可隨時靜音。

export type Sfx = 'tap' | 'ding' | 'boop' | 'pop' | 'grr' | 'boom' | 'win' | 'splat' | 'boing' | 'quack' | 'clang' | 'ring';

type Note = [freq: number, start: number, dur: number, type?: OscillatorType, slideTo?: number];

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
  splat: [[260, 0, 0.16, 'triangle', 70]],
  boing: [
    [180, 0, 0.14, 'triangle', 520],
    [520, 0.13, 0.2, 'triangle', 200],
  ],
  quack: [
    [520, 0, 0.1, 'sawtooth', 340],
    [500, 0.13, 0.12, 'sawtooth', 300],
  ],
  clang: [
    [196, 0, 0.35, 'sawtooth'],
    [294, 0.01, 0.35, 'sawtooth'],
    [392, 0.02, 0.4, 'sawtooth'],
  ],
  // 老電話：兩個音快速交替，像鈴錘在敲。
  ring: Array.from({ length: 8 }, (_, i): Note => [i % 2 ? 1320 : 1050, i * 0.045, 0.07]),
  win: [
    [523, 0, 0.12],
    [659, 0.11, 0.12],
    [784, 0.22, 0.12],
    [1047, 0.33, 0.3],
  ],
};

let ctx: AudioContext | null = null;
let muted = false;

/** 總音量：所有聲音都經過這裡，靜音時連已經排好的聲音也一起關掉。 */
let master: GainNode | null = null;
function output(ac: AudioContext): GainNode {
  if (!master) {
    master = ac.createGain();
    master.gain.value = muted ? 0 : 1;
    master.connect(ac.destination);
  }
  return master;
}
export function setMuted(value: boolean): void {
  muted = value;
  if (master) master.gain.value = value ? 0 : 1;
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
  src.connect(low).connect(gain).connect(output(ac));
  src.start(at);
}
/** pitch 是音高倍率：連擊越高，聲音越高。 */
export function sfx(name: Sfx, delayMs = 0, pitch = 1): void {
  if (muted) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    const t0 = ctx.currentTime + delayMs / 1000;
    if (name === 'boom' || name === 'splat' || name === 'ring') thud(ctx, t0);
    for (const [freq, start, dur, type = 'triangle', slideTo] of TUNES[name]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq * pitch, t0 + start);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo * pitch, t0 + start + dur);
      gain.gain.setValueAtTime(0.0001, t0 + start);
      gain.gain.exponentialRampToValueAtTime(type === 'sawtooth' ? 0.08 : 0.16, t0 + start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + start + dur);
      osc.connect(gain).connect(output(ctx));
      osc.start(t0 + start);
      osc.stop(t0 + start + dur + 0.02);
    }
  } catch {
    // 裝置不支援或被瀏覽器擋下：安靜地玩。
  }
}

// 頭目戰的背景節奏：八步一輪的低音，狂熱時加快。音量刻意很小。
const BASS = [110, 0, 110, 165, 147, 0, 131, 98];
const STEP_MS = { boss: 210, fever: 150 };
let playing: keyof typeof STEP_MS | null = null;
let beat = 0;
let beatTimer = 0;

function step(): void {
  const freq = BASS[beat++ % BASS.length];
  if (!freq || muted || !ctx || document.hidden) return;
  const at = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(0.07, at + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
  osc.connect(gain).connect(output(ctx));
  osc.start(at);
  osc.stop(at + 0.18);
}
/** 每次重繪都會呼叫；同一首繼續放，不重來。 */
export function music(want: keyof typeof STEP_MS | null): void {
  if (want === playing) return;
  window.clearInterval(beatTimer);
  if (!playing) beat = 0;
  playing = want;
  if (want) beatTimer = window.setInterval(step, STEP_MS[want]);
}
