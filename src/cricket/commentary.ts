import type {
  BallOutcomeKind,
  DeliveryPlan,
  MatchStats,
  PitchId,
  ShotType,
  TimingQuality,
  WeatherId,
} from '../types.ts';
import { DELIVERY_LABELS, PITCH_CONFIGS, SHOT_LABELS, WEATHER_CONFIGS } from './config.ts';

function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

export interface CommentaryResult {
  headline: string;
  text: string;
}

export function generateBallCommentary(params: {
  plan: DeliveryPlan;
  shot: ShotType;
  timingQuality: TimingQuality;
  outcome: BallOutcomeKind;
  runs: number;
  wicket: boolean;
  dismissal?: string;
  weatherId: WeatherId;
  pitchId: PitchId;
  match: MatchStats;
  nextBallsBowled: number;
  nextRuns: number;
}): CommentaryResult {
  const {
    plan,
    shot,
    timingQuality,
    outcome,
    dismissal,
    weatherId,
    pitchId,
    match,
    nextBallsBowled,
    nextRuns,
  } = params;

  const weather = WEATHER_CONFIGS[weatherId];
  const pitch = PITCH_CONFIGS[pitchId];
  const deliveryName = DELIVERY_LABELS[plan.kind].toLowerCase();
  const shotName = SHOT_LABELS[shot].toLowerCase();
  const swingText =
    Math.abs(plan.swingDeg) >= 2.1
      ? `${Math.abs(plan.swingDeg).toFixed(1)}° of late ${plan.swingDeg > 0 ? 'outswing' : 'inswing'}`
      : Math.abs(plan.swingDeg) >= 1.2
        ? `subtle ${plan.swingDeg > 0 ? 'away drift' : 'tail in'}`
        : `a tight line`;

  const weatherNote =
    weatherId === 'overcast'
      ? pick([
          'under heavy overcast cloud',
          'cutting sharply through thick air',
          'making the most of the gloomy overhead skies',
        ])
      : weatherId === 'rainy'
        ? pick([
            'skidding off the wet surface in the drizzle',
            'despite the slick ball and rainy conditions',
            'across the heavy, rain-soaked outfield',
          ])
        : pick([
            'across the lightning-fast sunny turf',
            'under bright afternoon sunlight',
            'on this crisp, dry track',
          ]);

  let headline = 'Dot Ball';
  let text = '';

  if (outcome === 'six') {
    headline = 'Six · Maximum';
    text = pick([
      `Pure perfection! ${plan.speedKmh} km/h ${deliveryName} met right in the sweet spot and launched over long-on ${weatherNote}.`,
      `High and handsome! Timed cleanly despite ${swingText} — that clears the boundary rope comfortably for six!`,
      `Huge swing of the bat! ${shotName === 'loft' ? 'Full-blooded lofted drive' : 'Audacious strike'} sailing into the stands ${weatherNote}.`,
    ]);
  } else if (outcome === 'four') {
    if (timingQuality === 'edge') {
      headline = 'Four · Edged Away';
      text = pick([
        `Streaky boundary! A thick edge beats the keeper off ${swingText} and races to third man ${weatherNote}.`,
        `Lucky break for the batter — ${plan.speedKmh} km/h ${deliveryName} finds the outside edge and flies fine to the rope.`,
      ]);
    } else {
      headline = 'Four · Boundary';
      text = pick([
        `Crisp ${shotName}! Pierces the gap between cover and mid-off, zipping across the ${weather.label.toLowerCase()} outfield for four.`,
        `Textbook timing on a ${plan.speedKmh} km/h ${deliveryName}. Balanced weight transfer and the ball races away to the fence.`,
        `Shot of the over! Punished despite ${swingText} — no fielder moved a muscle ${weatherNote}.`,
      ]);
    }
  } else if (outcome === 'wicket') {
    headline = `Wicket · ${dismissal?.split('!')[0] || 'Out'}`;
    text = pick([
      `${dismissal || 'Clean bowled!'} The ${plan.speedKmh} km/h ${deliveryName} found ${swingText} ${weatherNote} and broke the contest open.`,
      `Timber! Beaten by late movement off this ${pitch.label.toLowerCase()} deck. ${dismissal || 'The bails light up and go flying!'}`,
      `Big breakthrough! ${timingQuality === 'miss' ? 'Swung past the line and paid the price' : 'Mistimed into the hands of the fielder'} against a sharp ${deliveryName}.`,
    ]);
  } else if (outcome === 'three') {
    headline = 'Three Runs';
    text = pick([
      `Superb placement past point! Held up just inside the rope ${weatherNote}, forcing hard running for three.`,
      `Timed well into the deep pocket. The ${weather.label.toLowerCase()} turf slowed it down a fraction — they scamper back for three.`,
    ]);
  } else if (outcome === 'two') {
    headline = 'Two Runs';
    text = pick([
      `Worked smoothly into the gap off a ${plan.speedKmh} km/h ${deliveryName}. Quick call between the wickets for an easy pair.`,
      `Good control against ${swingText}. Driven into the deep and collected comfortably after a brace.`,
    ]);
  } else if (outcome === 'single') {
    headline = 'Single';
    text = pick([
      `Rotated cleanly with a ${timingQuality === 'good' ? 'tidy' : 'hurried'} ${shotName} off a ${deliveryName}. Keeps the scoreboard ticking.`,
      `Nudged into mid-wicket off the ${pitch.label.toLowerCase()} pitch. Smart single to take the pressure off.`,
      `Soft hands beat the dive from short cover ${weatherNote}. Just the one.`,
    ]);
  } else {
    // dot ball
    headline = timingQuality === 'miss' ? 'Dot · Beaten' : 'Dot Ball';
    if (timingQuality === 'miss') {
      text = pick([
        `Whizzes past the outside edge! ${plan.speedKmh} km/h ${deliveryName} with ${swingText} ${weatherNote} — barely misses off stump.`,
        `Play and a miss! Tremendous movement off the ${pitch.label.toLowerCase()} strip leaves the batter grasping at air.`,
      ]);
    } else if (shot === 'defend') {
      text = pick([
        `Solid forward defence right under the eyes, respecting the ${swingText} ${weatherNote}.`,
        `Watchful dead-bat block to a sharp ${plan.speedKmh} km/h ${deliveryName}. Zero risk taken.`,
      ]);
    } else {
      text = pick([
        `Punched straight to the fielder at extra cover. Pressure builds after a tidy dot delivery.`,
        `Mistimed ${timingQuality === 'early' ? 'slightly early' : 'a touch late'} on the ${pitch.label.toLowerCase()} surface — no run taken.`,
      ]);
    }
  }

  // Append chase context when tight
  const ballsLeft = match.maxOvers * 6 - nextBallsBowled;
  const runsNeeded = match.target - nextRuns;
  if (runsNeeded <= 0) {
    text += ` Match sealed with ${ballsLeft} ball${ballsLeft === 1 ? '' : 's'} to spare!`;
  } else if (ballsLeft > 0 && ballsLeft <= 4 && runsNeeded <= 18) {
    text += ` ${runsNeeded} needed from ${ballsLeft} ball${ballsLeft === 1 ? '' : 's'}.`;
  }

  return { headline, text };
}

export function generateOverSummary(
  overNumber: number,
  overRuns: number,
  overWickets: number,
  weatherId: WeatherId,
): CommentaryResult {
  const weather = WEATHER_CONFIGS[weatherId];
  return {
    headline: `End of Over ${overNumber}`,
    text: `${overRuns} run${overRuns === 1 ? '' : 's'} and ${overWickets} wicket${overWickets === 1 ? '' : 's'} from over ${overNumber} under ${weather.label.toLowerCase()} skies. Bowlers rotating ends for the next spell.`,
  };
}
