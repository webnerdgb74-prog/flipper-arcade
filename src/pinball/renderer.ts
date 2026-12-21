import {
  ARCH_CX,
  ARCH_CY,
  ARCH_R,
  PLAY_CX,
  PLAY_LEFT,
  PLUNGER_CENTER_X,
  PLUNGER_REST_Y,
  PLUNGER_RIGHT_X,
  PLUNGER_WALL_X,
  TABLE_H,
  TABLE_W,
} from './table';
import {
  Ball,
  Bumper,
  DropTarget,
  Flipper,
  FloatingCallout,
  GamePhase,
  Particle,
  RolloverLane,
  SaucerTarget,
  Slingshot,
  Spinner,
} from './types';

export interface RenderState {
  phase: GamePhase;
  time: number;
  balls: Ball[];
  bumpers: Bumper[];
  slingshots: Slingshot[];
  dropTargets: DropTarget[];
  rollovers: RolloverLane[];
  spinner: Spinner;
  saucer: SaucerTarget;
  flippers: Flipper[];
  particles: Particle[];
  callouts: FloatingCallout[];
  multiplier: number;
  ballSaveTimer: number;
  lockLit: boolean;
  lockedCount: number;
  multiballActive: boolean;
  tilted: boolean;
  tiltWarnings: number;
  plungerCharge: number;
  shakeX: number;
  shakeY: number;
  flashAlpha: number;
  flashColor: string;
}

const BUMPER_COLORS = {
  vermilion: {
    rim: '#ff907f',
    cap: '#df433a',
    deep: '#781915',
    glow: 'rgba(235, 78, 66, 0.72)',
    ring: '#ffd6a5',
  },
  amber: {
    rim: '#ffe49e',
    cap: '#e99b23',
    deep: '#7b4305',
    glow: 'rgba(245, 169, 44, 0.76)',
    ring: '#fff1cc',
  },
  teal: {
    rim: '#9ef2e6',
    cap: '#27ab9c',
    deep: '#0b4e47',
    glow: 'rgba(54, 198, 182, 0.72)',
    ring: '#e6fffb',
  },
};

export class PinballRenderer {
  private playfieldImg: HTMLImageElement | null = null;
  private playfieldReady = false;
  private marqueeBulbs: Array<{ x: number; y: number }> = [];

  constructor(playfieldUrl: string) {
    if (typeof Image !== 'undefined') {
      const img = new Image();
      img.onload = () => {
        this.playfieldImg = img;
        this.playfieldReady = true;
      };
      img.src = playfieldUrl;
    }

    // Precompute warm incandescent marquee bulbs along the dome arch & upper lanes
    const bulbCount = 15;
    for (let i = 0; i < bulbCount; i++) {
      const a = Math.PI + (Math.PI * (i + 0.5)) / bulbCount;
      this.marqueeBulbs.push({
        x: ARCH_CX + Math.cos(a) * (ARCH_R - 12),
        y: ARCH_CY + Math.sin(a) * (ARCH_R - 12),
      });
    }
  }

  public render(ctx: CanvasRenderingContext2D, state: RenderState): void {
    ctx.save();

    // Clear with deep espresso wood floor
    ctx.fillStyle = '#0e0b09';
    ctx.fillRect(0, 0, TABLE_W, TABLE_H);

    // Subtle physical table shake on bumper/nudge hits
    ctx.translate(state.shakeX, state.shakeY);

    // Clip inner playfield shape (semicircular top arch + rectangle)
    ctx.save();
    this.tracePlayfieldClip(ctx);
    ctx.clip();

    // 1. Playfield enamel base artwork
    this.drawPlayfieldSurface(ctx, state);

    // 2. Recessed backlit glass inserts
    this.drawInserts(ctx, state);

    // 3. Ambient dome marquee lights
    this.drawMarqueeBulbs(ctx, state);

    // 4. Sculpted side trim, wood walls, wireform rails, and divider
    this.drawArchitecture(ctx, state);

    // 5. Center solar saucer
    this.drawSaucer(ctx, state.saucer, state);

    // 6. Rollover lanes (S-U-N)
    this.drawRollovers(ctx, state.rollovers, state.time);

    // 7. Left spinner gate
    this.drawSpinner(ctx, state.spinner);

    // 8. Drop targets (left & right banks)
    this.drawDropTargets(ctx, state.dropTargets);

    // 9. Slingshots
    this.drawSlingshots(ctx, state.slingshots, state.time);

    // 10. Pop bumpers
    this.drawBumpers(ctx, state.bumpers, state.time);

    // 11. Plunger lane coil spring
    this.drawPlunger(ctx, state.plungerCharge, state.time);

    // 12. Bottom metal apron covering lower drain flanks
    this.drawApron(ctx, state);

    // 13. Flippers (main left, main right, upper right)
    this.drawFlippers(ctx, state.flippers);

    // 14. Chrome steel balls + motion trails + grounded shadows
    this.drawBalls(ctx, state.balls, state.multiballActive);

    // 15. Particles & shockwave rings
    this.drawParticles(ctx, state.particles);

    // 16. Screen-wide subtle incandescent flash (multiball / bumper combo)
    if (state.flashAlpha > 0.01) {
      ctx.fillStyle = state.flashColor;
      ctx.globalAlpha = state.flashAlpha;
      ctx.fillRect(0, 0, TABLE_W, TABLE_H);
      ctx.globalAlpha = 1;
    }

    // 17. Tilt blackout tint
    if (state.tilted) {
      ctx.fillStyle = 'rgba(18, 8, 6, 0.45)';
      ctx.fillRect(0, 0, TABLE_W, TABLE_H);
    }

    // 18. Glass top subtle diagonal reflection & warm studio vignette
    this.drawGlassSheen(ctx);

    // 19. Floating score callouts
    this.drawCallouts(ctx, state.callouts);

    ctx.restore(); // end playfield clip

    // Outer brass arch rim frame
    this.drawOuterBezel(ctx);

    ctx.restore();
  }

