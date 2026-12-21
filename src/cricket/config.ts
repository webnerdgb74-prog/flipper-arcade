import type {
  BallOutcomeKind,
  DeliveryKind,
  DeliveryPlan,
  PitchConfig,
  PitchId,
  ShotType,
  TimingQuality,
  WeatherConfig,
  WeatherId,
} from '../types.ts';

export const WEATHER_CONFIGS: Record<WeatherId, WeatherConfig> = {
  sunny: {
    id: 'sunny',
    label: 'Sunny',
    shortDesc: 'Clear sky, fast outfield',
    swingMultiplier: 0.72,
    seamMultiplier: 0.85,
    outfieldSpeed: 1.18,
    sweetSpotScale: 1.08,
    bounceVariance: 0.08,
    speedDelta: 2,
    skyTop: 0x3b72b5,
    skyHorizon: 0xdcebf7,
    fogColor: 0xcbe0f2,
    fogDensity: 0.0085,
    sunColor: 0xfff3d4,
    sunIntensity: 3.1,
    hemiSky: 0x99c6f0,
    hemiGround: 0x566939,
    hemiIntensity: 1.05,
    floodlightIntensity: 0.0,
    turfColor: 0x3f7b37,
    turfRoughness: 0.86,
    turfClearcoat: 0.0,
    pitchColor: 0xd2b890,
    pitchRoughness: 0.88,
    rainOpacity: 0.0,
    effectSummary: ['Fast outfield carry', 'Minimal air swing', 'True bounce'],
  },
  overcast: {
    id: 'overcast',
    label: 'Overcast',
    shortDesc: 'Heavy cloud, high swing',
    swingMultiplier: 1.65,
    seamMultiplier: 1.25,
    outfieldSpeed: 0.96,
    sweetSpotScale: 0.88,
    bounceVariance: 0.14,
    speedDelta: -1,
    skyTop: 0x454f5e,
    skyHorizon: 0x99a4b2,
    fogColor: 0x8d99a8,
    fogDensity: 0.0155,
    sunColor: 0xdbe4ef,
    sunIntensity: 1.55,
    hemiSky: 0x95a4b8,
    hemiGround: 0x3c4a35,
    hemiIntensity: 1.2,
    floodlightIntensity: 0.9,
    turfColor: 0x356436,
    turfRoughness: 0.78,
    turfClearcoat: 0.08,
    pitchColor: 0xb9aa8c,
    pitchRoughness: 0.82,
    rainOpacity: 0.0,
    effectSummary: ['High lateral swing', 'Tighter sweet spot', 'Floodlights warming'],
  },
  rainy: {
    id: 'rainy',
    label: 'Rainy',
    shortDesc: 'Wet turf, skidding seam',
    swingMultiplier: 1.38,
    seamMultiplier: 1.55,
    outfieldSpeed: 0.76,
    sweetSpotScale: 0.82,
    bounceVariance: 0.24,
    speedDelta: -5,
    skyTop: 0x26303d,
    skyHorizon: 0x5c6a7a,
    fogColor: 0x526070,
    fogDensity: 0.022,
    sunColor: 0xb8c8db,
    sunIntensity: 0.95,
    hemiSky: 0x6f8094,
    hemiGround: 0x28362a,
    hemiIntensity: 1.15,
    floodlightIntensity: 2.35,
    turfColor: 0x264c2d,
    turfRoughness: 0.36,
    turfClearcoat: 0.55,
    pitchColor: 0x8f826a,
    pitchRoughness: 0.44,
    rainOpacity: 0.62,
    effectSummary: ['Slow damp outfield', 'Skidding seam movement', 'Active rainfall'],
  },
};

