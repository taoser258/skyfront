export interface AircraftState {
  /** 油门杆位置 0–1（0 = 慢车，1 = 最大军推） */
  readonly throttle: number;
  /** 加力燃烧室是否接通 */
  readonly afterburner: boolean;
  /** 马赫数 */
  readonly mach: number;
  /** 海拔，米（MSL） */
  readonly altitude: number;
  /** 当前过载，单位 g */
  readonly gLoad: number;
  /** 是否失速 */
  readonly stall: boolean;
  /** 是否在地面（含滑跑） */
  readonly onGround: boolean;
}
