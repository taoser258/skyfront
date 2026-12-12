/**
 * 纯数学 / DSP 工具。
 *
 * 本模块**不引用任何 Web Audio API**，全部是纯函数（显式传入的状态对象除外），
 * 所以可以直接在 Node 里单测（见 tests/audio/dsp.test.ts）。
 * 浏览器侧（Noise.ts）只负责把这里生成的 Float32Array 装进 AudioBuffer。
 */

// ---------------------------------------------------------------- 基础数值

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function clamp01(v: number): number {
  return clamp(v, 0, 1);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function invLerp(a: number, b: number, v: number): number {
  if (b === a) return 0;
  return clamp01((v - a) / (b - a));
}

/** 三次平滑插值：0→0、1→1，两端一阶导为 0。 */
export function smoothstep(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

/** 指数映射，把 0–1 线性量映射到 [lo,hi]（lo、hi 同号非零）。 */
export function expMap(t: number, lo: number, hi: number): number {
  const x = clamp01(t);
  if (lo === 0 || hi === 0 || lo * hi < 0) return lerp(lo, hi, x);
  return lo * Math.pow(hi / lo, x);
}

// ---------------------------------------------------------------- 分贝 / 增益

export function dbToGain(db: number): number {
  return Math.pow(10, db / 20);
}

export function gainToDb(gain: number): number {
  return 20 * Math.log10(Math.max(gain, 1e-6));
}

/** tanh 软削波：限幅器之后最后一道保险，避免数字爆音。 */
export function softClip(x: number): number {
  return Math.tanh(x);
}

// ---------------------------------------------------------------- 包络

/** 指数衰减 e^(-t/tau)。 */
export function expDecay(t: number, tau: number): number {
  if (t <= 0) return 0;
  return Math.exp(-t / Math.max(tau, 1e-6));
}

/**
 * attack（平滑升到 1）+ 指数衰减，峰值在 t = attack。
 * 返回瞬时包络值，测试见 dsp.test.ts。
 */
export function attackDecay(t: number, attack: number, decay: number): number {
  if (t <= 0) return 0;
  const a = Math.max(attack, 1e-9);
  if (t <= a) return smoothstep(t / a); // t = a 处平滑到 1，避免峰值缺口
  return expDecay(t - a, decay);
}

/** 指数扫频/扫幅：from·(to/from)^(t/duration)；异号或含 0 时退化为线性。 */
export function expRampValue(from: number, to: number, duration: number, t: number): number {
  const x = duration <= 0 ? 1 : clamp01(t / duration);
  if (from === 0 || to === 0 || from * to < 0) return lerp(from, to, x);
  return from * Math.pow(to / from, x);
}

/** 一阶低通平滑：每帧把参数推向目标，避免 zipper noise。 */
export function onePole(current: number, target: number, tau: number, dt: number): number {
  if (tau <= 0) return target;
  const k = 1 - Math.exp(-Math.max(dt, 0) / tau);
  return current + (target - current) * k;
}

// ---------------------------------------------------------------- PRNG / 噪声

/** 确定性 PRNG（32 位），保证噪声缓冲可复现、测试可断言。 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Paul Kellet 粉噪声滤波器状态（-3 dB/oct 近似）。 */
export interface PinkState {
  b0: number;
  b1: number;
  b2: number;
  b3: number;
  b4: number;
  b5: number;
  b6: number;
}

export function pinkState(): PinkState {
  return { b0: 0, b1: 0, b2: 0, b3: 0, b4: 0, b5: 0, b6: 0 };
}

/** 输入一个 [-1,1) 的白色样本，输出粉噪声样本。 */
export function pinkSample(s: PinkState, white: number): number {
  s.b0 = 0.99886 * s.b0 + white * 0.0555179;
  s.b1 = 0.99332 * s.b1 + white * 0.0750759;
  s.b2 = 0.969 * s.b2 + white * 0.153852;
  s.b3 = 0.8665 * s.b3 + white * 0.3104856;
  s.b4 = 0.55 * s.b4 + white * 0.5329522;
  s.b5 = -0.7616 * s.b5 - white * 0.016898;
  const out = s.b0 + s.b1 + s.b2 + s.b3 + s.b4 + s.b5 + s.b6 + white * 0.5362;
  s.b6 = white * 0.115926;
  return out;
}

/** 布朗（红）噪声状态：泄漏积分器。 */
export interface BrownState {
  last: number;
}

export function brownState(): BrownState {
  return { last: 0 };
}

export function brownSample(s: BrownState, white: number): number {
  s.last = (s.last + 0.02 * white) / 1.02;
  return s.last * 3.5;
}

export type NoiseKind = 'white' | 'pink' | 'brown';

/** 原地归一化到指定峰值，返回同一个数组（便于链式使用）。 */
export function normalizeInPlace(buf: Float32Array<ArrayBuffer>, peakTarget: number): Float32Array<ArrayBuffer> {
  let peak = 0;
  for (let i = 0; i < buf.length; i++) {
    const a = Math.abs(buf[i]);
    if (a > peak) peak = a;
  }
  if (peak < 1e-9) return buf;
  const k = peakTarget / peak;
  for (let i = 0; i < buf.length; i++) buf[i] *= k;
  return buf;
}

/** 生成一段可循环的噪声（white / pink / brown），峰值归一化到 0.98。 */
export function buildNoiseBuffer(
  seconds: number,
  sampleRate: number,
  kind: NoiseKind,
  seed = 0x9e3779b9,
): Float32Array<ArrayBuffer> {
  const n = Math.max(1, Math.round(seconds * sampleRate));
  const out = new Float32Array(n);
  const rand = mulberry32(seed);
  if (kind === 'white') {
    for (let i = 0; i < n; i++) out[i] = rand() * 2 - 1;
  } else if (kind === 'pink') {
    const s = pinkState();
    for (let i = 0; i < n; i++) out[i] = pinkSample(s, rand() * 2 - 1);
  } else {
    const s = brownState();
    for (let i = 0; i < n; i++) out[i] = brownSample(s, rand() * 2 - 1);
  }
  return normalizeInPlace(out, 0.98);
}
