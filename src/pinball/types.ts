export type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export interface Vec2 {
  x: number;
  y: number;
}

export interface WallSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  restitution?: number;
  kind?: 'rail' | 'wood' | 'rubber' | 'wire' | 'slingshot' | 'apron' | 'oneway';
  /** For one-way gates: allowed travel normal direction */
  allowNormal?: Vec2;
  /** Optional ID for slingshot/rubber flash feedback */
  id?: string;
}

export interface Bumper {
  id: string;
  x: number;
  y: number;
  radius: number;
  color: 'vermilion' | 'amber' | 'teal';
  points: number;
  kickSpeed: number;
  pulse: number; // 0..1 visual flash/recoil
}

export interface Slingshot {
  id: string;
  side: 'left' | 'right';
  p1: Vec2; // active kicker start
  p2: Vec2; // active kicker end
  p3: Vec2; // rear corner
  kickNormal: Vec2;
  kickSpeed: number;
  points: number;
  pulse: number;
}

export interface DropTarget {
  id: string;
  bank: 'left' | 'right';
  label: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  nx: number;
  ny: number;
  down: boolean;
  flash: number;
}

export interface RolloverLane {
  id: string;
  label: string;
  x: number;
  y: number;
  radius: number;
  lit: boolean;
  flash: number;
  cooldown: number;
}

export interface Spinner {
  id: string;
  x: number;
  y: number;
  halfWidth: number;
  angle: number;
  angularVel: number;
  accumulatedTurns: number;
  flash: number;
}

export interface SaucerTarget {
  id: string;
  x: number;
  y: number;
  radius: number;
  pulse: number;
  cooldown: number;
}

export interface Flipper {
  id: string;
  side: 'left' | 'right';
  pivot: Vec2;
  length: number;
  baseRadius: number;
  tipRadius: number;
  restAngle: number;
  activeAngle: number;
  angle: number;
  prevAngle: number;
  angularVel: number;
  pressed: boolean;
  isUpper?: boolean;
}

export interface Ball {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  trail: Vec2[];
  inPlungerLane: boolean;
  stuckTimer: number;
  capturedTimer: number;
  capturePos?: Vec2;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 'spark' | 'ring' | 'ember';
}

export interface FloatingCallout {
  id: number;
  x: number;
  y: number;
  vy: number;
  text: string;
  subtext?: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface HighScoreEntry {
  score: number;
  initials: string;
  date: string;
}

export interface HudSnapshot {
  phase: GamePhase;
  score: number;
  highScore: number;
  ballNumber: number;
  totalBalls: number;
  activeBalls: number;
  multiplier: number;
  comboCount: number;
  ballSaveTimer: number;
  lockLit: boolean;
  lockedCount: number;
  multiballActive: boolean;
  tiltWarnings: number;
  tilted: boolean;
  plungerCharge: number; // 0..1
  ballInShooter: boolean;
  muted: boolean;
  lastBanner: string;
  lastBannerSeq: number;
  topScores: HighScoreEntry[];
}