  private tracePlayfieldClip(ctx: CanvasRenderingContext2D): void {
    ctx.beginPath();
    ctx.arc(ARCH_CX, ARCH_CY, ARCH_R, Math.PI, 2 * Math.PI);
    ctx.lineTo(PLUNGER_RIGHT_X, TABLE_H);
    ctx.lineTo(PLAY_LEFT, TABLE_H);
    ctx.closePath();
  }

  private drawPlayfieldSurface(ctx: CanvasRenderingContext2D, state: RenderState): void {
    // Rich cobalt fallback gradient
    const bg = ctx.createLinearGradient(0, 0, 0, TABLE_H);
    bg.addColorStop(0, '#0a1829');
    bg.addColorStop(0.45, '#10243d');
    bg.addColorStop(1, '#091422');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, TABLE_W, TABLE_H);

    // Draw generated Art Deco sunburst enamel artwork centered on main playfield
    if (this.playfieldReady && this.playfieldImg) {
      ctx.save();
      ctx.globalAlpha = 0.72;
      // Fit generously to cover main playfield centered around PLAY_CX (248) and y=478
      const drawW = 540;
      const drawH = 760;
      ctx.drawImage(this.playfieldImg, PLAY_CX - drawW / 2, 478 - drawH / 2, drawW, drawH);
      ctx.restore();
    }

    // Calibrated midnight navy glaze so chrome ball & cream inserts stay super readable
    const glaze = ctx.createRadialGradient(PLAY_CX, 460, 70, PLAY_CX, 460, 490);
    glaze.addColorStop(0, state.multiballActive ? 'rgba(30, 18, 8, 0.28)' : 'rgba(9, 21, 38, 0.26)');
    glaze.addColorStop(0.55, 'rgba(8, 17, 30, 0.44)');
    glaze.addColorStop(1, 'rgba(4, 9, 17, 0.78)');
    ctx.fillStyle = glaze;
    ctx.fillRect(0, 0, TABLE_W, TABLE_H);

    // Warm shooter lane wood track
    const laneGrad = ctx.createLinearGradient(PLUNGER_WALL_X, 0, PLUNGER_RIGHT_X, 0);
    laneGrad.addColorStop(0, '#18100a');
    laneGrad.addColorStop(0.5, '#2b1d13');
    laneGrad.addColorStop(1, '#140d08');
    ctx.fillStyle = laneGrad;
    ctx.fillRect(PLUNGER_WALL_X, 216, PLUNGER_RIGHT_X - PLUNGER_WALL_X, TABLE_H - 216);

