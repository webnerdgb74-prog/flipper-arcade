export type SceneId =
  | 'cricket'
  | 'chronograph'
  | 'turbine'
  | 'pavilion'
  | 'microscope'
  | 'data-sculpture';

export type FinishId = 'titanium' | 'champagne' | 'obsidian' | 'cobalt';

export type LightingId = 'warm-studio' | 'cool-gallery' | 'dramatic-rim' | 'cyclorama';

export type CameraPresetId = 'hero' | 'top' | 'detail' | 'side';

export type WeatherId = 'sunny' | 'overcast' | 'rainy';

export type PitchId = 'dry' | 'balanced' | 'green' | 'damp';

export type ShotType = 'defend' | 'drive' | 'loft';

export type DeliveryKind =
  | 'outswinger'
  | 'inswinger'
  | 'good-length'
  | 'yorker'
  | 'bouncer'
  | 'slower';

export type TimingQuality =
  | 'perfect'
  | 'good'
  | 'early'
  | 'late'
  | 'edge'
  | 'miss';

export type BallOutcomeKind =
  | 'dot'
  | 'single'
  | 'two'
  | 'three'
  | 'four'
  | 'six'
  | 'wicket';

export interface BallRecord {
  id: string;
  overLabel: string; // e.g. "0.3"
  delivery: DeliveryKind;
  speedKmh: number;
  swingDeg: number;
  shot: ShotType;
  timingOffset: number; // -1 (very early) to +1 (very late), 0 = center
  timingQuality: TimingQuality;
  outcome: BallOutcomeKind;
  runs: number;
  wicket: boolean;
  dismissal?: string;
  weather: WeatherId;
  pitch: PitchId;
  commentary: string;
  headline: string;
  isOverSummary?: boolean;
}

export interface WeatherConfig {
  id: WeatherId;
  label: string;
  shortDesc: string;
  swingMultiplier: number; // >1 = more air swing
  seamMultiplier: number;
  outfieldSpeed: number; // affects boundary probability / run carry
  sweetSpotScale: number; // narrower timing window when swinging heavily
  bounceVariance: number;
  speedDelta: number; // km/h modifier
  skyTop: number;
  skyHorizon: number;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  floodlightIntensity: number;
  turfColor: number;
  turfRoughness: number;
  turfClearcoat: number;
  pitchColor: number;
  pitchRoughness: number;
  rainOpacity: number;
  effectSummary: string[];
}

export interface PitchConfig {
  id: PitchId;
  label: string;
  shortDesc: string;
  seamBonus: number;
  bounceFactor: number; // affects ball bounce height
  paceDelta: number; // km/h
  sweetSpotShift: number; // shifts ideal timing slightly
  pitchTint: number;
  pitchRoughness: number;
  effectLabel: string;
}

export interface DeliveryPlan {
  kind: DeliveryKind;
  speedKmh: number;
  swingDeg: number; // negative = inswing, positive = outswinger
  swingMeters: number; // lateral curve in 3D scene
  seamShift: number; // lateral deviation after bounce
  bounceZ: number; // z where ball pitches
  bounceHeight: number;
  sweetSpotCenter: number; // 0..1 position on timing meter
  sweetSpotWidth: number; // half-width on timing meter
  goodWidth: number;
  flightDurationMs: number;
}

export interface MatchStats {
  runs: number;
  wickets: number;
  maxWickets: number;
  ballsBowled: number;
  maxOvers: number;
  target: number;
  status: 'ready' | 'won' | 'lost';
  fours: number;
  sixes: number;
  dots: number;
  streakBoundaries: number;
}

export interface SceneMeta {
  id: SceneId;
  label: string;
  subtitle: string;
  partCount: string;
}

export interface FinishMeta {
  id: FinishId;
  label: string;
  swatch: string;
  metalColor: number;
  accentColor: number;
  roughness: number;
  metalness: number;
}

export interface LightingMeta {
  id: LightingId;
  label: string;
  isLightBackdrop: boolean;
}

export interface ExtractedTable {
  id: string;
  title: string;
  source?: string;
  headers: string[];
  rows: string[][];
}

export interface DocumentAnalysis {
  id: string;
  fileName: string;
  fileSize: number;
  fileType: string;
  uploadedAt: string;
  documentType: string;
  summary: string;
  keyTakeaways: string[];
  actionItems: string[];
  tables: ExtractedTable[];
  suggestedQuestions: string[];
  contextText: string;
  stats: {
    pageOrSlideCount?: number;
    sheetCount?: number;
    tableCount: number;
    wordCount: number;
  };
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
}

export interface InspectedPart {
  name: string;
  detail: string;
  category?: string;
  value?: string;
}