export const PITCH_CONFIGS: Record<PitchId, PitchConfig> = {
  dry: {
    id: 'dry',
    label: 'Dry',
    shortDesc: 'Hard & quick batting deck',
    seamBonus: 0.75,
    bounceFactor: 1.12,
    paceDelta: 3,
    sweetSpotShift: -0.02,
    pitchTint: 0xd8bf96,
    pitchRoughness: 0.92,
    effectLabel: 'Even bounce, quicker pace',
  },
  balanced: {
    id: 'balanced',
    label: 'Balanced',
    shortDesc: 'True sporting contest',
    seamBonus: 1.0,
    bounceFactor: 1.0,
    paceDelta: 0,
    sweetSpotShift: 0,
    pitchTint: 0xc8b28e,
    pitchRoughness: 0.82,
    effectLabel: 'Standard seam & bounce',
  },
  green: {
    id: 'green',
    label: 'Green',
    shortDesc: 'Live grass, brisk seam',
    seamBonus: 1.48,
    bounceFactor: 1.08,
    paceDelta: 2,
    sweetSpotShift: 0.04,
    pitchTint: 0x8e9d68,
    pitchRoughness: 0.76,
    effectLabel: 'Extra zip & seam nip',
  },
  damp: {
    id: 'damp',
    label: 'Damp',
    shortDesc: 'Soft & tacky surface',
    seamBonus: 1.32,
    bounceFactor: 0.78,
    paceDelta: -6,
    sweetSpotShift: 0.06,
    pitchTint: 0x8a7d65,
    pitchRoughness: 0.42,
    effectLabel: 'Lower skidding bounce',
  },
};

export const DELIVERY_LABELS: Record<DeliveryKind, string> = {
  outswinger: 'Outswinger',
  inswinger: 'Inswinger',
  'good-length': 'Good Length',
  yorker: 'Yorker',
  bouncer: 'Short Bouncer',
  slower: 'Slower Cutter',
};

export const SHOT_LABELS: Record<ShotType, string> = {
  defend: 'Defend',
  drive: 'Drive',
  loft: 'Loft',
};

export function formatOverLabel(ballsBowled: number): string {
  const completedOvers = Math.floor(ballsBowled / 6);
  const ballInOver = ballsBowled % 6;
  return `${completedOvers}.${ballInOver}`;
}

