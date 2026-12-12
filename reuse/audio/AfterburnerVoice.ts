/**
 * 加力燃烧室（afterburner）—— **单独一层**，和主引擎互不干扰。
 *
 * 组成：
 *   A. 接通瞬态（一次性）：一段布朗"闷响" + 白噪声"爆音"一起送进一个**向下扫频**的低通
 *      （138 Hz → 42 Hz，见 AB_IGNITION_SWEEP），配一个 6 ms 起音 / 1.1 s 衰减的包络。
 *      听感上就是"轰——"的一声闷响然后沉下去。
 *   B. 持续咆哮：布朗噪声 → 低通 → 增益（随 amount 上升），音色比主引擎更"厚"。
 *   C. 嘶裂 (crackle)：白噪声 → 带通 2.2 kHz，用 ~27 Hz 的正弦做振幅调制，像火焰喘气。
 *   D. 次低频推力：一个 28 Hz 正弦跟着 amount 起来，只有机内视角才明显听得见。
 *
 * 接通/断开都是 0.25 s 的淡入淡出，绝不会出现数字式的"啪"。
 * 瞬态用的滤波器和增益也是常驻的，接通时只调度参数 + 播两个一次性源节点。
 */

import { AB_IGNITION_SWEEP, afterburnerRoarGain, spoolRpm, targetRpm } from './Mappings';
import type { NoiseBank } from './Noise';
import type { AircraftState } from './types';

export interface AfterburnerOptions {
  readonly trim?: number;
  readonly seed?: number;
}

const RAMP_TAU = 0.25;
const ATTACK = 0.006;
const DECAY = 1.1;

export class AfterburnerVoice {
  private readonly ctx: BaseAudioContext;
  private readonly noise: NoiseBank;
  private readonly out: GainNode;
  private readonly roarSrc: AudioBufferSourceNode;
  private readonly roarFilter: BiquadFilterNode;
  private readonly roarGain: GainNode;
  private readonly crackleSrc: AudioBufferSourceNode;
  private readonly crackleFilter: BiquadFilterNode;
  private readonly crackleGain: GainNode;
  private readonly crackleLfo: OscillatorNode;
  private readonly crackleDepth: GainNode;
  private readonly thrustOsc: OscillatorNode;
  private readonly thrustGain: GainNode;
  private readonly ignitionInput: GainNode;
  private readonly ignitionFilter: BiquadFilterNode;
  private readonly ignitionGain: GainNode;

  private readonly trim: number;
  private readonly seed: number;
  private amountValue = 0;
  private engaged = false;
  private rpmValue = 0.2;
  private disposed = false;

  constructor(ctx: BaseAudioContext, dest: AudioNode, noise: NoiseBank, options: AfterburnerOptions = {}) {
    this.ctx = ctx;
    this.noise = noise;
    this.trim = options.trim ?? 1;
    this.seed = options.seed ?? 0x27d4eb2f;

    this.out = ctx.createGain();
    this.out.gain.value = 1;
    this.out.connect(dest);

    // B. 持续咆哮
    this.roarFilter = ctx.createBiquadFilter();
    this.roarFilter.type = 'lowpass';
    this.roarFilter.frequency.value = 260;
    this.roarFilter.Q.value = 0.9;
    this.roarGain = ctx.createGain();
    this.roarGain.gain.value = 0;
    this.roarFilter.connect(this.roarGain);
    this.roarGain.connect(this.out);
    this.roarSrc = noise.loop(noise.noise('brown', 3, this.seed), this.roarFilter);

    // C. 嘶裂：白噪声 → 带通 → 被 27 Hz LFO 调幅
    this.crackleFilter = ctx.createBiquadFilter();
    this.crackleFilter.type = 'bandpass';
    this.crackleFilter.frequency.value = 2200;
    this.crackleFilter.Q.value = 0.6;
    this.crackleGain = ctx.createGain();
    this.crackleGain.gain.value = 0;
    this.crackleFilter.connect(this.crackleGain);
    this.crackleGain.connect(this.out);
    this.crackleSrc = noise.loop(noise.noise('white', 2, this.seed ^ 0x1234567), this.crackleFilter);
    this.crackleLfo = ctx.createOscillator();
    this.crackleLfo.type = 'sine';
    this.crackleLfo.frequency.value = 27;
    this.crackleDepth = ctx.createGain();
    this.crackleDepth.gain.value = 0;
    this.crackleLfo.connect(this.crackleDepth);
    this.crackleDepth.connect(this.crackleGain.gain);
    this.crackleLfo.start();

    // D. 次低频推力
    this.thrustOsc = ctx.createOscillator();
    this.thrustOsc.type = 'sine';
    this.thrustOsc.frequency.value = 28;
    this.thrustGain = ctx.createGain();
    this.thrustGain.gain.value = 0;
    this.thrustOsc.connect(this.thrustGain);
    this.thrustGain.connect(this.out);
    this.thrustOsc.start();

    // A. 接通瞬态链（常驻，只在点火时调度）
    this.ignitionInput = ctx.createGain();
    this.ignitionFilter = ctx.createBiquadFilter();
    this.ignitionFilter.type = 'lowpass';
    this.ignitionFilter.frequency.value = AB_IGNITION_SWEEP[0];
    this.ignitionFilter.Q.value = 1.4;
    this.ignitionGain = ctx.createGain();
    this.ignitionGain.gain.value = 0;
    this.ignitionInput.connect(this.ignitionFilter);
    this.ignitionFilter.connect(this.ignitionGain);
    this.ignitionGain.connect(this.out);
  }

