/**
 * 环境层（ambience 总线）：气流噪声 + 高速哨音 + 地面滑跑隆隆。
 *
 * - **气流**：循环粉噪声 → 低通，截止随风噪一起上移（500 → 3100 Hz）。
 *   马赫数越高，高频越多，听感从"呼呼"变成"嘶嘶"。
 * - **哨音**：白噪声 → 高 Q 带通 1.2 kHz，只在 M0.75 以上慢慢冒出来，
 *   模拟风挡/翼尖的哨声（0.5 马赫以下完全听不到）。
 * - **地面**：循环布朗噪声 → 低通 110 Hz，压气机轰鸣之外轮子/地面反射的另一种低频。
 *
 * 全部幅度按大气密度折算：高空空气稀薄，风声本来就小。
 */

import { airDensity, windCutoffHz, windGain } from './Mappings';
import type { NoiseBank } from './Noise';
import type { AircraftState } from './types';

export class WindVoice {
  private readonly ctx: BaseAudioContext;
  private readonly out: GainNode;
  private readonly windSrc: AudioBufferSourceNode;
  private readonly windFilter: BiquadFilterNode;
  private readonly windGain: GainNode;
  private readonly whistleSrc: AudioBufferSourceNode;
  private readonly whistleFilter: BiquadFilterNode;
  private readonly whistleGain: GainNode;
  private readonly groundSrc: AudioBufferSourceNode;
  private readonly groundFilter: BiquadFilterNode;
  private readonly groundGain: GainNode;
  private disposed = false;

  constructor(ctx: BaseAudioContext, dest: AudioNode, noise: NoiseBank, seed = 0x2f9f1b3d) {
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = 1;
    this.out.connect(dest);

    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'lowpass';
    this.windFilter.frequency.value = 500;
    this.windFilter.Q.value = 0.4;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.out);
    this.windSrc = noise.loop(noise.noise('pink', 4, seed), this.windFilter);

    this.whistleFilter = ctx.createBiquadFilter();
    this.whistleFilter.type = 'bandpass';
    this.whistleFilter.frequency.value = 1200;
    this.whistleFilter.Q.value = 4.5;
    this.whistleGain = ctx.createGain();
    this.whistleGain.gain.value = 0;
    this.whistleFilter.connect(this.whistleGain);
    this.whistleGain.connect(this.out);
    this.whistleSrc = noise.loop(noise.noise('white', 2, seed ^ 0x51ed270b), this.whistleFilter);

    this.groundFilter = ctx.createBiquadFilter();
    this.groundFilter.type = 'lowpass';
    this.groundFilter.frequency.value = 110;
    this.groundFilter.Q.value = 0.9;
    this.groundGain = ctx.createGain();
    this.groundGain.gain.value = 0;
    this.groundFilter.connect(this.groundGain);
    this.groundGain.connect(this.out);
    this.groundSrc = noise.loop(noise.noise('brown', 3, seed ^ 0x1b873593), this.groundFilter);
  }

  update(state: AircraftState, damping: number): void {
    if (this.disposed) return;
    const t = this.ctx.currentTime;
    const density = airDensity(state.altitude);
    const mach = Math.max(0, state.mach);

    const flow = windGain(mach, density) * damping;
    this.windFilter.frequency.setTargetAtTime(windCutoffHz(mach), t, 0.12);
    this.windGain.gain.setTargetAtTime(flow * 0.55, t, 0.1);

    // 哨音：M0.75 起线性出现，到 M1.6 满
    const whistle = mach <= 0.75 ? 0 : Math.min(1, (mach - 0.75) / 0.85);
    this.whistleFilter.frequency.setTargetAtTime(1100 + 420 * Math.min(1, mach), t, 0.2);
    this.whistleGain.gain.setTargetAtTime(whistle * whistle * 0.09 * damping, t, 0.2);

    // 地面滑跑：只在接地时出现，速度越高越明显
    const ground = state.onGround ? Math.min(1, mach / 0.35) : 0;
    this.groundFilter.frequency.setTargetAtTime(90 + 60 * ground, t, 0.15);
    this.groundGain.gain.setTargetAtTime(ground * 0.3 * damping, t, 0.15);
  }

  /** 座舱盖上之后的额外闷感（切断高频哨音）。 */
  setCanopySealed(sealed: boolean): void {
    this.whistleGain.gain.setTargetAtTime(sealed ? 0.02 : 0.09, this.ctx.currentTime, 0.2);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const src of [this.windSrc, this.whistleSrc, this.groundSrc]) {
      try {
        src.stop();
      } catch {
        /* 已停 */
      }
      src.disconnect();
    }
    this.windFilter.disconnect();
    this.windGain.disconnect();
    this.whistleFilter.disconnect();
    this.whistleGain.disconnect();
    this.groundFilter.disconnect();
    this.groundGain.disconnect();
    this.out.disconnect();
  }
}
