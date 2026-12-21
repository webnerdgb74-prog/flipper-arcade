import {
  Bumper,
  DropTarget,
  Flipper,
  RolloverLane,
  SaucerTarget,
  Slingshot,
  Spinner,
  Vec2,
  WallSegment,
} from './types';

export const TABLE_W = 540;
export const TABLE_H = 920;
export const PLAY_LEFT = 24;
export const PLAY_RIGHT = 472;
export const PLAY_CX = (PLAY_LEFT + PLAY_RIGHT) / 2; // 248
export const PLUNGER_WALL_X = 472;
export const PLUNGER_RIGHT_X = 516;
export const PLUNGER_CENTER_X = (PLUNGER_WALL_X + PLUNGER_RIGHT_X) / 2; // 494
export const PLUNGER_REST_Y = 836;
export const BALL_RADIUS = 11;

export const ARCH_CX = 270;
export const ARCH_CY = 270;
export const ARCH_R = 246;

function buildArcSegments(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number,
  steps: number,
  kind: WallSegment['kind'] = 'rail',
  restitution = 0.55
): WallSegment[] {
  const segs: WallSegment[] = [];
  for (let i = 0; i < steps; i++) {
    const a1 = startAngle + ((endAngle - startAngle) * i) / steps;
    const a2 = startAngle + ((endAngle - startAngle) * (i + 1)) / steps;
    segs.push({
      x1: cx + Math.cos(a1) * r,
      y1: cy + Math.sin(a1) * r,
      x2: cx + Math.cos(a2) * r,
      y2: cy + Math.sin(a2) * r,
      restitution,
      kind,
    });
  }
  return segs;
}

function makeDropTarget(
  id: string,
  bank: 'left' | 'right',
  label: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  normalTowardCenterX: number
): DropTarget {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  let nx = -dy / len;
  let ny = dx / len;
  if (Math.sign(nx) !== Math.sign(normalTowardCenterX)) {
    nx = -nx;
    ny = -ny;
  }
  return { id, bank, label, x1, y1, x2, y2, nx, ny, down: false, flash: 0 };
}