    // Subtle brass lane chevrons inside plunger lane
    ctx.save();
    ctx.strokeStyle = 'rgba(229, 190, 103, 0.22)';
    ctx.lineWidth = 2;
    for (let y = 340; y <= 760; y += 52) {
      ctx.beginPath();
      ctx.moveTo(PLUNGER_CENTER_X - 8, y + 6);
      ctx.lineTo(PLUNGER_CENTER_X, y - 4);
      ctx.lineTo(PLUNGER_CENTER_X + 8, y + 6);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawInserts(ctx: CanvasRenderingContext2D, state: RenderState): void {
    const t = state.time;
    const isAttract = state.phase === 'TITLE_MENU';

    // 1. Directional shot chevron arrows (left orbit, right drop targets, center lock)
    const arrowPulse = isAttract
      ? (Math.sin(t * 4) + 1) * 0.5
      : state.lockLit
        ? (Math.sin(t * 10) + 1) * 0.5
        : 0.22 + (Math.sin(t * 3) + 1) * 0.14;

    // Left spinner orbit chevron
    this.drawChevronInsert(ctx, 42, 410, -Math.PI / 2, '#f5a623', 0.35 + 0.5 * ((Math.sin(t * 3.5) + 1) * 0.5));
    // Center compass lock arrow
    this.drawChevronInsert(ctx, PLAY_CX, 576, -Math.PI / 2, state.lockLit ? '#ffd166' : '#e05a47', arrowPulse);
    this.drawChevronInsert(ctx, PLAY_CX, 610, -Math.PI / 2, state.lockLit ? '#ffd166' : '#e05a47', arrowPulse * 0.78);

    // 2. Multiplier jewels arc right below the center saucer
    const mults = [2, 3, 4, 5];
    const arcAngles = [Math.PI * 0.68, Math.PI * 0.56, Math.PI * 0.44, Math.PI * 0.32];
    mults.forEach((m, i) => {
      const a = arcAngles[i];
      const ix = PLAY_CX + Math.cos(a) * 185;
      const iy = 474 + Math.sin(a) * 185 - 22;
      const lit = isAttract
        ? Math.floor(t * 5) % 4 === i
        : state.multiplier >= m;
      this.drawRoundInsert(ctx, ix, iy, 16, `${m}×`, lit, '#f5a623', '#fff5d6');
    });

    // 3. Center LOCK indicator badge
    const lockFlash = state.lockLit ? Math.sin(t * 10) > -0.2 : false;
    this.drawRectInsert(
      ctx,
      PLAY_CX,
      542,
      78,
      24,
      state.multiballActive ? 'MULTIBALL' : state.lockLit ? 'LOCK LIT' : `LOCK ${state.lockedCount}/2`,
      state.multiballActive || lockFlash || (isAttract && Math.sin(t * 2.5) > 0),
      state.multiballActive ? '#df433a' : '#e9a92a'
    );

    // 4. BALL SAVE diamond between main flippers
    const saveVisible =
      state.ballSaveTimer > 3 ||
      (state.ballSaveTimer > 0 && Math.floor(t * 12) % 2 === 0) ||
      (isAttract && Math.floor(t * 2) % 2 === 0);
    ctx.save();
    ctx.translate(PLAY_CX, 744);
    ctx.rotate(Math.PI / 4);
    if (saveVisible) {
      ctx.shadowColor = '#f5a623';
      ctx.shadowBlur = 16;
    }
    ctx.fillStyle = saveVisible ? '#ffd166' : 'rgba(20, 28, 40, 0.85)';
    ctx.strokeStyle = saveVisible ? '#fff4cf' : 'rgba(229, 190, 103, 0.45)';
    ctx.lineWidth = 2;
    ctx.fillRect(-13, -13, 26, 26);
    ctx.strokeRect(-13, -13, 26, 26);
    ctx.restore();

    ctx.save();
    ctx.font = '700 8px "DM Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = saveVisible ? '#1c1205' : 'rgba(245, 239, 226, 0.45)';
    ctx.fillText('SAVE', PLAY_CX, 744);
    ctx.restore();
  }

  private drawChevronInsert(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    angle: number,
    color: string,
    intensity: number
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle + Math.PI / 2);
    if (intensity > 0.4) {
      ctx.shadowColor = color;
      ctx.shadowBlur = 12 * intensity;
    }
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(13, 4);
    ctx.lineTo(6, 4);
    ctx.lineTo(0, -3);
    ctx.lineTo(-6, 4);
    ctx.lineTo(-13, 4);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.25 + intensity * 0.72;
    ctx.fill();
    ctx.globalAlpha = 0.8;
    ctx.strokeStyle = 'rgba(255, 244, 210, 0.6)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  private drawRoundInsert(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    label: string,
    lit: boolean,
    color: string,
    textLit: string
  ): void {
    ctx.save();
    if (lit) {
      ctx.shadowColor = color;
      ctx.shadowBlur = 16;
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = lit ? color : 'rgba(13, 24, 38, 0.9)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = lit ? '#fff2c2' : 'rgba(229, 190, 103, 0.42)';
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.font = '700 12px "Antonio", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = lit ? '#1a1106' : 'rgba(245, 239, 226, 0.45)';
    ctx.fillText(label, x, y + 1);
    if (lit) {
      // subtle dome highlight
      ctx.beginPath();
      ctx.arc(x - r * 0.26, y - r * 0.28, r * 0.35, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fill();
    }
    void textLit;
    ctx.restore();
  }

  private drawRectInsert(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    w: number,
    h: number,
    label: string,
    lit: boolean,
    color: string
  ): void {
    ctx.save();
    if (lit) {
      ctx.shadowColor = color;
      ctx.shadowBlur = 15;
    }
    ctx.fillStyle = lit ? color : 'rgba(12, 22, 36, 0.88)';
    ctx.strokeStyle = lit ? '#fff4cf' : 'rgba(229, 190, 103, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(cx - w / 2, cy - h / 2, w, h, 4);
    ctx.fill();
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.font = '700 11px "Antonio", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = lit ? '#170f04' : 'rgba(245, 239, 226, 0.52)';
    ctx.fillText(label, cx, cy + 0.5);
    ctx.restore();
  }

  private drawMarqueeBulbs(ctx: CanvasRenderingContext2D, state: RenderState): void {
    const t = state.time;
    const fast = state.multiballActive ? 14 : state.phase === 'TITLE_MENU' ? 7 : 3.5;
    this.marqueeBulbs.forEach((b, i) => {
      const wave = Math.sin(t * fast - i * 0.65);
      const lit = state.tilted ? false : state.multiballActive ? wave > -0.2 : wave > 0.35;
      ctx.save();
      if (lit) {
        ctx.shadowColor = state.multiballActive ? '#ff9944' : '#ffcf66';
        ctx.shadowBlur = 14;
      }
      ctx.beginPath();
      ctx.arc(b.x, b.y, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = lit ? '#fff1b8' : 'rgba(92, 66, 26, 0.55)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(229, 190, 103, 0.5)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    });
  }

  private drawArchitecture(ctx: CanvasRenderingContext2D, state: RenderState): void {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Subtle sculpted side wood plastics with brass edging
    this.drawPlasticGuide(ctx, [
      [PLAY_LEFT, 382],
      [52, 404],
      [78, 526],
      [PLAY_LEFT, 568],
    ]);

    this.drawPlasticGuide(ctx, [
      [PLUNGER_WALL_X, 266],
      [444, 294],
      [416, 402],
      [448, 432],
      [PLUNGER_WALL_X, 432],
    ]);

    this.drawPlasticGuide(ctx, [
      [PLUNGER_WALL_X, 556],
      [456, 586],
      [PLUNGER_WALL_X, 608],
    ]);

    // Upper left inner rubber cheek deflector
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 6;
    ctx.strokeStyle = '#e5be67';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(112, 260, 56, Math.PI, Math.PI * 1.48);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(56, 260);
    ctx.lineTo(56, 288);
    ctx.stroke();
    ctx.strokeStyle = '#df433a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(112, 260, 56, Math.PI, Math.PI * 1.48);
    ctx.stroke();
    ctx.restore();

    // Plunger inner divider wall (brushed chrome + brass rail)
    const divGrad = ctx.createLinearGradient(PLUNGER_WALL_X - 4, 0, PLUNGER_WALL_X + 4, 0);
    divGrad.addColorStop(0, '#6e5221');
    divGrad.addColorStop(0.5, '#f2d896');
    divGrad.addColorStop(1, '#4c3513');
    ctx.strokeStyle = divGrad;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(PLUNGER_WALL_X, 214);
    ctx.lineTo(PLUNGER_WALL_X, 882);
    ctx.stroke();

    // One-way gate wire at top of shooter lane
    const archYAtGate = ARCH_CY - Math.sqrt(Math.max(0, ARCH_R * ARCH_R - (PLUNGER_WALL_X - ARCH_CX) ** 2));
    ctx.strokeStyle = 'rgba(225, 232, 240, 0.52)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(PLUNGER_WALL_X, archYAtGate + 2);
    ctx.lineTo(PLUNGER_WALL_X, 212);
    ctx.stroke();
    ctx.setLineDash([]);

    // Top Rollover Lane Fins
    const finXs = [190, 229, 267, 306];
    for (const fx of finXs) {
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = 5;
      ctx.fillStyle = '#e8c46e';
      ctx.strokeStyle = '#604215';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(fx - 4, 148, 8, 60, 4);
      ctx.fill();
      ctx.stroke();

      // Tiny ivory jewel dot on each fin
      ctx.fillStyle = '#f8f2e2';
      ctx.beginPath();
      ctx.arc(fx, 156, 2, 0, Math.PI * 2);
      ctx.arc(fx, 200, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Upper-right mini-flipper feed rail
    this.drawWireRail(ctx, PLUNGER_WALL_X, 432, 452, 468);

    // Left & Right Inlane / Outlane chrome wireform guides
    this.drawWireRail(ctx, 64, 620, 64, 752);
    this.drawWireRail(ctx, 64, 752, 152, 796);
    this.drawWireRail(ctx, 432, 620, 432, 752);
    this.drawWireRail(ctx, 432, 752, 344, 796);

    // Brass rubber bumper caps atop lane separators
    for (const px of [64, 432]) {
      ctx.beginPath();
      ctx.arc(px, 620, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#df433a';
      ctx.fill();
      ctx.strokeStyle = '#f5dc9f';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }

    void state;
    ctx.restore();
  }

  private drawPlasticGuide(ctx: CanvasRenderingContext2D, pts: Array<[number, number]>): void {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    const grad = ctx.createLinearGradient(pts[0][0], pts[0][1], pts[1][0], pts[2][1]);
    grad.addColorStop(0, '#3d281a');
    grad.addColorStop(1, '#1d130c');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#d4a648';
    ctx.stroke();
    ctx.restore();
  }

  private drawWireRail(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number): void {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 5;
    ctx.shadowOffsetY = 3;
    ctx.strokeStyle = '#a48036';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#f6e2a9';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  private drawSaucer(ctx: CanvasRenderingContext2D, s: SaucerTarget, state: RenderState): void {
    const t = state.time;
    const glowing = state.lockLit || state.multiballActive || s.pulse > 0.05;
    ctx.save();
    ctx.translate(s.x, s.y);

    // Rotating dashed solar ring when LOCK is lit
    if (state.lockLit || state.multiballActive) {
      ctx.save();
      ctx.rotate(t * 1.4);
      ctx.strokeStyle = state.multiballActive ? '#ff9944' : '#ffd166';
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.arc(0, 0, s.radius + 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (glowing) {
      ctx.shadowColor = state.multiballActive ? '#df433a' : '#f5a623';
      ctx.shadowBlur = 22 + s.pulse * 18;
    }

    // Recessed saucer cup
    const grad = ctx.createRadialGradient(0, 0, 3, 0, 0, s.radius);
    grad.addColorStop(0, glowing ? '#fff4cf' : '#263a52');
    grad.addColorStop(0.55, glowing ? (state.multiballActive ? '#df433a' : '#d98a1c') : '#0d1a2c');
    grad.addColorStop(1, '#08101c');
    ctx.beginPath();
    ctx.arc(0, 0, s.radius, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.lineWidth = 3;
    ctx.strokeStyle = '#e5be67';
    ctx.stroke();

    // Solar compass star inside
    ctx.shadowBlur = 0;
    ctx.fillStyle = glowing ? '#fff9e6' : '#c89b3c';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? 11 : 4.5;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  private drawRollovers(ctx: CanvasRenderingContext2D, rollovers: RolloverLane[], time: number): void {
    for (const ro of rollovers) {
      const glow = ro.lit || ro.flash > 0.1;
      ctx.save();
      if (glow) {
        ctx.shadowColor = '#ffd166';
        ctx.shadowBlur = 14 + ro.flash * 10;
      }
      ctx.beginPath();
      ctx.arc(ro.x, ro.y, ro.radius, 0, Math.PI * 2);
      ctx.fillStyle = glow ? '#f5b02c' : 'rgba(12, 23, 38, 0.88)';
      ctx.fill();
      ctx.strokeStyle = glow ? '#fff5cf' : 'rgba(229, 190, 103, 0.48)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.font = '700 13px "Antonio", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = glow ? '#1c1205' : 'rgba(245, 239, 226, 0.58)';
      ctx.fillText(ro.label, ro.x, ro.y + 0.5);
      ctx.restore();
    }
    void time;
  }

  private drawSpinner(ctx: CanvasRenderingContext2D, sp: Spinner): void {
    const faceScale = Math.abs(Math.cos(sp.angle));
    ctx.save();
    ctx.translate(sp.x, sp.y);

    // Bracket posts
    ctx.fillStyle = '#c89b3c';
    ctx.fillRect(-sp.halfWidth - 3, -3, 4, 6);
    ctx.fillRect(sp.halfWidth - 1, -3, 4, 6);

    // Spinning brass plate foreshortened by cosine of spin angle
    if (sp.flash > 0.05) {
      ctx.shadowColor = '#ffd166';
      ctx.shadowBlur = 14 * sp.flash;
    }
    const thickness = Math.max(2.5, faceScale * 12);
    ctx.fillStyle = sp.flash > 0.2 ? '#fff0bd' : '#e5be67';
    ctx.strokeStyle = '#604215';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-sp.halfWidth, -thickness / 2, sp.halfWidth * 2, thickness, 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  private drawDropTargets(ctx: CanvasRenderingContext2D, targets: DropTarget[]): void {
    for (const dt of targets) {
      ctx.save();
      if (dt.down) {
        // Recessed empty slot
        ctx.strokeStyle = 'rgba(229, 190, 103, 0.28)';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(dt.x1, dt.y1);
        ctx.lineTo(dt.x2, dt.y2);
        ctx.stroke();
      } else {
        // Standing ivory/vermilion enameled drop target
        ctx.shadowColor = dt.flash > 0 ? '#ffd166' : 'rgba(0,0,0,0.6)';
        ctx.shadowBlur = dt.flash > 0 ? 14 : 6;
        ctx.strokeStyle = dt.bank === 'left' ? '#df433a' : '#2ea99b';
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(dt.x1, dt.y1);
        ctx.lineTo(dt.x2, dt.y2);
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#f8f0dc';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(dt.x1, dt.y1);
        ctx.lineTo(dt.x2, dt.y2);
        ctx.stroke();

        const mx = (dt.x1 + dt.x2) / 2;
        const my = (dt.y1 + dt.y2) / 2;
        ctx.fillStyle = '#18100a';
        ctx.font = '700 8px "DM Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(dt.label, mx, my);
      }
      ctx.restore();
    }
  }

  private drawSlingshots(ctx: CanvasRenderingContext2D, slingshots: Slingshot[], time: number): void {
    void time;
    for (const s of slingshots) {
      ctx.save();
      const lit = s.pulse > 0.05;
      if (lit) {
        ctx.shadowColor = '#f5a623';
        ctx.shadowBlur = 22 * s.pulse;
      } else {
        ctx.shadowColor = 'rgba(0,0,0,0.65)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetY = 4;
      }

      // Main enameled slingshot housing
      ctx.beginPath();
      ctx.moveTo(s.p1.x, s.p1.y);
      ctx.lineTo(s.p2.x, s.p2.y);
      ctx.lineTo(s.p3.x, s.p3.y);
      ctx.closePath();

      const grad = ctx.createLinearGradient(s.p1.x, s.p1.y, s.p2.x, s.p2.y);
      grad.addColorStop(0, lit ? '#ffdd88' : '#b8352f');
      grad.addColorStop(0.55, lit ? '#f59e0b' : '#241712');
      grad.addColorStop(1, '#1a110b');
      ctx.fillStyle = grad;
      ctx.fill();

      // White/cream rubber band outline
      ctx.lineWidth = 6;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = lit ? '#fff5cf' : '#ede4ce';
      ctx.stroke();

      // Inner brass trim
      ctx.shadowBlur = 0;
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#c89b3c';
      ctx.stroke();

      // Active diagonal bright vermilion rubber band accent
      ctx.strokeStyle = lit ? '#fffbe6' : '#df433a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(s.p1.x, s.p1.y);
      ctx.lineTo(s.p2.x, s.p2.y);
      ctx.stroke();

      // Three brass corner dome posts
      for (const p of [s.p1, s.p2, s.p3]) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = '#f3d792';
        ctx.fill();
        ctx.strokeStyle = '#4e3512';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawBumpers(ctx: CanvasRenderingContext2D, bumpers: Bumper[], time: number): void {
    void time;
    for (const b of bumpers) {
      const palette = BUMPER_COLORS[b.color];
      const scale = 1 + b.pulse * 0.14;

      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.scale(scale, scale);

      // Grounded shadow + tungsten hit bloom
      if (b.pulse > 0.04) {
        const bloom = ctx.createRadialGradient(0, 0, b.radius * 0.4, 0, 0, b.radius * 2.2);
        bloom.addColorStop(0, palette.glow);
        bloom.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = bloom;
        ctx.beginPath();
        ctx.arc(0, 0, b.radius * 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.shadowColor = 'rgba(0,0,0,0.7)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 5;

      // Chrome/brass outer skirt ring
      const skirt = ctx.createRadialGradient(-6, -6, 4, 0, 0, b.radius + 3);
      skirt.addColorStop(0, '#fff2c9');
      skirt.addColorStop(0.65, '#c89b3c');
      skirt.addColorStop(1, '#583b12');
      ctx.beginPath();
      ctx.arc(0, 0, b.radius + 2.5, 0, Math.PI * 2);
      ctx.fillStyle = skirt;
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      // Glowing enameled pop bumper dome
      const cap = ctx.createRadialGradient(-7, -8, 2, 0, 0, b.radius - 2);
      cap.addColorStop(0, b.pulse > 0.1 ? '#ffffff' : palette.rim);
      cap.addColorStop(0.45, palette.cap);
      cap.addColorStop(1, palette.deep);
      ctx.beginPath();
      ctx.arc(0, 0, b.radius - 2.5, 0, Math.PI * 2);
      ctx.fillStyle = cap;
      ctx.fill();

      // Art Deco ring & sunburst center
      ctx.strokeStyle = palette.ring;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, b.radius * 0.56, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = b.pulse > 0.15 ? '#ffffff' : palette.ring;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const rad = i % 2 === 0 ? 10 : 4;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }
  }

  private drawPlunger(ctx: CanvasRenderingContext2D, charge: number, time: number): void {
    const pullOffset = charge * 42;
    const headY = PLUNGER_REST_Y + pullOffset;
    const bottomY = 892;

    ctx.save();

    // Spring charge indicator glow along lane edge
    if (charge > 0.02) {
      const glow = ctx.createLinearGradient(0, bottomY, 0, headY - 40);
      glow.addColorStop(0, 'rgba(223, 67, 58, 0.45)');
      glow.addColorStop(1, 'rgba(245, 190, 80, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(PLUNGER_WALL_X + 3, headY - 36, PLUNGER_RIGHT_X - PLUNGER_WALL_X - 6, bottomY - headY + 36);
    }

    // Coiled steel spring
    ctx.strokeStyle = '#c8c3b8';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    const coils = 8;
    for (let i = 0; i <= coils; i++) {
      const frac = i / coils;
      const y = headY + 8 + frac * Math.max(8, bottomY - (headY + 8));
      const x = PLUNGER_CENTER_X + (i % 2 === 0 ? -9 : 9);
      if (i === 0) ctx.moveTo(PLUNGER_CENTER_X, headY + 8);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Plunger rod
    ctx.fillStyle = '#9aa1ab';
    ctx.fillRect(PLUNGER_CENTER_X - 3, headY + 6, 6, Math.max(10, bottomY - headY));

    // Brass plunger head with vermilion rubber tip
    ctx.fillStyle = '#e5be67';
    ctx.fillRect(PLUNGER_CENTER_X - 13, headY + 1, 26, 7);
    ctx.fillStyle = '#df433a';
    ctx.beginPath();
    ctx.roundRect(PLUNGER_CENTER_X - 11, headY - 5, 22, 7, 2);
    ctx.fill();

    void time;
    ctx.restore();
  }

  private drawApron(ctx: CanvasRenderingContext2D, state: RenderState): void {
    void state;
    ctx.save();
    // Left drain apron plate
    const leftGrad = ctx.createLinearGradient(24, 758, 192, 920);
    leftGrad.addColorStop(0, '#2a1d14');
    leftGrad.addColorStop(1, '#120c08');
    ctx.fillStyle = leftGrad;
    ctx.beginPath();
    ctx.moveTo(PLAY_LEFT, 758);
    ctx.lineTo(192, 878);
    ctx.lineTo(192, TABLE_H);
    ctx.lineTo(PLAY_LEFT, TABLE_H);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#c89b3c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(PLAY_LEFT, 758);
    ctx.lineTo(192, 878);
    ctx.stroke();

    // Right drain apron plate
    const rightGrad = ctx.createLinearGradient(472, 758, 304, 920);
    rightGrad.addColorStop(0, '#2a1d14');
    rightGrad.addColorStop(1, '#120c08');
    ctx.fillStyle = rightGrad;
    ctx.beginPath();
    ctx.moveTo(PLUNGER_WALL_X, 758);
    ctx.lineTo(304, 878);
    ctx.lineTo(304, TABLE_H);
    ctx.lineTo(PLUNGER_WALL_X, TABLE_H);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#c89b3c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(PLUNGER_WALL_X, 758);
    ctx.lineTo(304, 878);
    ctx.stroke();

    // Dark drain trough below flippers
    ctx.fillStyle = '#070504';
    ctx.fillRect(192, 878, 112, TABLE_H - 878);

    // Subtle brass engraved deck emblem on lower left apron
    ctx.fillStyle = 'rgba(229, 190, 103, 0.52)';
    ctx.font = '700 11px "Antonio", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SOLAR GRAND', 98, 868);
    ctx.fillText('ARCADE EDITION', 398, 868);

    ctx.restore();
  }

  private drawFlippers(ctx: CanvasRenderingContext2D, flippers: Flipper[]): void {
    for (const f of flippers) {
      ctx.save();
      ctx.translate(f.pivot.x, f.pivot.y);
      ctx.rotate(f.angle);

      const rb = f.baseRadius;
      const rt = f.tipRadius;
      const L = f.length;

      // Grounded drop shadow
      ctx.save();
      ctx.translate(0, 5);
      ctx.fillStyle = 'rgba(0,0,0,0.52)';
      this.traceFlipperPath(ctx, L, rb + 1, rt + 1);
      ctx.fill();
      ctx.restore();

      // Vermilion rubber outer sleeve
      this.traceFlipperPath(ctx, L, rb, rt);
      ctx.fillStyle = '#d93e36';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#5c1410';
      ctx.stroke();

      // Ivory lacquered inner bat
      this.traceFlipperPath(ctx, L - 3, rb - 3, rt - 2.5);
      const batGrad = ctx.createLinearGradient(0, -rb, 0, rb);
      batGrad.addColorStop(0, '#fff9eb');
      batGrad.addColorStop(0.55, '#ede0c2');
      batGrad.addColorStop(1, '#c5b186');
      ctx.fillStyle = batGrad;
      ctx.fill();

      // Brass pivot cap & recessed rivet
      ctx.beginPath();
      ctx.arc(0, 0, rb * 0.55, 0, Math.PI * 2);
      ctx.fillStyle = '#e5be67';
      ctx.fill();
      ctx.strokeStyle = '#5d3e11';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, rb * 0.2, 0, Math.PI * 2);
      ctx.fillStyle = '#3c270c';
      ctx.fill();

      ctx.restore();
    }
  }

  private traceFlipperPath(ctx: CanvasRenderingContext2D, L: number, rb: number, rt: number): void {
    ctx.beginPath();
    ctx.arc(0, 0, rb, Math.PI / 2, Math.PI * 1.5);
    ctx.lineTo(L, -rt);
    ctx.arc(L, 0, rt, -Math.PI / 2, Math.PI / 2);
    ctx.closePath();
  }

  private drawBalls(ctx: CanvasRenderingContext2D, balls: Ball[], multiball: boolean): void {
    for (const ball of balls) {
      // Subtle high-velocity luminous trail
      const speed = Math.hypot(ball.vx, ball.vy);
      if (speed > 360 && ball.trail.length > 2) {
        for (let i = 0; i < ball.trail.length; i++) {
          const p = ball.trail[i];
          const frac = (i + 1) / ball.trail.length;
          ctx.beginPath();
          ctx.arc(p.x, p.y, ball.radius * frac * 0.72, 0, Math.PI * 2);
          ctx.fillStyle = multiball
            ? `rgba(255, 198, 92, ${frac * 0.28})`
            : `rgba(225, 238, 255, ${frac * 0.22})`;
          ctx.fill();
        }
      }

      // Grounded contact shadow offset down-right
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
      ctx.beginPath();
      ctx.ellipse(ball.x + 3.5, ball.y + 5.5, ball.radius * 0.96, ball.radius * 0.82, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Hyper-real chrome steel pinball
      ctx.save();
      const grad = ctx.createRadialGradient(
        ball.x - ball.radius * 0.34,
        ball.y - ball.radius * 0.38,
        ball.radius * 0.12,
        ball.x,
        ball.y,
        ball.radius
      );
      if (multiball) {
        grad.addColorStop(0, '#fffef7');
        grad.addColorStop(0.28, '#ffe7b3');
        grad.addColorStop(0.65, '#c7a467');
        grad.addColorStop(0.92, '#4a3519');
        grad.addColorStop(1, '#261a0b');
      } else {
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.26, '#e2e9f2');
        grad.addColorStop(0.62, '#8b99ab');
        grad.addColorStop(0.92, '#2a3442');
        grad.addColorStop(1, '#181e28');
      }
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      // Bright pinpoint studio overhead specular
      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.beginPath();
      ctx.ellipse(
        ball.x - ball.radius * 0.34,
        ball.y - ball.radius * 0.36,
        ball.radius * 0.28,
        ball.radius * 0.18,
        -0.6,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
    for (const p of particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.kind === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3 * alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 + (1 - alpha) * 2.1), 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawCallouts(ctx: CanvasRenderingContext2D, callouts: FloatingCallout[]): void {
    for (const c of callouts) {
      const alpha = Math.min(1, (c.life / c.maxLife) * 1.4);
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(c.x, c.y);
      ctx.scale(c.scale, c.scale);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.font = '700 22px "Antonio", sans-serif';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(12, 9, 7, 0.9)';
      ctx.strokeText(c.text, 0, 0);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, 0, 0);

      if (c.subtext) {
        ctx.font = '600 10px "DM Sans", sans-serif';
        ctx.lineWidth = 3;
        ctx.strokeText(c.subtext, 0, 17);
        ctx.fillStyle = '#fff5dc';
        ctx.fillText(c.subtext, 0, 17);
      }
      ctx.restore();
    }
  }

  private drawGlassSheen(ctx: CanvasRenderingContext2D): void {
    // Diagonal tempered cabinet glass reflection
    const sheen = ctx.createLinearGradient(0, 0, TABLE_W, TABLE_H * 0.72);
    sheen.addColorStop(0, 'rgba(255, 245, 224, 0.08)');
    sheen.addColorStop(0.24, 'rgba(255, 245, 224, 0.02)');
    sheen.addColorStop(0.32, 'rgba(255, 245, 224, 0.0)');
    sheen.addColorStop(0.68, 'rgba(255, 245, 224, 0.0)');
    sheen.addColorStop(0.75, 'rgba(255, 245, 224, 0.035)');
    sheen.addColorStop(1, 'rgba(255, 245, 224, 0.0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, TABLE_W, TABLE_H);

    // Subtle edge inset shadow under cabinet rail
    const edge = ctx.createRadialGradient(TABLE_W / 2, TABLE_H / 2, 200, TABLE_W / 2, TABLE_H / 2, 540);
    edge.addColorStop(0, 'rgba(0,0,0,0)');
    edge.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, TABLE_W, TABLE_H);
  }

  private drawOuterBezel(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    this.tracePlayfieldClip(ctx);
    ctx.strokeStyle = '#c89b3c';
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.strokeStyle = '#f6df9e';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }
}
