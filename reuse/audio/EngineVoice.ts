/**
 * 涡扇发动机（一层连续声，整机只建一次，之后每帧只改 AudioParam）。
 *
 * 四个组分叠加：
 *   1. 低频轰鸣 (rumble)：循环布朗噪声 → 低通(42–106 Hz) —— 喷流的"肉感"
 *   2. 压气机宽带噪声：循环白噪声 → 带通(900–3500 Hz) —— 进气道的"沙沙"
 *   3. 涡轮啸叫 (whine)：3 个锯齿波（1 / 1.53 / 2.07 倍频）→ 低通 —— 高压涡轮的高频尖啸
 *   4. 次低频体感 (sub)：一个正弦 34–90 Hz，加力时更强 —— 靠胸口感受的那部分
 *
 * 转速不会瞬间跟随油门：spoolRpm() 给了 2.4 s 上 / 1.5 s 下的滞后（真实涡扇的性格）。
 * 所有平滑都用 setTargetAtTime，避免参数跳变产生"喀哒"声。
 */

import {
  SEA_LEVEL_DENSITY,
  WHINE_PARTIALS,
  airDensity,
  buffetDepth,
  cabinDensityGain,
  compressorBandHz,
  compressorNoiseGain,
  rumbleGain,
  rumbleHz,
  spoolRpm,
  subGain,
  subOscHz,
  targetRpm,
  turbineWhineHz,
  whineGain,
  whinePartialGains,
} from './Mappings';
import { clamp } from './dsp';
import type { NoiseBank } from './Noise';
import type { AircraftState } from './types';

export interface EngineVoiceOptions {
  /** full = 玩家机（含次低频）；lite = 外部机（省两个振荡器） */
  readonly detail?: 'full' | 'lite';
  /** 整体音量系数（外部机可以调低一点） */
  readonly trim?: number;
  /** 噪声种子，让每架飞机的声音不完全一样 */
  readonly seed?: number;
}

export interface EngineMix {
  /** 座舱衰减 0–1（1 = 机外满音量，0.35 = 舱内） */
  readonly damping: number;
  /** 机内时压气机噪声更明显（座舱隔掉了低频，听到的更多是中高频） */
  readonly insideFactor?: number;
}

const SMOOTH_FAST = 0.05;
const SMOOTH_SLOW = 0.12;

export class EngineVoice {
  private readonly ctx: BaseAudioContext;
  private readonly out: GainNode;
  private readonly detail: 'full' | 'lite';
  private readonly trim: number;
  private readonly whineOsc: OscillatorNode[] = [];
  private readonly whineGain: GainNode[] = [];
  private readonly compressorSrc: AudioBufferSourceNode;
  private readonly compressorFilter: BiquadFilterNode;
  private readonly compressorGain: GainNode;
  private readonly rumbleSrc: AudioBufferSourceNode;
  private readonly rumbleFilter: BiquadFilterNode;
  private readonly rumbleGain: GainNode;
  private readonly subOsc: OscillatorNode | null;
  private readonly subAmp: GainNode | null;

  private rpmValue: number;
  private buffetPhase = 0;
  private level = 1;
  private doppler = 1;
  private disposed = false;

  constructor(ctx: BaseAudioContext, dest: AudioNode, noise: NoiseBank, options: EngineVoiceOptions = {}) {
    this.ctx = ctx;
    this.detail = options.detail ?? 'full';
    this.trim = options.trim ?? 1;
    const seed = options.seed ?? 0x51ed270b;

    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.out.connect(dest);

    // 1. 低频轰鸣
    this.rumbleFilter = ctx.createBiquadFilter();
    this.rumbleFilter.type = 'lowpass';
    this.rumbleFilter.frequency.value = rumbleHz(0.2);
    this.rumbleFilter.Q.value = 1.1;
    this.rumbleGain = ctx.createGain();
    this.rumbleGain.gain.value = 0;
    this.rumbleFilter.connect(this.rumbleGain);
    this.rumbleGain.connect(this.out);
    this.rumbleSrc = noise.loop(noise.noise('brown', 3, seed), this.rumbleFilter);

    // 2. 压气机宽带噪声
    this.compressorFilter = ctx.createBiquadFilter();
    this.compressorFilter.type = 'bandpass';
    this.compressorFilter.frequency.value = compressorBandHz(0.2);
    this.compressorFilter.Q.value = 0.7;
    this.compressorGain = ctx.createGain();
    this.compressorGain.gain.value = 0;
    this.compressorFilter.connect(this.compressorGain);
    this.compressorGain.connect(this.out);
    this.compressorSrc = noise.loop(noise.noise('white', 2, seed ^ 0x7f4a7c15), this.compressorFilter);

    // 3. 涡轮啸叫：三个谐波共用一个低通（防止叠加后刺耳）
    const whineTone = ctx.createBiquadFilter();
    whineTone.type = 'lowpass';
    whineTone.frequency.value = 5200;
    whineTone.Q.value = 0.4;
    whineTone.connect(this.out);
    const partialCount = this.detail === 'full' ? WHINE_PARTIALS.length : 1;
    for (let i = 0; i < partialCount; i++) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = turbineWhineHz(0.2) * WHINE_PARTIALS[i];
      const gain = ctx.createGain();
      gain.gain.value = 0;
      osc.connect(gain);
      gain.connect(whineTone);
      osc.start();
      this.whineOsc.push(osc);
      this.whineGain.push(gain);
    }