export function createWalls(): WallSegment[] {
  const walls: WallSegment[] = [];

  // 1. Semicircular outer dome arch (from left tangent x=24,y=270 over top to right tangent x=516,y=270)
  walls.push(...buildArcSegments(ARCH_CX, ARCH_CY, ARCH_R, Math.PI, 2 * Math.PI, 44, 'rail', 0.52));

  // 2. Outer vertical cabinet walls
  walls.push(
    // Left main wall down to drain apron
    { x1: PLAY_LEFT, y1: 270, x2: PLAY_LEFT, y2: 758, restitution: 0.55, kind: 'wood' },
    // Right plunger outer wall
    { x1: PLUNGER_RIGHT_X, y1: 270, x2: PLUNGER_RIGHT_X, y2: 882, restitution: 0.45, kind: 'wood' },
    // Plunger floor (safety stop below spring)
    { x1: PLUNGER_WALL_X, y1: 882, x2: PLUNGER_RIGHT_X, y2: 882, restitution: 0.25, kind: 'wood' }
  );

  // 3. Plunger inner divider wall (x=472, y=214..882)
  walls.push({ x1: PLUNGER_WALL_X, y1: 214, x2: PLUNGER_WALL_X, y2: 882, restitution: 0.55, kind: 'rail' });

  // 4. Rounded cap on top of divider to prevent flat edge traps
  walls.push(...buildArcSegments(PLUNGER_WALL_X + 1, 214, 2, Math.PI, 2 * Math.PI, 6, 'rail', 0.55));

  // 5. One-way gate at top of shooter lane: lets ball travel LEFT into playfield, blocks travel RIGHT
  const archYAtGate = ARCH_CY - Math.sqrt(Math.max(0, ARCH_R * ARCH_R - (PLUNGER_WALL_X - ARCH_CX) ** 2));
  walls.push({
    x1: PLUNGER_WALL_X,
    y1: archYAtGate + 1,
    x2: PLUNGER_WALL_X,
    y2: 213,
    restitution: 0.45,
    kind: 'oneway',
    // Allowed motion is negative X (from shooter lane into main playfield)
    allowNormal: { x: -1, y: 0 },
  });

  // 6. Upper left inner curved cheek deflector (guides balls cleanly down toward spinner/drop targets)
  walls.push(...buildArcSegments(112, 260, 56, Math.PI, Math.PI * 1.48, 12, 'rubber', 0.65));
  walls.push({ x1: 56, y1: 260, x2: 56, y2: 288, restitution: 0.6, kind: 'rubber' });

  // 7. Upper-left & mid-left sculpt rail (frames the drop target bank recess)
  walls.push(
    { x1: PLAY_LEFT, y1: 382, x2: 52, y2: 404, restitution: 0.65, kind: 'rubber' },
    { x1: 52, y1: 404, x2: 78, y2: 526, restitution: 0.55, kind: 'wood' },
    { x1: 78, y1: 526, x2: PLAY_LEFT, y2: 568, restitution: 0.65, kind: 'rubber' }
  );

  // 8. Upper-right sculpt guide (funnels right-side balls toward drop bank or mini-flipper)
  walls.push(
    { x1: PLUNGER_WALL_X, y1: 266, x2: 444, y2: 294, restitution: 0.65, kind: 'rubber' },
    { x1: 444, y1: 294, x2: 416, y2: 402, restitution: 0.55, kind: 'wood' },
    { x1: 416, y1: 402, x2: 448, y2: 432, restitution: 0.65, kind: 'rubber' },
    // Short feed rail onto upper right mini-flipper pivot (452, 468)
    { x1: PLUNGER_WALL_X, y1: 432, x2: 452, y2: 468, restitution: 0.35, kind: 'wire' }
  );

  // 9. Right wall below mini-flipper returns smoothly toward outer wall
  walls.push({ x1: PLUNGER_WALL_X, y1: 556, x2: 456, y2: 586, restitution: 0.62, kind: 'rubber' });

  // 10. Top Rollover Lane Fins ("S-U-N") — 4 fins creating 3 wide lanes (39px each)
  const finXs = [190, 229, 267, 306];
  for (const fx of finXs) {
    walls.push(
      { x1: fx - 3, y1: 152, x2: fx - 3, y2: 204, restitution: 0.55, kind: 'wire' },
      { x1: fx + 3, y1: 152, x2: fx + 3, y2: 204, restitution: 0.55, kind: 'wire' }
    );
    walls.push(...buildArcSegments(fx, 152, 3, Math.PI, 2 * Math.PI, 6, 'wire', 0.6));
    walls.push(...buildArcSegments(fx, 204, 3, 0, Math.PI, 6, 'wire', 0.6));
  }

  // 11. Inlane / Outlane brass wireform dividers (exact tangent continuity to main flipper pivots!)
  // Left outlane width = 64 - 24 = 40px; Left flipper pivot = (152, 796), slope = (796-752)/(152-64) = 0.50
  walls.push(
    { x1: 64, y1: 620, x2: 64, y2: 752, restitution: 0.48, kind: 'wire' },
    { x1: 64, y1: 752, x2: 152, y2: 796, restitution: 0.32, kind: 'wire' }
  );
  walls.push(...buildArcSegments(64, 620, 4, Math.PI, 2 * Math.PI, 6, 'rubber', 0.72));

  // Right outlane width = 472 - 432 = 40px; Right flipper pivot = (344, 796)
  walls.push(
    { x1: 432, y1: 620, x2: 432, y2: 752, restitution: 0.48, kind: 'wire' },
    { x1: 432, y1: 752, x2: 344, y2: 796, restitution: 0.32, kind: 'wire' }
  );
  walls.push(...buildArcSegments(432, 620, 4, Math.PI, 2 * Math.PI, 6, 'rubber', 0.72));

  // 12. Bottom Apron Drain Funnels
  walls.push(
    { x1: PLAY_LEFT, y1: 758, x2: 192, y2: 878, restitution: 0.28, kind: 'apron' },
    { x1: PLUNGER_WALL_X, y1: 758, x2: 304, y2: 878, restitution: 0.28, kind: 'apron' }
  );

  // 13. Slingshot passive rear/bottom walls (active front diagonals are handled via Slingshot entities)
  walls.push(
    // Left slingshot back + bottom
    { x1: 104, y1: 598, x2: 104, y2: 696, restitution: 0.58, kind: 'rubber' },
    { x1: 104, y1: 696, x2: 164, y2: 726, restitution: 0.58, kind: 'rubber' },
    // Right slingshot back + bottom
    { x1: 392, y1: 598, x2: 392, y2: 696, restitution: 0.58, kind: 'rubber' },
    { x1: 392, y1: 696, x2: 332, y2: 726, restitution: 0.58, kind: 'rubber' }
  );

  return walls;
}

