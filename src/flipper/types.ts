export interface HomeButtonUi {
  label: string;
  short: string;
  bg: string;
  fg: string;
}

export type CameraMode = 'arcade' | 'action' | 'top';

export interface FlipperHudState {
  score: number;
  highScore: number;
  balls: number;
  profilePoints: number;
  status: string;
  nextBallLabel: string;
  won: boolean;
  tilted: boolean;
  muted: boolean;
  procScoring: boolean;
  procStatusText: string;
  procChipSub: string;
  leftPressed: boolean;
  rightPressed: boolean;
  upperLeftPressed: boolean;
  upperRightPressed: boolean;
  level: 'lower' | 'upper';
  gameOver: boolean;
  cameraMode: CameraMode;
  combo: number;
  bonusActive: boolean;
}

export type FlipperSfxType =
  | 'flipper'
  | 'spring'
  | 'bumper'
  | 'obstacle'
  | 'wall'
  | 'explosion'
  | 'jackpot'
  | 'win'
  | 'tilt'
  | 'drain'
  | 'spinner'
  | 'ramp'
  | 'combo'
  | 'laser'
  | 'shipboom'
  | 'monster';

export interface VoiceCommand {
  phrase: string;
  app: string;
}
