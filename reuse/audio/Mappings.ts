/**
 * 参数映射表：把**游戏状态**映射成**合成参数**。
 *
 * 全部是纯函数、无状态（唯一例外是显式传入 current 的 spoolRpm），
 * 因此可以在 Node 里断言（见 tests/audio/mappings.test.ts），
 * 也直接对应 docs/AUDIO.md 里的"参数映射表"。
 */

import { clamp, clamp01, expMap, onePole } from './dsp';

// ---------------------------------------------------------------- 转速 / 油门

/** 慢车转速（归一化 N1） */
export const RPM_IDLE = 0.18;
/** 最大军推转速 */
export const RPM_MIL = 0.94;
/** 加力转速 */
export const RPM_AB = 1.0;

/** 目标转速：油门曲线略带上凸（前段灵敏、后段平缓），加力时直接顶到 1。 */
export function targetRpm(throttle: number, afterburner: boolean): number {
  const t = clamp01(throttle);
  const mil = RPM_IDLE + (RPM_MIL - RPM_IDLE) * Math.pow(t, 0.85);
  return afterburner ? Math.max(mil, RPM_AB) : mil;
}

/**
 * 一阶滞后逼近目标转速。涡扇**收放不对称**：加速慢、减速快，
 * 这是引擎音最关键的"性格"，缺了它声音会像电子琴。
 */
export function spoolRpm(current: number, target: number, dt: number, upTau = 2.4, downTau = 1.5): number {
  const tau = target > current ? upTau : downTau;
  return onePole(current, target, tau, dt);
}

// ---------------------------------------------------------------- 涡轮啸叫

/** 基频（风扇/压气机叶片通过频率的近似），约 730 Hz（慢车）→ 2380 Hz（全加力）。 */
export function turbineWhineHz(rpm: number): number {
  return 480 + 1900 * Math.pow(clamp01(rpm), 1.18);
}

/** 啸叫的三个谐波倍数（1×、1.53×、2.07×）：非整数倍产生金属感。 */
export const WHINE_PARTIALS: readonly number[] = [1, 1.53, 2.07];

/** 谐波增益：转速越高，高次谐波越突出（更"尖锐"）。 */
export function whinePartialGains(rpm: number): readonly number[] {
  const r = clamp01(rpm);
  return [0.55, 0.22 * Math.pow(r, 0.25), 0.12 * Math.pow(r, 0.35)];
}

/** 啸叫整体音量：低转速几乎听不见，中高转速迅速出现。 */
export function whineGain(rpm: number): number {
  return 0.05 + 0.4 * Math.pow(clamp01(rpm), 1.5);
}

// ---------------------------------------------------------------- 压气机宽带噪声

/** 噪声带通中心频率：转速越高越"亮"。 */
export function compressorBandHz(rpm: number): number {
  return 900 + 2600 * clamp01(rpm);
}

/** 压气机噪声音量；空气密度下降（高空）整体变轻。 */
export function compressorNoiseGain(rpm: number, density: number): number {
  const r = clamp01(rpm);
  return (0.03 + 0.44 * Math.pow(r, 1.7)) * cabinDensityGain(density);
}

// ---------------------------------------------------------------- 低频轰鸣

/** 轰鸣低通截止：跟着转速走，慢车 53 Hz、全加力 106 Hz 附近。 */
export function rumbleHz(rpm: number): number {
  return 42 + 64 * clamp01(rpm);
}

export function rumbleGain(rpm: number): number {
  return 0.08 + 0.5 * Math.pow(clamp01(rpm), 1.4);
}

/** 次低频正弦（机身/胸腔体感），44 → 90 Hz。 */
export function subOscHz(rpm: number): number {
  return 34 + 56 * clamp01(rpm);
}

export function subGain(rpm: number, afterburner: boolean): number {
  return 0.03 + 0.1 * clamp01(rpm) + (afterburner ? 0.16 : 0);
}

// ---------------------------------------------------------------- 大气

export const SEA_LEVEL_DENSITY = 1.225;

/** 标准大气密度（kg/m³），8500 m 标高，钳到 0.05–1.225。 */
export function airDensity(altitudeM: number): number {
  return clamp(SEA_LEVEL_DENSITY * Math.exp(-Math.max(0, altitudeM) / 8500), 0.05, SEA_LEVEL_DENSITY);
}

/** 座舱内听到的引擎强度随密度衰减（高空更安静，但不是没有）。 */
export function cabinDensityGain(density: number): number {
  return 0.45 + 0.55 * clamp01(density / SEA_LEVEL_DENSITY);
}

/** ISA 温度（°C）：海平面 15 °C，每 1 km 降 6.5 °C，11 km 以上等温层 -56.5 °C。 */
export function isaTemperature(altitudeM: number): number {
  return Math.max(15 - 0.0065 * Math.max(0, altitudeM), -56.5);
}

/** 音速（m/s）。 */
export function soundSpeed(temperatureC: number): number {
  return 331.3 * Math.sqrt(1 + temperatureC / 273.15);
}

/** 由马赫数与高度估算真空速（m/s）——没有速度矢量时给多普勒用。 */
export function machToAirspeed(mach: number, altitudeM: number): number {
  return Math.max(0, mach) * soundSpeed(isaTemperature(altitudeM));
}

// ---------------------------------------------------------------- 风噪 / 抖振

/** 风噪音量：马赫数 1 约 0.55，马赫 2 顶到 0.9。 */
export function windGain(mach: number, density: number): number {
  const m = Math.max(0, mach);
  return clamp(Math.pow(m, 1.6) * 0.55 * (0.5 + 0.5 * clamp01(density / SEA_LEVEL_DENSITY)), 0, 0.9);
}

/** 风噪高通截止：速度越快，噪声越"沙"。 */
export function windCutoffHz(mach: number): number {
  return 500 + 2600 * clamp(Math.max(0, mach), 0, 2);
}

/**
 * 抖振深度：失速时 0.42（明显抖动），高过载时按 (|g|-5)/5 线性给到 0.2。
 * 输出直接作为 LFO 的深度乘数。
 */
export function buffetDepth(stall: boolean, gLoad: number): number {
  if (stall) return 0.42;
  return clamp((Math.abs(gLoad) - 5) / 5, 0, 1) * 0.2;
}

// ---------------------------------------------------------------- 加力

/** 加力咆哮的持续层音量（0–1 → 0–0.5）。 */
export function afterburnerRoarGain(amount: number): number {
  return 0.5 * clamp01(amount);
}

/** 加力爆音的低频扫频起点/终点（Hz）。 */
export const AB_IGNITION_SWEEP: readonly [number, number] = [138, 42];

/** 加力层整体对密度/高度的衰减（高空加力更"闷"）。 */
export function afterburnerDensityGain(density: number): number {
  return 0.6 + 0.4 * clamp01(density / SEA_LEVEL_DENSITY);
}

/** 座舱隔声：机内视角时的总衰减（外部视角为 1）。 */
export function cockpitDamping(cockpitMix: number): number {
  return expMap(1 - clamp01(cockpitMix), 0.35, 1);
}