export function createBumpers(): Bumper[] {
  return [
    {
      id: 'b-left',
      x: 194,
      y: 308,
      radius: 26,
      color: 'vermilion',
      points: 1500,
      kickSpeed: 640,
      pulse: 0,
    },
    {
      id: 'b-right',
      x: 302,
      y: 308,
      radius: 26,
      color: 'amber',
      points: 1500,
      kickSpeed: 640,
      pulse: 0,
    },
    {
      id: 'b-center',
      x: PLAY_CX,
      y: 388,
      radius: 27,
      color: 'teal',
      points: 2000,
      kickSpeed: 660,
      pulse: 0,
    },
  ];
}

export function createSlingshots(): Slingshot[] {
  const leftNormal = normalize({ x: 696 - 598, y: -(164 - 104) }); // Wait: edge is (104,598)->(164,726)
  // Edge vector: (60, 128). Up-right normal: (128, -60)
  const ln = normalize({ x: 128, y: -60 });
  // Right edge: (392,598)->(332,726). Up-left normal: (-128, -60)
  const rn = normalize({ x: -128, y: -60 });
  void leftNormal;
  return [
    {
      id: 'sling-left',
      side: 'left',
      p1: { x: 104, y: 598 },
      p2: { x: 164, y: 726 },
      p3: { x: 104, y: 696 },
      kickNormal: ln,
      kickSpeed: 680,
      points: 750,
      pulse: 0,
    },
    {
      id: 'sling-right',
      side: 'right',
      p1: { x: 392, y: 598 },
      p2: { x: 332, y: 726 },
      p3: { x: 392, y: 696 },
      kickNormal: rn,
      kickSpeed: 680,
      points: 750,
      pulse: 0,
    },
  ];
}

export function createDropTargets(): DropTarget[] {
  return [
    // Left bank: O - R - B angled along (64, 410) -> (89, 520)
    makeDropTarget('dt-o', 'left', 'O', 61, 412, 68, 444, 1),
    makeDropTarget('dt-r', 'left', 'R', 70, 450, 77, 482, 1),
    makeDropTarget('dt-b', 'left', 'B', 79, 488, 86, 520, 1),

    // Right bank: A - R - C angled along (432, 300) -> (404, 398)
    makeDropTarget('dt-a', 'right', 'A', 432, 300, 424, 329, -1),
    makeDropTarget('dt-r2', 'right', 'R', 422, 335, 414, 364, -1),
    makeDropTarget('dt-c', 'right', 'C', 412, 370, 404, 399, -1),
  ];
}

export function createRollovers(): RolloverLane[] {
  return [
    { id: 'ro-s', label: 'S', x: 209.5, y: 178, radius: 13, lit: false, flash: 0, cooldown: 0 },
    { id: 'ro-u', label: 'U', x: 248, y: 178, radius: 13, lit: false, flash: 0, cooldown: 0 },
    { id: 'ro-n', label: 'N', x: 286.5, y: 178, radius: 13, lit: false, flash: 0, cooldown: 0 },
  ];
}

export function createSpinner(): Spinner {
  return {
    id: 'sp-left',
    x: 42,
    y: 332,
    halfWidth: 16,
    angle: 0,
    angularVel: 0,
    accumulatedTurns: 0,
    flash: 0,
  };
}

export function createSaucer(): SaucerTarget {
  return {
    id: 'saucer-sun',
    x: PLAY_CX,
    y: 478,
    radius: 22,
    pulse: 0,
    cooldown: 0,
  };
}

export function createFlippers(): Flipper[] {
  return [
    {
      id: 'flip-left',
      side: 'left',
      pivot: { x: 152, y: 796 },
      length: 78,
      baseRadius: 11,
      tipRadius: 6.5,
      restAngle: 0.46,
      activeAngle: -0.52,
      angle: 0.46,
      prevAngle: 0.46,
      angularVel: 0,
      pressed: false,
    },
    {
      id: 'flip-right',
      side: 'right',
      pivot: { x: 344, y: 796 },
      length: 78,
      baseRadius: 11,
      tipRadius: 6.5,
      restAngle: Math.PI - 0.46,
      activeAngle: Math.PI + 0.52,
      angle: Math.PI - 0.46,
      prevAngle: Math.PI - 0.46,
      angularVel: 0,
      pressed: false,
    },
    {
      id: 'flip-upper-right',
      side: 'right',
      pivot: { x: 452, y: 468 },
      length: 56,
      baseRadius: 9,
      tipRadius: 5.5,
      restAngle: Math.PI - 0.36,
      activeAngle: Math.PI + 0.52,
      angle: Math.PI - 0.36,
      prevAngle: Math.PI - 0.36,
      angularVel: 0,
      pressed: false,
      isUpper: true,
    },
  ];
}

function normalize(v: Vec2): Vec2 {
  const len = Math.hypot(v.x, v.y) || 1;
  return { x: v.x / len, y: v.y / len };
}
