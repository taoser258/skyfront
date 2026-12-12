/**
 * 噪声 / 缓冲仓库。
 *
 * 所有 AudioBuffer 在这里**只生成一次**并缓存复用：无论多少架飞机共享同一个
 * 白噪声 / 粉噪声 / 布朗噪声 / 机炮脉冲缓冲，都只占一份内存，运行期零分配。
 */

import { buildNoiseBuffer, expDecay, mulberry32, type NoiseKind } from './dsp';

export interface OneShotOptions {
  readonly loop?: boolean;
  readonly rate?: number;
  readonly when?: number;
  readonly offset?: number;
  readonly duration?: number;
}

export class NoiseBank {
  private readonly ctx: BaseAudioContext;
  private readonly cache = new Map<string, AudioBuffer>();

  constructor(ctx: BaseAudioContext) {
    this.ctx = ctx;
  }

  /** 取（或首次生成）一段循环噪声缓冲。 */
  noise(kind: NoiseKind, seconds = 2, seed = 0x9e3779b9): AudioBuffer {
    return this.get(kind + ':' + seconds + ':' + seed, () =>
      buildNoiseBuffer(seconds, this.ctx.sampleRate, kind, seed),
    );
  }

  /**
   * 带指数衰减包络的噪声爆裂（爆炸、加力爆音、舱盖撞击都用它起手）。
   * decayTau 越小越"脆"。
   */
  burst(seconds = 0.6, decayTau = 0.12, seed = 0x2545f491): AudioBuffer {
    return this.get('burst:' + seconds + ':' + decayTau + ':' + seed, () => {
      const data = buildNoiseBuffer(seconds, this.ctx.sampleRate, 'white', seed);
      const rand = mulberry32(seed ^ 0x5f356495);
      for (let i = 0; i < data.length; i++) {
        const t = i / this.ctx.sampleRate;
        // 每个样本乘一个略带随机抖动的指数衰减，避免每次爆炸一模一样
        data[i] *= expDecay(t, decayTau * (0.85 + rand() * 0.3));
      }
      return data;
    });
  }

  /** 低压"闷响"缓冲：布朗噪声 + 长衰减，做爆炸尾巴与加力低频体感。 */
  thump(seconds = 1.2, decayTau = 0.35, seed = 0x1b873593): AudioBuffer {
    return this.get('thump:' + seconds + ':' + decayTau + ':' + seed, () => {
      const data = buildNoiseBuffer(seconds, this.ctx.sampleRate, 'brown', seed);
      for (let i = 0; i < data.length; i++) {
        data[i] *= expDecay(i / this.ctx.sampleRate, decayTau);
      }
      return data;
    });
  }

  /**
   * 播一个**一次性**源节点。
   * AudioBufferSourceNode 天生只能播一次，所以源节点必须新建；
   * 能复用的（增益、滤波、空间链）都在外面复用，播放结束自动断开避免泄漏。
   */
  play(buffer: AudioBuffer, dest: AudioNode, opts: OneShotOptions = {}): AudioBufferSourceNode {
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = opts.loop ?? false;
    if (opts.rate !== undefined) src.playbackRate.value = opts.rate;
    src.connect(dest);
    src.onended = () => {
      try {
        src.disconnect();
      } catch {
        /* 已经断开 */
      }
    };
    const when = opts.when ?? 0;
    if (opts.duration !== undefined) src.start(when, opts.offset ?? 0, opts.duration);
    else src.start(when, opts.offset ?? 0);
    return src;
  }

  /** 常驻循环源（引擎噪声等长期存在的层用）。 */
  loop(buffer: AudioBuffer, dest: AudioNode, rate = 1): AudioBufferSourceNode {
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.playbackRate.value = rate;
    src.connect(dest);
    src.start(0);
    return src;
  }

  /** 已缓存的缓冲数量（调试用）。 */
  get size(): number {
    return this.cache.size;
  }

  private get(key: string, make: () => Float32Array<ArrayBuffer>): AudioBuffer {
    const hit = this.cache.get(key);
    if (hit) return hit;
    const data = make();
    const buffer = this.ctx.createBuffer(1, data.length, this.ctx.sampleRate);
    buffer.copyToChannel(data, 0);
    this.cache.set(key, buffer);
    return buffer;
  }
}
