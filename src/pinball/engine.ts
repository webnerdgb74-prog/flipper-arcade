import { PinballRenderer } from './renderer';
import { PinballAudio } from './sound';
import {
  BALL_RADIUS,
  createBumpers,
  createDropTargets,
  createFlippers,
  createRollovers,
  createSaucer,
  createSlingshots,
  createSpinner,
  createWalls,
  PLAY_CX,
  PLUNGER_CENTER_X,
  PLUNGER_REST_Y,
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
  HighScoreEntry,
  HudSnapshot,
  Particle,
  RolloverLane,
  SaucerTarget,
  Slingshot,
  Spinner,
  WallSegment,
} from './types';

const GRAVITY = 720;
const MAX_SPEED = 1280;
const SUBSTEPS = 8;
const TOTAL_BALLS = 3;
const STORAGE_KEY = 'solar_grand_high_scores_v1';

export class PinballEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private renderer: PinballRenderer;
  public audio = new PinballAudio();
  private onHudUpdate: (snap: HudSnapshot) => void;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private simTime = 0;
  private hudEmitTimer = 0;

  private phase: GamePhase = 'TITLE_MENU';
  private score = 0;
  private highScore = 0;
  private topScores: HighScoreEntry[] = [];
  private ballNumber = 1;
  private multiplier = 1;
  private comboCount = 0;
  private comboTimer = 0;
  private ballSaveTimer = 0;
  private lockLit = false;
  private lockedCount = 0;
  private bumperHitsSinceLock = 0;
  private multiballActive = false;

  private tiltWarnings = 0;
  private tiltDecayTimer = 0;
  private tilted = false;
  private nudgeCooldown = 0;

  private plungerHeld = false;
  private plungerCharge = 0;

  private walls: WallSegment[] = createWalls();
  private bumpers: Bumper[] = createBumpers();
  private slingshots: Slingshot[] = createSlingshots();
  private dropTargets: DropTarget[] = createDropTargets();
  private rollovers: RolloverLane[] = createRollovers();
  private spinner: Spinner = createSpinner();
  private saucer: SaucerTarget = createSaucer();
  private flippers: Flipper[] = createFlippers();
  private balls: Ball[] = [];
  private particles: Particle[] = [];
  private callouts: FloatingCallout[] = [];
  private nextBallId = 1;
  private nextCalloutId = 1;

  private shakeMag = 0;
  private shakeX = 0;
  private shakeY = 0;
  private flashAlpha = 0;
  private flashColor = '#ffd166';
  private lastBanner = '';
  private lastBannerSeq = 0;

  constructor(canvas: HTMLCanvasElement, playfieldUrl: string, onHudUpdate: (snap: HudSnapshot) => void) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.renderer = new PinballRenderer(playfieldUrl);
    this.onHudUpdate = onHudUpdate;

    this.loadHighScores();
    this.resize();
    this.emitHud();
  }

  public start(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(rawDt, 0.033);
      this.update(dt);
      this.draw();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = TABLE_W * dpr;
    this.canvas.height = TABLE_H * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public startNewGame(): void {
    this.audio.unlock();
    this.audio.playStartGame();

    this.phase = 'PLAYING';
    this.score = 0;
    this.ballNumber = 1;
    this.multiplier = 1;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.lockLit = false;
    this.lockedCount = 0;
    this.bumperHitsSinceLock = 0;
    this.multiballActive = false;
    this.tiltWarnings = 0;
    this.tilted = false;
    this.plungerCharge = 0;
    this.plungerHeld = false;
    this.particles = [];
    this.callouts = [];

    this.bumpers = createBumpers();
    this.slingshots = createSlingshots();
    this.dropTargets = createDropTargets();
    this.rollovers = createRollovers();
    this.spinner = createSpinner();
    this.saucer = createSaucer();
    this.flippers = createFlippers();
    this.balls = [];

    this.spawnBallInShooter();
    this.ballSaveTimer = 10;
    this.triggerBanner('BALL 1 · READY');
    this.emitHud();
  }

  public togglePause(): void {
    if (this.phase === 'PLAYING') {
      this.phase = 'PAUSED';
      this.setFlipper('left', false);
      this.setFlipper('right', false);
      this.plungerHeld = false;
      this.emitHud();
    } else if (this.phase === 'PAUSED') {
      this.phase = 'PLAYING';
      this.lastTimestamp = performance.now();
      this.emitHud();
    }
  }

  public toggleMute(): void {
    this.audio.muted = !this.audio.muted;
    this.emitHud();
  }

  public setFlipper(side: 'left' | 'right', pressed: boolean): void {
    if (this.phase !== 'PLAYING') return;
    this.audio.unlock();

    if (this.tilted && pressed) return;

    let changed = false;
    for (const f of this.flippers) {
      if (f.side === side && f.pressed !== pressed) {
        f.pressed = pressed;
        changed = true;
      }
    }

    if (changed) {
      this.audio.playFlipper(pressed);
      // Classic pinball lane-change cycling on S-U-N rollovers!
      if (pressed && !this.tilted) {
        this.cycleRollovers(side === 'right' ? 1 : -1);
      }
    }
  }

  public setPlungerHeld(held: boolean): void {
    if (this.phase !== 'PLAYING') return;
    this.audio.unlock();
    if (held) {
      this.plungerHeld = true;
    } else {
      if (this.plungerHeld) {
        this.releasePlunger();
      }
      this.plungerHeld = false;
    }
  }

  public setPlungerChargeDirect(charge: number): void {
    if (this.phase !== 'PLAYING') return;
    this.plungerCharge = Math.max(0, Math.min(1, charge));
  }

  public quickLaunchOrRelease(): void {
    if (this.phase !== 'PLAYING') return;
    this.audio.unlock();
    const power = this.plungerCharge > 0.12 ? this.plungerCharge : 0.86;
    this.plungerCharge = power;
    this.releasePlunger();
  }

  public nudge(dx: number, dy: number): void {
    if (this.phase !== 'PLAYING' || this.tilted || this.nudgeCooldown > 0) return;
    this.audio.unlock();
    this.nudgeCooldown = 0.28;
    this.tiltWarnings += 1;
    this.tiltDecayTimer = 4.5;

    this.audio.playNudge();
    this.shakeMag = Math.max(this.shakeMag, 9);

    for (const b of this.balls) {
      if (!b.inPlungerLane) {
        b.vx += dx * 165;
        b.vy += dy * 130;
      }
    }

    if (this.tiltWarnings >= 3) {
      this.tilted = true;
      this.setFlipper('left', false);
      this.setFlipper('right', false);
      this.audio.playTilt();
      this.addCallout(PLAY_CX, 410, 'TILT!', 'FLIPPERS LOCKED', '#df433a', 1.35);
      this.triggerBanner('TILT');
    } else {
      this.addCallout(PLAY_CX, 560, `DANGER ${this.tiltWarnings}/2`, undefined, '#ffd166', 0.95);
    }
    this.emitHud();
  }

  private cycleRollovers(dir: 1 | -1): void {
    const lits = this.rollovers.map((r) => r.lit);
    const n = lits.length;
    for (let i = 0; i < n; i++) {
      this.rollovers[i].lit = lits[(i - dir + n) % n];
    }
  }

  private releasePlunger(): void {
    const shooterBall = this.balls.find((b) => b.inPlungerLane && b.y > 760);
    const power = this.plungerCharge;
    if (shooterBall && power > 0.08) {
      // Slight natural variance so skill shots feel authentic
      const jitter = (Math.random() - 0.5) * 45;
      shooterBall.vy = -(780 + power * 470 + jitter);
      shooterBall.vx = -6;
      this.audio.playLaunch(power);
      this.shakeMag = Math.max(this.shakeMag, 3 + power * 4);
      this.spawnBurst(shooterBall.x, shooterBall.y + 8, '#ffd166', 8, 120);
      if (this.ballSaveTimer <= 0) {
        this.ballSaveTimer = 10;
      }
    }
    this.plungerCharge = 0;
  }

  private spawnBallInShooter(): void {
    this.balls.push({
      id: this.nextBallId++,
      x: PLUNGER_CENTER_X,
      y: PLUNGER_REST_Y - BALL_RADIUS - 2,
      vx: 0,
      vy: 0,
      radius: BALL_RADIUS,
      trail: [],
      inPlungerLane: true,
      stuckTimer: 0,
      capturedTimer: 0,
    });
  }

  private spawnMultiball(): void {
    this.multiballActive = true;
    this.lockLit = false;
    this.lockedCount = 0;
    this.ballSaveTimer = Math.max(this.ballSaveTimer, 10);
    this.flashAlpha = 0.34;
    this.flashColor = '#ffd166';
    this.shakeMag = 12;
    this.audio.playSaucerHit(true);
    this.addCallout(PLAY_CX, 390, 'MULTIBALL!', '3 BALLS ACTIVE', '#ffd166', 1.45);
    this.triggerBanner('SOLAR MULTIBALL');

    // Launch extra balls cleanly out from the saucer center!
    while (this.balls.length < 3) {
      const idx = this.balls.length;
      const angle = idx === 1 ? -Math.PI * 0.72 : -Math.PI * 0.28;
      this.balls.push({
        id: this.nextBallId++,
        x: this.saucer.x + Math.cos(angle) * 28,
        y: this.saucer.y + Math.sin(angle) * 28,
        vx: Math.cos(angle) * 520,
        vy: Math.sin(angle) * 520,
        radius: BALL_RADIUS,
        trail: [],
        inPlungerLane: false,
        stuckTimer: 0,
        capturedTimer: 0,
      });
    }
    this.spawnBurst(this.saucer.x, this.saucer.y, '#ffd166', 28, 320);
    this.spawnRing(this.saucer.x, this.saucer.y, 24, '#ffd166');
    this.addScore(25000, this.saucer.x, this.saucer.y - 36, false);
  }

  private update(dt: number): void {
    this.simTime += dt;

    // Visual effects decay continuously even in attract/pause
    this.flashAlpha = Math.max(0, this.flashAlpha - dt * 1.6);
    this.shakeMag = Math.max(0, this.shakeMag - dt * 36);
    this.shakeX = (Math.random() - 0.5) * 2 * this.shakeMag;
    this.shakeY = (Math.random() - 0.5) * 2 * this.shakeMag;

    if (this.phase === 'PAUSED') return;

    // Update particles & floating callouts
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      } else if (p.kind !== 'ring') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 260 * dt;
      }
    }

    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.life -= dt;
      c.y += c.vy * dt;
      if (c.life <= 0) {
        this.callouts.splice(i, 1);
      }
    }

    // Pulse decay
    for (const b of this.bumpers) b.pulse = Math.max(0, b.pulse - dt * 5.2);
    for (const s of this.slingshots) s.pulse = Math.max(0, s.pulse - dt * 6);
    for (const d of this.dropTargets) d.flash = Math.max(0, d.flash - dt * 4);
    for (const r of this.rollovers) {
      r.flash = Math.max(0, r.flash - dt * 3.5);
      r.cooldown = Math.max(0, r.cooldown - dt);
    }
    this.saucer.pulse = Math.max(0, this.saucer.pulse - dt * 3);
    this.saucer.cooldown = Math.max(0, this.saucer.cooldown - dt);
    this.spinner.flash = Math.max(0, this.spinner.flash - dt * 4);

    if (this.phase !== 'PLAYING') return;

    // Timers
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }
    if (this.nudgeCooldown > 0) this.nudgeCooldown -= dt;
    if (this.tiltDecayTimer > 0 && !this.tilted) {
      this.tiltDecayTimer -= dt;
      if (this.tiltDecayTimer <= 0 && this.tiltWarnings > 0) {
        this.tiltWarnings -= 1;
        this.tiltDecayTimer = 3.5;
      }
    }

    // Only count down ball save once at least one ball leaves shooter lane
    const hasBallInPlay = this.balls.some((b) => !b.inPlungerLane);
    if (hasBallInPlay && this.ballSaveTimer > 0) {
      this.ballSaveTimer = Math.max(0, this.ballSaveTimer - dt);
    }

    // Plunger charging
    if (this.plungerHeld) {
      this.plungerCharge = Math.min(1, this.plungerCharge + dt * 1.15);
    }

    // Spinner rotation & ticking
    if (Math.abs(this.spinner.angularVel) > 0.1) {
      const dAngle = this.spinner.angularVel * dt;
      this.spinner.angle += dAngle;
      this.spinner.accumulatedTurns += Math.abs(dAngle) / Math.PI;
      if (this.spinner.accumulatedTurns >= 1) {
        this.spinner.accumulatedTurns -= 1;
        this.spinner.flash = 1;
        this.audio.playSpinnerTick(Math.abs(this.spinner.angularVel) / 40);
        this.addScore(400, this.spinner.x + 26, this.spinner.y, false);
      }
      this.spinner.angularVel *= Math.pow(0.28, dt);
    } else {
      this.spinner.angularVel = 0;
    }

    // Substepped rigid-body physics
    const subDt = dt / SUBSTEPS;
    for (let s = 0; s < SUBSTEPS; s++) {
      this.stepPhysics(subDt);
    }

    // Update trails & check drains
    for (let i = this.balls.length - 1; i >= 0; i--) {
      const b = this.balls[i];
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 8) b.trail.shift();

      if (b.y > TABLE_H + 24) {
        this.balls.splice(i, 1);
        this.handleBallDrain();
      }
    }

    // Throttle HUD snapshots gently
    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.06) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private stepPhysics(dt: number): void {
    // 1. Update flipper angles smoothly with crisp solenoid velocity
    for (const f of this.flippers) {
      f.prevAngle = f.angle;
      const target = f.pressed ? f.activeAngle : f.restAngle;
      const speed = f.pressed ? 21.5 : 13.5; // fast upward snap, smooth controllable drop
      const diff = target - f.angle;
      const maxStep = speed * dt;
      if (Math.abs(diff) <= maxStep) {
        f.angle = target;
      } else {
        f.angle += Math.sign(diff) * maxStep;
      }
      f.angularVel = (f.angle - f.prevAngle) / dt;
    }

    // 2. Integrate balls
    for (const b of this.balls) {
      if (b.capturedTimer > 0) {
        b.capturedTimer -= dt;
        b.vx = 0;
        b.vy = 0;
        if (b.capturePos) {
          b.x = b.capturePos.x;
          b.y = b.capturePos.y;
        }
        if (b.capturedTimer <= 0) {
          // Eject from saucer briskly upward-left or upward-right
          const angle = -Math.PI / 2 + (Math.random() - 0.5) * 0.9;
          b.vx = Math.cos(angle) * 580;
          b.vy = Math.sin(angle) * 580;
          this.saucer.cooldown = 0.7;
          this.audio.playSaucerHit(false);
          this.spawnRing(b.x, b.y, 18, '#ffd166');
        }
        continue;
      }

      b.vy += GRAVITY * dt;
      // Subtle playfield friction/air resistance
      const drag = Math.pow(0.96, dt);
      b.vx *= drag;
      b.vy *= drag;

      // Clamp max velocity
      const spd = Math.hypot(b.vx, b.vy);
      if (spd > MAX_SPEED) {
        const scale = MAX_SPEED / spd;
        b.vx *= scale;
        b.vy *= scale;
      }

      b.x += b.vx * dt;
      b.y += b.vy * dt;

      // Track whether ball is inside the plunger lane
      if (b.x < PLUNGER_WALL_X - 4) {
        b.inPlungerLane = false;
      }

      // Rest ball cleanly atop plunger head
      if (b.inPlungerLane) {
        const plungerTop = PLUNGER_REST_Y + this.plungerCharge * 42 - 5;
        if (b.y + b.radius > plungerTop) {
          b.y = plungerTop - b.radius;
          if (b.vy > 0) b.vy = 0;
          b.vx *= 0.85;
        }
      }

      // Collide with static walls & one-way gate
      for (const w of this.walls) {
        this.collideBallWall(b, w);
      }

      // Collide with flippers (with angular impulse transfer)
      for (const f of this.flippers) {
        this.collideBallFlipper(b, f);
      }

      // Collide with slingshots (active diagonal kickers)
      for (const s of this.slingshots) {
        this.collideBallSlingshot(b, s);
      }

      // Collide with pop bumpers
      for (const bmp of this.bumpers) {
        this.collideBallBumper(b, bmp);
      }

      // Collide with drop targets
      for (const dtTarget of this.dropTargets) {
        if (!dtTarget.down) {
          this.collideBallDropTarget(b, dtTarget);
        }
      }

      // Rollover triggers (S-U-N)
      for (const ro of this.rollovers) {
        if (ro.cooldown <= 0 && Math.hypot(b.x - ro.x, b.y - ro.y) < ro.radius + b.radius * 0.45) {
          this.triggerRollover(ro);
        }
      }

      // Spinner pass-through trigger
      if (
        !b.inPlungerLane &&
        Math.abs(b.x - this.spinner.x) < this.spinner.halfWidth + 4 &&
        Math.abs(b.y - this.spinner.y) < 10 &&
        Math.abs(b.vy) > 120
      ) {
        const kick = Math.sign(-b.vy) * Math.min(48, Math.abs(b.vy) * 0.065);
        if (Math.abs(kick) > Math.abs(this.spinner.angularVel)) {
          this.spinner.angularVel = kick;
        }
      }

      // Center Solar Saucer trigger
      if (
        this.saucer.cooldown <= 0 &&
        !b.inPlungerLane &&
        Math.hypot(b.x - this.saucer.x, b.y - this.saucer.y) < this.saucer.radius * 0.86
      ) {
        this.triggerSaucer(b);
      }

      // Anti-stuck safeguard (only outside shooter lane and not cradled on a held flipper)
      if (!b.inPlungerLane) {
        const onHeldFlipper = this.flippers.some(
          (f) => f.pressed && Math.hypot(b.x - f.pivot.x, b.y - f.pivot.y) < f.length + 28
        );
        if (!onHeldFlipper && Math.hypot(b.vx, b.vy) < 18) {
          b.stuckTimer += dt;
          if (b.stuckTimer > 2.2) {
            b.vy = -260;
            b.vx = (PLAY_CX - b.x) * 1.4;
            b.stuckTimer = 0;
          }
        } else {
          b.stuckTimer = 0;
        }
      }
    }

    // 3. Ball-vs-ball elastic collisions (Multiball)
    for (let i = 0; i < this.balls.length; i++) {
      for (let j = i + 1; j < this.balls.length; j++) {
        const a = this.balls[i];
        const b = this.balls[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = a.radius + b.radius;
        if (dist > 0.001 && dist < minDist) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = (minDist - dist) / 2;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;

          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const velAlong = rvx * nx + rvy * ny;
          if (velAlong < 0) {
            const jImp = -0.92 * velAlong;
            a.vx -= jImp * nx;
            a.vy -= jImp * ny;
            b.vx += jImp * nx;
            b.vy += jImp * ny;
            this.audio.playWallTap(Math.abs(velAlong));
          }
        }
      }
    }
  }

  private collideBallWall(b: Ball, w: WallSegment): void {
    const dx = w.x2 - w.x1;
    const dy = w.y2 - w.y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return;

    const t = Math.max(0, Math.min(1, ((b.x - w.x1) * dx + (b.y - w.y1) * dy) / lenSq));
    const cx = w.x1 + t * dx;
    const cy = w.y1 + t * dy;

    const distX = b.x - cx;
    const distY = b.y - cy;
    const dist = Math.hypot(distX, distY);

    if (dist < b.radius && dist > 0.0001) {
      // One-way gate: allow ball exiting plunger lane (negative X) to pass right through!
      if (w.kind === 'oneway' && w.allowNormal) {
        const travelDot = b.vx * w.allowNormal.x + b.vy * w.allowNormal.y;
        if (travelDot > 0 || b.x > w.x1 - 2) {
          return;
        }
      }

      const nx = distX / dist;
      const ny = distY / dist;
      b.x += nx * (b.radius - dist);
      b.y += ny * (b.radius - dist);

      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) {
        const e = w.restitution ?? 0.5;
        b.vx -= (1 + e) * vn * nx;
        b.vy -= (1 + e) * vn * ny;
        if (-vn > 220 && w.kind !== 'apron') {
          this.audio.playWallTap(-vn);
        }
      }
    }
  }

  private collideBallFlipper(b: Ball, f: Flipper): void {
    const ux = Math.cos(f.angle);
    const uy = Math.sin(f.angle);
    const relX = b.x - f.pivot.x;
    const relY = b.y - f.pivot.y;

    const t = Math.max(0, Math.min(f.length, relX * ux + relY * uy));
    const cx = f.pivot.x + t * ux;
    const cy = f.pivot.y + t * uy;
    const rf = f.baseRadius + (f.tipRadius - f.baseRadius) * (t / f.length);

    const distX = b.x - cx;
    const distY = b.y - cy;
    const dist = Math.hypot(distX, distY);
    const minDist = b.radius + rf;

    if (dist < minDist) {
      let nx = distX / (dist || 1);
      let ny = distY / (dist || 1);
      if (dist < 0.001) {
        nx = -uy;
        ny = ux;
      }

      b.x += nx * (minDist - dist);
      b.y += ny * (minDist - dist);

      // Exact angular surface velocity at contact point C: v = omega x r
      const rx = cx - f.pivot.x;
      const ry = cy - f.pivot.y;
      const vfx = -f.angularVel * ry;
      const vfy = f.angularVel * rx;

      const rvx = b.vx - vfx;
      const rvy = b.vy - vfy;
      const vn = rvx * nx + rvy * ny;

      if (vn < 0) {
        const activeSwing = Math.abs(f.angularVel) > 2;
        const e = activeSwing ? 0.56 : 0.24;
        const j = -(1 + e) * vn;
        b.vx += nx * j;
        b.vy += ny * j;

        // Extra crisp upward energy punch when striking upward!
        if (activeSwing) {
          const swingingUp = f.side === 'left' ? f.angularVel < 0 : f.angularVel > 0;
          if (swingingUp) {
            const lever = 0.6 + 0.55 * (t / f.length);
            b.vx += vfx * 0.28 * lever;
            b.vy += vfy * 0.28 * lever;
          }
          if (-vn > 160) {
            this.spawnBurst(cx, cy, '#ffe9b0', 4, 110);
          }
        }
      }
    }
  }

  private collideBallBumper(b: Ball, bmp: Bumper): void {
    const dx = b.x - bmp.x;
    const dy = b.y - bmp.y;
    const dist = Math.hypot(dx, dy);
    const minDist = b.radius + bmp.radius;
    if (dist < minDist && dist > 0.0001) {
      const nx = dx / dist;
      const ny = dy / dist;
      b.x = bmp.x + nx * minDist;
      b.y = bmp.y + ny * minDist;

      if (!this.tilted) {
        b.vx = nx * bmp.kickSpeed + (Math.random() - 0.5) * 35;
        b.vy = ny * bmp.kickSpeed + (Math.random() - 0.5) * 35;
        bmp.pulse = 1;
        this.comboCount += 1;
        this.comboTimer = 3.2;
        this.bumperHitsSinceLock += 1;
        this.shakeMag = Math.max(this.shakeMag, 4.5);
        this.audio.playBumper(this.comboCount);

        const glowColor =
          bmp.color === 'vermilion' ? '#ff7c6e' : bmp.color === 'amber' ? '#ffd166' : '#58e2d2';
        this.spawnBurst(bmp.x + nx * bmp.radius, bmp.y + ny * bmp.radius, glowColor, 10, 220);
        this.spawnRing(bmp.x, bmp.y, bmp.radius * 0.9, glowColor);
        this.addScore(bmp.points, bmp.x, bmp.y - 26, false);

        if (!this.lockLit && !this.multiballActive && this.bumperHitsSinceLock >= 8) {
          this.lightLock();
        }
      } else {
        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) {
          b.vx -= 1.35 * vn * nx;
          b.vy -= 1.35 * vn * ny;
        }
      }
    }
  }

  private collideBallSlingshot(b: Ball, s: Slingshot): void {
    const dx = s.p2.x - s.p1.x;
    const dy = s.p2.y - s.p1.y;
    const lenSq = dx * dx + dy * dy;
    const t = Math.max(0, Math.min(1, ((b.x - s.p1.x) * dx + (b.y - s.p1.y) * dy) / lenSq));
    const cx = s.p1.x + t * dx;
    const cy = s.p1.y + t * dy;
    const distX = b.x - cx;
    const distY = b.y - cy;
    const dist = Math.hypot(distX, distY);

    if (dist < b.radius && dist > 0.0001) {
      const nx = distX / dist;
      const ny = distY / dist;
      b.x += nx * (b.radius - dist);
      b.y += ny * (b.radius - dist);

      // Check ball hit the active inward-facing edge
      const facing = nx * s.kickNormal.x + ny * s.kickNormal.y;
      if (!this.tilted && facing > 0.35 && t > 0.08 && t < 0.92) {
        b.vx = s.kickNormal.x * s.kickSpeed + (Math.random() - 0.5) * 40;
        b.vy = s.kickNormal.y * s.kickSpeed - 40;
        s.pulse = 1;
        this.shakeMag = Math.max(this.shakeMag, 4);
        this.audio.playSlingshot();
        this.spawnBurst(cx, cy, '#ffd166', 9, 200);
        this.addScore(s.points, cx, cy - 16, false);
      } else {
        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) {
          b.vx -= 1.55 * vn * nx;
          b.vy -= 1.55 * vn * ny;
        }
      }
    }
  }

  private collideBallDropTarget(b: Ball, dt: DropTarget): void {
    const dx = dt.x2 - dt.x1;
    const dy = dt.y2 - dt.y1;
    const lenSq = dx * dx + dy * dy;
    const t = Math.max(0, Math.min(1, ((b.x - dt.x1) * dx + (b.y - dt.y1) * dy) / lenSq));
    const cx = dt.x1 + t * dx;
    const cy = dt.y1 + t * dy;
    const distX = b.x - cx;
    const distY = b.y - cy;
    const dist = Math.hypot(distX, distY);

    if (dist < b.radius + 4 && dist > 0.0001) {
      const nx = distX / dist;
      const ny = distY / dist;
      b.x += nx * (b.radius + 4 - dist);
      b.y += ny * (b.radius + 4 - dist);

      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) {
        b.vx -= 1.65 * vn * nx;
        b.vy -= 1.65 * vn * ny;
      }

      if (!this.tilted) {
        dt.down = true;
        dt.flash = 1;
        this.spawnBurst(cx, cy, '#fff0c4', 10, 210);
        const bankTargets = this.dropTargets.filter((x) => x.bank === dt.bank);
        const allDown = bankTargets.every((x) => x.down);
        this.audio.playDropTarget(allDown);
        this.addScore(3500, cx, cy - 12, false);

        if (allDown) {
          this.multiplier = Math.min(5, this.multiplier + 1);
          this.addScore(15000, PLAY_CX, 340, true, `${this.multiplier}× MULTIPLIER`);
          this.triggerBanner(`${this.multiplier}× BONUS MULTIPLIER`);
          this.lightLock();
          // Reset bank gracefully after short delay
          setTimeout(() => {
            if (this.phase !== 'PLAYING') return;
            bankTargets.forEach((x) => {
              x.down = false;
              x.flash = 0.8;
            });
          }, 950);
        }
      }
    }
  }

  private triggerRollover(ro: RolloverLane): void {
    ro.cooldown = 0.45;
    ro.flash = 1;
    if (this.tilted) return;
    ro.lit = true;
    this.spawnBurst(ro.x, ro.y, '#ffd166', 7, 130);
    this.addScore(2000, ro.x, ro.y - 16, false);

    const allLit = this.rollovers.every((r) => r.lit);
    this.audio.playRollover(allLit);
    if (allLit) {
      this.multiplier = Math.min(5, this.multiplier + 1);
      this.ballSaveTimer = Math.max(this.ballSaveTimer, 10);
      this.addScore(12000, PLAY_CX, 162, true, 'SUN BONUS · SAVE LIT');
      this.triggerBanner(`SUN COMPLETE · ${this.multiplier}×`);
      this.rollovers.forEach((r) => {
        r.lit = false;
        r.flash = 1;
      });
    }
  }

  private triggerSaucer(b: Ball): void {
    if (this.tilted) return;
    this.saucer.pulse = 1;
    this.saucer.cooldown = 1.1;

    if (this.lockLit && !this.multiballActive) {
      this.lockedCount += 1;
      if (this.lockedCount >= 2) {
        this.spawnMultiball();
      } else {
        this.audio.playSaucerHit(false);
        this.lockLit = false;
        this.bumperHitsSinceLock = 0;
        b.capturedTimer = 0.65;
        b.capturePos = { x: this.saucer.x, y: this.saucer.y };
        this.spawnRing(this.saucer.x, this.saucer.y, 20, '#ffd166');
        this.addCallout(this.saucer.x, this.saucer.y - 34, 'BALL 1 LOCKED', 'ONE MORE FOR MULTIBALL', '#ffd166', 1.15);
        this.triggerBanner('BALL LOCKED 1/2');
        this.addScore(10000, this.saucer.x, this.saucer.y + 30, false);
      }
      this.emitHud();
      return;
    }

    // Standard Solar Saucer bonus capture & kickout
    b.capturedTimer = 0.42;
    b.capturePos = { x: this.saucer.x, y: this.saucer.y };
    this.audio.playSaucerHit(false);
    this.spawnBurst(this.saucer.x, this.saucer.y, '#ffd166', 16, 210);
    this.addScore(7500, this.saucer.x, this.saucer.y - 30, true, 'SOLAR CORE');
  }

  private lightLock(): void {
    if (this.multiballActive || this.lockLit) return;
    this.lockLit = true;
    this.bumperHitsSinceLock = 0;
    this.flashAlpha = 0.16;
    this.flashColor = '#ffd166';
    this.addCallout(PLAY_CX, 515, 'LOCK LIT', 'SHOOT THE COMPASS', '#ffd166', 1.1);
    this.triggerBanner('SOLAR LOCK LIT');
  }

  private handleBallDrain(): void {
    if (this.balls.length > 0) {
      // Still have ball(s) in play (Multiball ending when dropping to 1)
      if (this.balls.length === 1 && this.multiballActive) {
        this.multiballActive = false;
        this.triggerBanner('SINGLE BALL PLAY');
      }
      this.emitHud();
      return;
    }

    // All balls drained — check Ball Save!
    if (this.ballSaveTimer > 0 && !this.tilted) {
      this.audio.playBallSave();
      this.ballSaveTimer = 0;
      this.spawnBallInShooter();
      this.addCallout(PLAY_CX, 660, 'BALL SAVED!', 'SHOOT AGAIN', '#ffd166', 1.25);
      this.triggerBanner('BALL SAVED');
      this.emitHud();
      return;
    }

    this.audio.playDrain();
    this.tilted = false;
    this.tiltWarnings = 0;
    this.multiballActive = false;
    this.comboCount = 0;
    this.multiplier = 1;

    if (this.ballNumber < TOTAL_BALLS) {
      this.ballNumber += 1;
      this.ballSaveTimer = 10;
      this.spawnBallInShooter();
      this.triggerBanner(`BALL ${this.ballNumber} · READY`);
    } else {
      this.phase = 'GAME_OVER';
      this.saveHighScore(this.score);
      this.triggerBanner('GAME OVER');
    }
    this.emitHud();
  }

  private addScore(basePoints: number, x: number, y: number, showBig: boolean, subtext?: string): void {
    const pts = basePoints * this.multiplier;
    this.score += pts;
    if (this.score > this.highScore) this.highScore = this.score;

    if (showBig || pts >= 3000) {
      this.addCallout(
        x,
        y,
        `+${pts.toLocaleString()}`,
        subtext,
        showBig ? '#ffd166' : '#fff5dc',
        showBig ? 1.15 : 0.85
      );
    }
  }

  private triggerBanner(text: string): void {
    this.lastBanner = text;
    this.lastBannerSeq += 1;
  }

  private addCallout(
    x: number,
    y: number,
    text: string,
    subtext: string | undefined,
    color: string,
    scale = 1
  ): void {
    // Keep callouts inside horizontal bounds
    const clampedX = Math.max(88, Math.min(410, x));
    this.callouts.push({
      id: this.nextCalloutId++,
      x: clampedX,
      y,
      vy: -38,
      text,
      subtext,
      color,
      life: 1.05,
      maxLife: 1.05,
      scale,
    });
  }

  private spawnBurst(x: number, y: number, color: string, count: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.75);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 35,
        life: 0.25 + Math.random() * 0.25,
        maxLife: 0.5,
        size: 2 + Math.random() * 3,
        color,
        kind: 'spark',
      });
    }
  }

  private spawnRing(x: number, y: number, radius: number, color: string): void {
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      life: 0.36,
      maxLife: 0.36,
      size: radius,
      color,
      kind: 'ring',
    });
  }

  private draw(): void {
    this.renderer.render(this.ctx, {
      phase: this.phase,
      time: this.simTime,
      balls: this.balls,
      bumpers: this.bumpers,
      slingshots: this.slingshots,
      dropTargets: this.dropTargets,
      rollovers: this.rollovers,
      spinner: this.spinner,
      saucer: this.saucer,
      flippers: this.flippers,
      particles: this.particles,
      callouts: this.callouts,
      multiplier: this.multiplier,
      ballSaveTimer: this.ballSaveTimer,
      lockLit: this.lockLit,
      lockedCount: this.lockedCount,
      multiballActive: this.multiballActive,
      tilted: this.tilted,
      tiltWarnings: this.tiltWarnings,
      plungerCharge: this.plungerCharge,
      shakeX: this.shakeX,
      shakeY: this.shakeY,
      flashAlpha: this.flashAlpha,
      flashColor: this.flashColor,
    });
  }

  private emitHud(): void {
    const ballInShooter = this.balls.some((b) => b.inPlungerLane && b.y > 760);
    this.onHudUpdate({
      phase: this.phase,
      score: this.score,
      highScore: this.highScore,
      ballNumber: this.ballNumber,
      totalBalls: TOTAL_BALLS,
      activeBalls: this.balls.length,
      multiplier: this.multiplier,
      comboCount: this.comboCount,
      ballSaveTimer: Math.ceil(this.ballSaveTimer),
      lockLit: this.lockLit,
      lockedCount: this.lockedCount,
      multiballActive: this.multiballActive,
      tiltWarnings: this.tiltWarnings,
      tilted: this.tilted,
      plungerCharge: this.plungerCharge,
      ballInShooter,
      muted: this.audio.muted,
      lastBanner: this.lastBanner,
      lastBannerSeq: this.lastBannerSeq,
      topScores: this.topScores,
    });
  }

  private loadHighScores(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as HighScoreEntry[];
        if (Array.isArray(parsed)) {
          this.topScores = parsed.slice(0, 5);
          this.highScore = this.topScores[0]?.score ?? 0;
        }
      }
    } catch {
      this.topScores = [];
    }
  }

  private saveHighScore(score: number): void {
    if (score <= 0) return;
    const entry: HighScoreEntry = {
      score,
      initials: 'YOU',
      date: new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
    };
    this.topScores = [...this.topScores, entry].sort((a, b) => b.score - a.score).slice(0, 5);
    this.highScore = this.topScores[0]?.score ?? score;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.topScores));
    } catch {
      // ignore storage quota errors
    }
  }
}