  /** 加力接通程度 0–1（含淡入淡出），AudioSystem 拿它填 AudioStatus。 */
  get amount(): number {
    return this.amountValue;
  }

  get isEngaged(): boolean {
    return this.engaged;
  }

  update(dt: number, state: AircraftState, damping: number): void {
    if (this.disposed) return;
    const t = this.ctx.currentTime;

    // 0 → 1 的跳变触发点火瞬态
    if (state.afterburner && !this.engaged) this.ignite(t);
    this.engaged = state.afterburner;

    // 加力时转速顶到 100%，松开后自己慢慢退回来
    this.rpmValue = spoolRpm(this.rpmValue, targetRpm(state.throttle, state.afterburner), dt);
    const amount = (this.amountValue = this.approach(this.amountValue, state.afterburner ? 1 : 0, dt));

    const rpm = this.rpmValue;
    // 咆哮：量随 amount 上升，并随转速（喷流速度）向上开一点低通
    this.roarFilter.frequency.setTargetAtTime(260 + 220 * amount + 60 * rpm, t, 0.2);
    this.roarGain.gain.setTargetAtTime(afterburnerRoarGain(amount) * damping * this.trim, t, 0.15);
    // 嘶裂：加力一接通就明显，断开会先消失
    this.crackleGain.gain.setTargetAtTime(0.16 * amount * damping * this.trim, t, 0.15);
    this.crackleDepth.gain.setTargetAtTime(0.09 * amount * damping * this.trim, t, 0.2);
    this.crackleLfo.frequency.setTargetAtTime(22 + 9 * amount, t, 0.3);
    // 次低频
    this.thrustOsc.frequency.setTargetAtTime(26 + 8 * amount, t, 0.2);
    this.thrustGain.gain.setTargetAtTime(0.22 * amount * amount * this.trim, t, 0.2);
  }

  /** 接通点火瞬态：闷响 + 爆音 → 向下扫频低通。 */
  ignite(when = this.ctx.currentTime + 0.005): void {
    if (this.disposed) return;
    const f = this.ignitionFilter.frequency;
    const [from, to] = AB_IGNITION_SWEEP;
    f.cancelScheduledValues(when);
    f.setValueAtTime(from, when);
    f.exponentialRampToValueAtTime(to, when + 0.55);

    const g = this.ignitionGain.gain;
    g.cancelScheduledValues(when);
    g.setValueAtTime(0.0001, when);
    g.linearRampToValueAtTime(1, when + ATTACK);
    g.exponentialRampToValueAtTime(0.0001, when + DECAY);

    this.noise.play(this.noise.thump(1.4, 0.32, this.seed), this.ignitionInput, { when });
    this.noise.play(this.noise.burst(0.35, 0.05, this.seed ^ 0x9e3779b9), this.ignitionInput, { when });
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    try {
      this.roarSrc.stop();
      this.crackleSrc.stop();
      this.crackleLfo.stop();
      this.thrustOsc.stop();
    } catch {
      /* 已经停了 */
    }
    for (const node of [
      this.roarSrc,
      this.roarFilter,
      this.roarGain,
      this.crackleSrc,
      this.crackleFilter,
      this.crackleGain,
      this.crackleLfo,
      this.crackleDepth,
      this.thrustOsc,
      this.thrustGain,
      this.ignitionInput,
      this.ignitionFilter,
      this.ignitionGain,
      this.out,
    ]) {
      node.disconnect();
    }
  }

  /** 一阶趋近（对称的淡入淡出，这里不走 spool 的非对称）。 */
  private approach(current: number, target: number, dt: number): number {
    const k = 1 - Math.exp(-dt / RAMP_TAU);
    return current + (target - current) * k;
  }
}