export function generateDeliveryPlan(
  weatherId: WeatherId,
  pitchId: PitchId,
  shotHint?: ShotType,
): DeliveryPlan {
  const weather = WEATHER_CONFIGS[weatherId];
  const pitch = PITCH_CONFIGS[pitchId];

  const pool: DeliveryKind[] =
    weatherId === 'overcast'
      ? ['outswinger', 'inswinger', 'outswinger', 'good-length', 'yorker', 'inswinger']
      : weatherId === 'rainy'
        ? ['inswinger', 'good-length', 'slower', 'outswinger', 'good-length', 'yorker']
        : ['good-length', 'outswinger', 'bouncer', 'yorker', 'drive' === shotHint ? 'good-length' : 'inswinger', 'slower'];

  const kind = pool[Math.floor(Math.random() * pool.length)];

  let baseSpeed = 136;
  let baseSwing = 0.25;
  let bounceZ = 4.6;
  let baseBounceHeight = 0.95;

  switch (kind) {
    case 'outswinger':
      baseSpeed = 135 + Math.random() * 8;
      baseSwing = 0.85 + Math.random() * 0.45;
      bounceZ = 4.4 + Math.random() * 1.1;
      baseBounceHeight = 0.92;
      break;
    case 'inswinger':
      baseSpeed = 136 + Math.random() * 8;
      baseSwing = -(0.88 + Math.random() * 0.45);
      bounceZ = 4.6 + Math.random() * 1.1;
      baseBounceHeight = 0.88;
      break;
    case 'yorker':
      baseSpeed = 141 + Math.random() * 7;
      baseSwing = (Math.random() - 0.5) * 0.9;
      bounceZ = 7.4 + Math.random() * 0.7;
      baseBounceHeight = 0.36;
      break;
    case 'bouncer':
      baseSpeed = 140 + Math.random() * 9;
      baseSwing = (Math.random() - 0.5) * 0.45;
      bounceZ = 1.6 + Math.random() * 1.4;
      baseBounceHeight = 1.55;
      break;
    case 'slower':
      baseSpeed = 114 + Math.random() * 10;
      baseSwing = (Math.random() > 0.5 ? 1 : -1) * (0.45 + Math.random() * 0.35);
      bounceZ = 4.0 + Math.random() * 1.4;
      baseBounceHeight = 0.82;
      break;
    default:
      baseSpeed = 134 + Math.random() * 7;
      baseSwing = (Math.random() - 0.5) * 0.75;
      bounceZ = 4.2 + Math.random() * 1.2;
      baseBounceHeight = 0.96;
  }

  const speedKmh = Math.round(
    Math.max(106, Math.min(152, baseSpeed + weather.speedDelta + pitch.paceDelta)),
  );
  const swingDeg = Number((baseSwing * 2.1 * weather.swingMultiplier).toFixed(1));
  const swingMeters = Math.max(-2.1, Math.min(2.1, baseSwing * 0.9 * weather.swingMultiplier));
  const seamDirection = baseSwing >= 0 ? 1 : -1;
  const seamShift =
    seamDirection *
    (0.18 + Math.random() * 0.25) *
    weather.seamMultiplier *
    pitch.seamBonus;

  const bounceJitter = (Math.random() - 0.5) * weather.bounceVariance;
  const bounceHeight = Math.max(0.28, (baseBounceHeight + bounceJitter) * pitch.bounceFactor);

  // Sweet spot gently shifts on overcast swing & slower cutters
  const swingShift = Math.max(-0.08, Math.min(0.08, (swingDeg / 6) * 0.05));
  const slowerShift = kind === 'slower' ? 0.09 : kind === 'yorker' ? -0.05 : 0;
  const sweetSpotCenter = Math.max(
    0.38,
    Math.min(0.72, 0.54 + pitch.sweetSpotShift + swingShift + slowerShift),
  );

  // Timing window narrows slightly on lofted shots & swinging overcast/rainy deliveries
  const shotScale = shotHint === 'loft' ? 0.84 : shotHint === 'defend' ? 1.28 : 1.0;
  const sweetSpotWidth = Math.max(0.055, Math.min(0.13, 0.085 * weather.sweetSpotScale * shotScale));
  const goodWidth = Math.min(0.28, sweetSpotWidth * 2.35);

  const flightDurationMs = Math.round(
    Math.max(980, Math.min(1780, (148 / speedKmh) * 1280)),
  );

  return {
    kind,
    speedKmh,
    swingDeg,
    swingMeters,
    seamShift,
    bounceZ,
    bounceHeight,
    sweetSpotCenter,
    sweetSpotWidth,
    goodWidth,
    flightDurationMs,
  };
}

export interface EvaluatedBallResult {
  timingOffset: number;
  timingQuality: TimingQuality;
  outcome: BallOutcomeKind;
  runs: number;
  wicket: boolean;
  dismissal?: string;
}

