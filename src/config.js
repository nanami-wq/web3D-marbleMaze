/**
 * 全局配置。
 */

export const BOARD = {
  /** 一格多少世界单位（米） */
  cell: 1.6,
  /** 围墙高度 */
  wallHeight: 0.72,
};

export const BALL = {
  radius: 0.34,
  /** 重力在棋盘平面上的投影倍率（街机手感，比真实大一点） */
  gravityScale: 3.4,
  /** 滚动阻力（每秒指数衰减） */
  drag: 0.58,
  maxSpeed: 11,
  /** 撞墙反弹保留多少速度 */
  bounce: 0.3,
  /** 中心离洞心多近算掉进去 */
  holeSink: 0.46,
};

export const TILT = {
  /** 最大倾角（弧度），约 12.6° */
  max: 0.22,
  /** 倾斜跟随输入的快慢 */
  lerp: 7,
};

export const CAMERA = {
  fov: 45,
  height: 22,
  back: 22,
  lookHeight: 0,
  /** 镜头往球的方向偏多少（0=完全固定） */
  follow: 0.07,
  lerp: 4,
  menuRadius: 27,
  menuHeight: 20,
  menuSpeed: 0.12,
};

export const WORLD = {
  fog: { color: 0xf3e3c8, near: 45, far: 150 },
  sky: { top: 0x4fa3e8, bottom: 0xeaf6ff },
  sunDirection: [0.42, 0.8, 0.36],
  shadowRadius: 24,
  tableSize: 220,
};

export const COLORS = {
  outline: 0x1b2430,
  /** 桌面 / 棋盘底座 */
  table: 0xc9a77c,
  tableDark: 0x9a6a44,
  boardSide: 0x6b4326,
  boardBase: 0x8a5a34,
  /** 棋盘下的圆毯 */
  mat: 0x2f6b5a,
  matRim: 0xd9b56a,
  /** 盘面 */
  floor: 0xf0dfb8,
  floorLine: 0xd8c49a,
  /** 围墙 */
  wall: 0x5a3a22,
  wallTop: 0x7a5230,
  /** 洞 */
  hole: 0x140f0b,
  holeRim: 0x3a2a1e,
  /** 钢珠 */
  ball: 0xcfd8e6,
  /** 终点 */
  goal: 0xffc857,
  goalRim: 0xd99a2b,
  /** 星星 */
  star: 0xffd166,
  /** 场景 */
  cloud: 0xffffff,
  hill: 0xa8cbb0,
  treeLeaf: 0x3f9142,
  treeTrunk: 0x8a5a34,
};