    // 4. 次低频体感（只有玩家机建）
    if (this.detail === 'full') {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = subOscHz(0.2);
      const amp = ctx.createGain();
      amp.gain.value = 0;
      osc.connect(amp);
      amp.connect(this.out);
      osc.start();
      this.subOsc = osc;
      this.subAmp = amp;
    } else {
      this.subOsc = null;
      this.subAmp = null;
    }

    this.rpmValue = targetRpm(0, false);
  }

  get rpm(): number {
    return this.rpmValue;
  }

  /** 每帧调用；dt 秒。 */
  update(dt: number, state: AircraftState, mix: EngineMix): void {
    if (this.disposed) return;
    const t = this.ctx.currentTime;
    this.rpmValue = spoolRpm(this.rpmValue, targetRpm(state.throttle, state.afterburner), dt);
    const rpm = this.rpmValue;

    const whineHz = turbineWhineHz(rpm) * this.doppler;
    const partialGains = whinePartialGains(rpm);
    const whineAmp = whineGain(rpm) * this.trim;
    for (let i = 0; i < this.whineOsc.length; i++) {
      this.whineOsc[i].frequency.setTargetAtTime(whineHz * WHINE_PARTIALS[i], t, SMOOTH_FAST);
      this.whineGain[i].gain.setTargetAtTime(partialGains[i] * whineAmp, t, SMOOTH_SLOW);
    }

    this.compressorFilter.frequency.setTargetAtTime(compressorBandHz(rpm), t, SMOOTH_SLOW);
    this.compressorGain.gain.setTargetAtTime(
      compressorNoiseGain(rpm, SEA_LEVEL_DENSITY) * this.trim,
      t,
      SMOOTH_SLOW,
    );

    this.rumbleFilter.frequency.setTargetAtTime(rumbleHz(rpm), t, SMOOTH_SLOW);
    this.rumbleGain.gain.setTargetAtTime(rumbleGain(rpm) * this.trim, t, SMOOTH_SLOW);

    if (this.subOsc && this.subAmp) {
      this.subOsc.frequency.setTargetAtTime(subOscHz(rpm), t, SMOOTH_SLOW);
      this.subAmp.gain.setTargetAtTime(subGain(rpm, state.afterburner) * this.trim, t, SMOOTH_SLOW);
    }

    // 海拔 → 空气稀薄 → 整机变安静（座舱内也能感觉到"空气少了"）
    const densityGain = cabinDensityGain(airDensity(state.altitude));
    // 失速 / 大过载的机体抖振：7–14 Hz 的振幅调制
    const buffet = buffetDepth(state.stall, state.gLoad);
    this.buffetPhase += dt * (6 + 10 * buffet);
    const buffetMod = buffet > 0 ? 1 - buffet * (0.55 + 0.45 * Math.sin(this.buffetPhase * Math.PI * 2)) : 1;

    this.level = mix.damping * densityGain * buffetMod;
    this.out.gain.setTargetAtTime(this.level, t, SMOOTH_SLOW);
  }

  /** 静音（例如玩家机不存在时）但保留节点。 */
  /**
   * 外部机的多普勒倍率（1 = 不变调）。低空近距离飞掠时这会让「尼欧」声非常明显。
   * 只对连续层整体变调：噪声源变速 + 啸叫基频乘系数。
   */
  setDoppler(rate: number): void {
    const next = clamp(rate, 0.5, 2.2);
    if (Math.abs(next - this.doppler) < 0.002) return;
    this.doppler = next;
    const t = this.ctx.currentTime;
    this.rumbleSrc.playbackRate.setTargetAtTime(next, t, 0.05);
    this.compressorSrc.playbackRate.setTargetAtTime(next, t, 0.05);
  }

  setEnabled(on: boolean): void {
    if (this.disposed) return;
    this.out.gain.setTargetAtTime(on ? this.level : 0, this.ctx.currentTime, SMOOTH_SLOW);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const osc of this.whineOsc) {
      try {
        osc.stop();
      } catch {
        /* 已经停了 */
      }
      osc.disconnect();
    }
    try {
      this.rumbleSrc.stop();
      this.compressorSrc.stop();
      this.subOsc?.stop();
    } catch {
      /* 已经停了 */
    }
    this.rumbleSrc.disconnect();
    this.compressorSrc.disconnect();
    this.subOsc?.disconnect();
    this.rumbleFilter.disconnect();
    this.compressorFilter.disconnect();
    this.subAmp?.disconnect();
    this.out.disconnect();
  }
}