export function evaluateTiming(
  meterPos: number, // 0..1
  plan: DeliveryPlan,
  shot: ShotType,
  weatherId: WeatherId,
  pitchId: PitchId,
): EvaluatedBallResult {
  const weather = WEATHER_CONFIGS[weatherId];
  const pitch = PITCH_CONFIGS[pitchId];

  const rawDelta = meterPos - plan.sweetSpotCenter;
  const absDelta = Math.abs(rawDelta);

  // Slight risk increase with extreme swing/seam
  const movementDanger =
    Math.abs(plan.swingDeg) * 0.03 + pitch.seamBonus * 0.025 + (weatherId === 'rainy' ? 0.03 : 0);

  let timingQuality: TimingQuality;
  if (absDelta <= plan.sweetSpotWidth) {
    timingQuality = 'perfect';
  } else if (absDelta <= plan.goodWidth) {
    timingQuality = 'good';
  } else if (absDelta <= plan.goodWidth + 0.12) {
    timingQuality = Math.random() < 0.45 + movementDanger ? 'edge' : rawDelta < 0 ? 'early' : 'late';
  } else {
    timingQuality = 'miss';
  }

  let outcome: BallOutcomeKind = 'dot';
  let runs = 0;
  let wicket = false;
  let dismissal: string | undefined;

  const r = Math.random();
  const outfieldBoost = weather.outfieldSpeed; // 1.18 sunny, 0.96 overcast, 0.76 rainy

  if (timingQuality === 'perfect') {
    if (shot === 'defend') {
      outcome = r < 0.65 ? 'dot' : 'single';
      runs = outcome === 'single' ? 1 : 0;
    } else if (shot === 'drive') {
      if (r < 0.56 * outfieldBoost) {
        outcome = 'four';
        runs = 4;
      } else if (r < 0.8) {
        outcome = 'two';
        runs = 2;
      } else {
        outcome = 'three';
        runs = 3;
      }
    } else {
      // loft
      if (r < (weatherId === 'rainy' ? 0.58 : 0.72)) {
        outcome = 'six';
        runs = 6;
      } else if (r < 0.94) {
        outcome = 'four';
        runs = 4;
      } else {
        outcome = 'two';
        runs = 2;
      }
    }
  } else if (timingQuality === 'good') {
    if (shot === 'defend') {
      outcome = r < 0.78 ? 'dot' : 'single';
      runs = outcome === 'single' ? 1 : 0;
    } else if (shot === 'drive') {
      if (r < 0.24 * outfieldBoost) {
        outcome = 'four';
        runs = 4;
      } else if (r < 0.62) {
        outcome = 'single';
        runs = 1;
      } else if (r < 0.88) {
        outcome = 'two';
        runs = 2;
      } else {
        outcome = 'dot';
        runs = 0;
      }
    } else {
      // lofted good timing
      if (r < 0.28 * outfieldBoost) {
        outcome = 'six';
        runs = 6;
      } else if (r < 0.52 * outfieldBoost) {
        outcome = 'four';
        runs = 4;
      } else if (r < 0.72) {
        outcome = 'two';
        runs = 2;
      } else if (r < 0.88) {
        outcome = 'single';
        runs = 1;
      } else {
        outcome = 'wicket';
        wicket = true;
        dismissal = 'Caught at deep mid-wicket';
      }
    }
  } else if (timingQuality === 'early' || timingQuality === 'late') {
    if (shot === 'defend') {
      outcome = r < 0.9 ? 'dot' : 'single';
      runs = outcome === 'single' ? 1 : 0;
    } else if (shot === 'drive') {
      if (r < 0.52) {
        outcome = 'dot';
      } else if (r < 0.88) {
        outcome = 'single';
        runs = 1;
      } else {
        outcome = 'wicket';
        wicket = true;
        dismissal = timingQuality === 'early' ? 'Caught at cover' : 'Caught at mid-off';
      }
    } else {
      // loft mistimed
      if (r < 0.42 + movementDanger * 0.4) {
        outcome = 'wicket';
        wicket = true;
        dismissal =
          timingQuality === 'early' ? 'Skied & caught at long-on' : 'Top-edged to fine leg';
      } else if (r < 0.72) {
        outcome = 'dot';
      } else {
        outcome = 'single';
        runs = 1;
      }
    }
  } else if (timingQuality === 'edge') {
    if (shot === 'defend' && r < 0.55) {
      outcome = 'dot';
    } else if (r < (weatherId === 'overcast' ? 0.54 : 0.42)) {
      outcome = 'wicket';
      wicket = true;
      dismissal =
        plan.swingDeg > 0.8 ? 'Caught behind off the outside edge' : 'LBW, trapped in front';
    } else if (r < 0.74) {
      outcome = 'four';
      runs = 4;
    } else {
      outcome = 'single';
      runs = 1;
    }
  } else {
    // complete miss
    if (shot === 'defend' && r < 0.6) {
      outcome = 'dot';
    } else if (r < 0.56 + movementDanger * 0.5) {
      outcome = 'wicket';
      wicket = true;
      dismissal =
        plan.kind === 'yorker'
          ? 'Bowled! Yorker crashes into the base'
          : plan.kind === 'inswinger'
            ? 'Bowled! Hoops back through the gate'
            : 'Clean bowled, timber!';
    } else {
      outcome = 'dot';
    }
  }

  return {
    timingOffset: Number(rawDelta.toFixed(3)),
    timingQuality,
    outcome,
    runs,
    wicket,
    dismissal,
  };
}
