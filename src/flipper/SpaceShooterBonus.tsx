import { useEffect, useRef, useState } from 'react';
import { Crosshair, Flame, Rocket, Trophy } from 'lucide-react';
import { FlipperSfxType } from './types';

interface SpaceShooterBonusProps {
  onSfx: (type: FlipperSfxType, pitch?: number) => void;
  onFinish: (earnedPoints: number, shipsDestroyed: number) => void;
}

type EnemyKind = 'scout' | 'cruiser' | 'ufo';

interface EnemyShip {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  pts: number;
  kind: EnemyKind;
  phase: number;
  hitFlash: number;
}

interface LaserShot {
  x: number;
  y: number;
  vy: number;
}

interface ExplosionParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface FloatingScore {
  x: number;
  y: number;
  text: string;
  life: number;
  maxLife: number;
  color: string;
}

interface Star {
  x: number;
  y: number;
  speed: number;
  size: number;
  alpha: number;
}

const ROUND_SECONDS = 24;
const LOGICAL_W = 480;
const LOGICAL_H = 360;

export function SpaceShooterBonus({ onSfx, onFinish }: SpaceShooterBonusProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const finishedRef = useRef(false);
  const finishGameRef = useRef<(() => void) | null>(null);
  const onSfxRef = useRef(onSfx);
  const onFinishRef = useRef(onFinish);
  onSfxRef.current = onSfx;
  onFinishRef.current = onFinish;

  const [hudScore, setHudScore] = useState(0);
  const [hudKills, setHudKills] = useState(0);
  const [hudTime, setHudTime] = useState(ROUND_SECONDS);
  const [hudWave, setHudWave] = useState(1);
  const [summary, setSummary] = useState<{ score: number; kills: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const stars: Star[] = Array.from({ length: 68 }, () => ({
      x: Math.random() * LOGICAL_W,
      y: Math.random() * LOGICAL_H,
      speed: 26 + Math.random() * 78,
      size: Math.random() > 0.72 ? 2.2 : 1.3,
      alpha: 0.3 + Math.random() * 0.65,
    }));

    const player = { x: LOGICAL_W / 2, y: LOGICAL_H - 36, speed: 300, cooldown: 0 };
    let targetX: number | null = null;
    const keys = { left: false, right: false, fire: false };
    const lasers: LaserShot[] = [];
    const enemies: EnemyShip[] = [];
    const particles: ExplosionParticle[] = [];
    const popups: FloatingScore[] = [];

    let score = 0;
    let kills = 0;
    let timeLeft = ROUND_SECONDS;
    let spawnTimer = 0.25;
    let ufoTimer = 3.8;
    let wave = 1;
    let lastShownTime = ROUND_SECONDS;
    let lastShownWave = 1;
    let done = false;
    let exitTimer: number | null = null;
    let rafId = 0;
    let lastTs = performance.now();

    const endBonus = () => {
      if (done || finishedRef.current) return;
      done = true;
      finishedRef.current = true;
      setSummary({ score, kills });
      onSfxRef.current('combo', 1.25);
      exitTimer = window.setTimeout(() => {
        onFinishRef.current(score, kills);
      }, 1450);
    };
    finishGameRef.current = endBonus;

    const spawnBurst = (x: number, y: number, color: string, count = 14) => {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 45 + Math.random() * 165;
        particles.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          life: 0.36 + Math.random() * 0.22,
          maxLife: 0.58,
          color: i % 3 === 0 ? '#FEF08A' : color,
          size: 2.5 + Math.random() * 3.5,
        });
      }
    };

    const spawnEnemy = (forceUfo = false) => {
      if (forceUfo) {
        const fromLeft = Math.random() > 0.5;
        enemies.push({
          x: fromLeft ? -26 : LOGICAL_W + 26,
          y: 42 + Math.random() * 36,
          vx: (fromLeft ? 1 : -1) * (115 + wave * 14),
          vy: 6,
          w: 42,
          h: 18,
          hp: 1,
          maxHp: 1,
          pts: 250,
          kind: 'ufo',
          phase: Math.random() * Math.PI * 2,
          hitFlash: 0,
        });
        return;
      }

      const roll = Math.random();
      const isCruiser = roll > 0.68;
      const w = isCruiser ? 34 : 26;
      const h = isCruiser ? 24 : 20;
      const x = 32 + Math.random() * (LOGICAL_W - 64);
      enemies.push({
        x,
        y: -24,
        vx: (Math.random() - 0.5) * (42 + wave * 12),
        vy: (isCruiser ? 52 : 68) + wave * 11,
        w,
        h,
        hp: isCruiser ? 2 : 1,
        maxHp: isCruiser ? 2 : 1,
        pts: isCruiser ? 100 : 50,
        kind: isCruiser ? 'cruiser' : 'scout',
        phase: Math.random() * Math.PI * 2,
        hitFlash: 0,
      });
    };

    // Spawn an immediate welcoming formation so frame 1 is exciting!
    for (let i = 0; i < 4; i++) {
      enemies.push({
        x: 78 + i * 108,
        y: 48 + (i % 2) * 32,
        vx: i % 2 === 0 ? 28 : -28,
        vy: 42,
        w: i % 2 === 0 ? 26 : 32,
        h: 20,
        hp: i % 2 === 0 ? 1 : 2,
        maxHp: i % 2 === 0 ? 1 : 2,
        pts: i % 2 === 0 ? 50 : 100,
        kind: i % 2 === 0 ? 'scout' : 'cruiser',
        phase: i * 1.1,
        hitFlash: 0,
      });
    }

    const fireShot = (force = false) => {
      if (done) return;
      if (!force && player.cooldown > 0) return;
      player.cooldown = 0.145;
      lasers.push({ x: player.x - 8, y: player.y - 16, vy: -460 });
      lasers.push({ x: player.x + 8, y: player.y - 16, vy: -460 });
      onSfxRef.current('laser', 0.95 + Math.random() * 0.22);
    };

    const drawEnemy = (e: EnemyShip) => {
      ctx.save();
      ctx.translate(e.x, e.y);
      const flash = e.hitFlash > 0;
      if (e.kind === 'ufo') {
        ctx.fillStyle = flash ? '#FFFFFF' : '#A855F7';
        ctx.beginPath();
        ctx.ellipse(0, 2, e.w * 0.5, e.h * 0.36, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = flash ? '#FFFFFF' : '#38BDF8';
        ctx.beginPath();
        ctx.arc(0, -2, e.h * 0.42, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        [-12, 0, 12].forEach((bx) => {
          ctx.beginPath();
          ctx.arc(bx, 3, 2.3, 0, Math.PI * 2);
          ctx.fill();
        });
      } else if (e.kind === 'cruiser') {
        ctx.fillStyle = flash ? '#FFFFFF' : '#F59E0B';
        ctx.beginPath();
        ctx.moveTo(0, e.h * 0.52);
        ctx.lineTo(e.w * 0.52, -e.h * 0.12);
        ctx.lineTo(e.w * 0.34, -e.h * 0.5);
        ctx.lineTo(-e.w * 0.34, -e.h * 0.5);
        ctx.lineTo(-e.w * 0.52, -e.h * 0.12);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#1E0914';
        ctx.fillRect(-7, -6, 14, 8);
        ctx.fillStyle = '#FEF08A';
        ctx.fillRect(-5, -4, 4, 4);
        ctx.fillRect(1, -4, 4, 4);
        if (e.hp < e.maxHp) {
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = flash ? '#FFFFFF' : '#E11D48';
        ctx.beginPath();
        ctx.moveTo(0, e.h * 0.55);
        ctx.lineTo(e.w * 0.5, -e.h * 0.35);
        ctx.lineTo(0, -e.h * 0.12);
        ctx.lineTo(-e.w * 0.5, -e.h * 0.35);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    const drawPlayer = (timeSec: number) => {
      ctx.save();
      ctx.translate(player.x, player.y);

      // Flickering thruster flame
      const flameH = 9 + Math.sin(timeSec * 42) * 4;
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(-6, 12);
      ctx.lineTo(6, 12);
      ctx.lineTo(0, 12 + flameH);
      ctx.closePath();
      ctx.fill();

      // Main retro starfighter hull
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.moveTo(0, -20);
      ctx.lineTo(18, 12);
      ctx.lineTo(7, 8);
      ctx.lineTo(0, 13);
      ctx.lineTo(-7, 8);
      ctx.lineTo(-18, 12);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Cockpit canopy
      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath();
      ctx.ellipse(0, -4, 4, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Twin wing cannons
      ctx.fillStyle = '#E11D48';
      ctx.fillRect(-12, -2, 4, 11);
      ctx.fillRect(8, -2, 4, 11);

      ctx.restore();
    };

    const tick = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      const nowSec = ts / 1000;

      // Background void & scrolling starfield
      ctx.fillStyle = '#09030A';
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Subtle horizon glow
      const glow = ctx.createRadialGradient(
        LOGICAL_W / 2,
        LOGICAL_H * 0.92,
        16,
        LOGICAL_W / 2,
        LOGICAL_H * 0.92,
        LOGICAL_W * 0.56
      );
      glow.addColorStop(0, 'rgba(225, 29, 72, 0.28)');
      glow.addColorStop(0.55, 'rgba(37, 99, 235, 0.12)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        s.y += s.speed * dt;
        if (s.y > LOGICAL_H) {
          s.y = -4;
          s.x = Math.random() * LOGICAL_W;
        }
        ctx.fillStyle = `rgba(255, 251, 235, ${s.alpha})`;
        ctx.fillRect(s.x, s.y, s.size, s.size);
      }

      if (!done) {
        timeLeft = Math.max(0, timeLeft - dt);
        const ceilTime = Math.ceil(timeLeft);
        if (ceilTime !== lastShownTime) {
          lastShownTime = ceilTime;
          setHudTime(ceilTime);
        }

        wave = 1 + Math.floor((ROUND_SECONDS - timeLeft) / 5);
        if (wave !== lastShownWave) {
          lastShownWave = wave;
          setHudWave(wave);
        }

        if (timeLeft <= 0) {
          endBonus();
        }

        // Player movement (keyboard OR pointer drag target)
        let dir = 0;
        if (keys.left) dir -= 1;
        if (keys.right) dir += 1;
        if (dir !== 0) {
          targetX = null;
          player.x += dir * player.speed * dt;
        } else if (targetX !== null) {
          const dx = targetX - player.x;
          player.x += dx * Math.min(1, dt * 16);
        }
        player.x = Math.max(24, Math.min(LOGICAL_W - 24, player.x));

        // Continuous retro auto-fire + manual Space boost
        player.cooldown = Math.max(0, player.cooldown - dt);
        if (keys.fire || player.cooldown <= 0) {
          fireShot(keys.fire && player.cooldown <= 0.04);
        }

        // Spawn alien waves
        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          spawnEnemy(false);
          spawnTimer = Math.max(0.28, 0.72 - wave * 0.09);
        }
        ufoTimer -= dt;
        if (ufoTimer <= 0) {
          spawnEnemy(true);
          ufoTimer = 4.6;
        }
      }

      // Move & draw lasers
      ctx.fillStyle = '#FEF08A';
      for (let i = lasers.length - 1; i >= 0; i--) {
        const l = lasers[i];
        l.y += l.vy * dt;
        if (l.y < -20) {
          lasers.splice(i, 1);
          continue;
        }
        ctx.fillRect(l.x - 2, l.y - 8, 4, 14);
      }

      // Move enemies & resolve laser collisions
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        e.phase += dt * 3.1;
        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
        if (!done) {
          if (e.kind === 'ufo') {
            e.x += e.vx * dt;
            e.y += Math.sin(e.phase * 1.6) * 24 * dt;
          } else {
            e.x += (e.vx + Math.sin(e.phase) * 32) * dt;
            e.y += e.vy * dt;
            if (e.x < 22) {
              e.x = 22;
              e.vx = Math.abs(e.vx);
            } else if (e.x > LOGICAL_W - 22) {
              e.x = LOGICAL_W - 22;
              e.vx = -Math.abs(e.vx);
            }
          }
        }

        let destroyed = false;
        for (let j = lasers.length - 1; j >= 0; j--) {
          const l = lasers[j];
          if (
            Math.abs(l.x - e.x) < e.w * 0.56 &&
            Math.abs(l.y - e.y) < e.h * 0.62
          ) {
            lasers.splice(j, 1);
            e.hp -= 1;
            e.hitFlash = 0.08;
            if (e.hp <= 0) {
              destroyed = true;
              const earned = e.pts + (wave - 1) * 15;
              score += earned;
              kills += 1;
              setHudScore(score);
              setHudKills(kills);
              onSfxRef.current('shipboom', e.kind === 'ufo' ? 0.75 : e.kind === 'cruiser' ? 0.9 : 1.15);
              spawnBurst(
                e.x,
                e.y,
                e.kind === 'ufo' ? '#A855F7' : e.kind === 'cruiser' ? '#F59E0B' : '#E11D48',
                e.kind === 'ufo' ? 22 : 14
              );
              popups.push({
                x: e.x,
                y: e.y - 6,
                text: `+${earned}`,
                life: 0.72,
                maxLife: 0.72,
                color: e.kind === 'ufo' ? '#E879F9' : '#FEF08A',
              });
              break;
            }
          }
        }

        if (
          destroyed ||
          e.y > LOGICAL_H + 30 ||
          (e.kind === 'ufo' && (e.x < -60 || e.x > LOGICAL_W + 60))
        ) {
          enemies.splice(i, 1);
          continue;
        }
        drawEnemy(e);
      }

      // Draw player ship
      drawPlayer(nowSec);

      // Update & draw explosions
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
      }
      ctx.globalAlpha = 1;

      // Floating +PT popups
      ctx.font = '900 14px Orbitron, sans-serif';
      ctx.textAlign = 'center';
      for (let i = popups.length - 1; i >= 0; i--) {
        const pop = popups[i];
        pop.life -= dt;
        if (pop.life <= 0) {
          popups.splice(i, 1);
          continue;
        }
        pop.y -= 34 * dt;
        ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
      }
      ctx.globalAlpha = 1;

      // Subtle CRT scanline sheen
      ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
      for (let y = 0; y < LOGICAL_H; y += 4) {
        ctx.fillRect(0, y, LOGICAL_W, 1.5);
      }

      rafId = requestAnimationFrame(tick);
    };

    const setTargetFromPointer = (clientX: number) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0) return;
      targetX = Math.max(24, Math.min(LOGICAL_W - 24, ((clientX - rect.left) / rect.width) * LOGICAL_W));
    };

    const handlePointerDown = (e: PointerEvent) => {
      e.stopPropagation();
      setTargetFromPointer(e.clientX);
      fireShot(true);
    };
    const handlePointerMove = (e: PointerEvent) => {
      e.stopPropagation();
      if (e.buttons > 0 || e.pointerType === 'touch') {
        setTargetFromPointer(e.clientX);
      }
    };
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      targetX = Math.max(24, Math.min(LOGICAL_W - 24, player.x + Math.sign(delta) * 26));
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        keys.left = true;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        keys.right = true;
      } else if (e.code === 'Space' || e.code === 'ArrowUp') {
        e.preventDefault();
        keys.fire = true;
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
      else if (e.code === 'Space' || e.code === 'ArrowUp') keys.fire = false;
    };

    canvas.addEventListener('pointerdown', handlePointerDown);
    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      if (exitTimer !== null) window.clearTimeout(exitTimer);
      canvas.removeEventListener('pointerdown', handlePointerDown);
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('wheel', handleWheel);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onPointerMove={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      className="absolute inset-2 sm:inset-4 z-40 flex items-center justify-center pointer-events-auto"
    >
      <div className="w-full max-w-[560px] max-h-full rounded-2xl bg-[#11050B] border-[3px] border-amber-400 shadow-[0_14px_40px_rgba(0,0,0,0.92)] flex flex-col overflow-hidden">
        {/* Top Arcade Video Mode Header */}
        <div className="shrink-0 px-3 py-1.5 bg-[#1C070E] border-b-2 border-rose-600/80 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Rocket className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
            <span className="font-retro text-[8px] sm:text-[9px] text-amber-300 tracking-wider truncate">
              SPECIAL BONUS
            </span>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 font-mono-tabular text-xs font-extrabold">
            <span className="inline-flex items-center gap-1 text-rose-300" title="Navicelle distrutte">
              <Crosshair className="w-3.5 h-3.5 text-rose-500" aria-hidden="true" />
              {hudKills}
            </span>
            <span className="inline-flex items-center gap-1 text-amber-300" title="Ondata">
              <Flame className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
              W{hudWave}
            </span>
            <span className="text-sky-300">+{hudScore}</span>
            <span className="px-1.5 py-0.5 rounded bg-rose-700 text-amber-100 text-[11px]">
              {hudTime}s
            </span>
          </div>
        </div>

        {/* Classic CRT Shooter Canvas */}
        <div className="relative flex-1 min-h-0 aspect-[4/3] w-full bg-[#09030A] mx-auto max-h-[58vh]">
          <canvas
            ref={canvasRef}
            width={LOGICAL_W}
            height={LOGICAL_H}
            className="w-full h-full block touch-none cursor-crosshair"
          />

          {summary && (
            <div className="absolute inset-0 bg-[#0b0408]/90 flex flex-col items-center justify-center text-center gap-2 p-4">
              <Trophy className="w-10 h-10 text-amber-400" aria-hidden="true" />
              <p className="font-retro text-xs sm:text-sm text-amber-300">BONUS COMPLETATO!</p>
              <p className="font-arcade text-sm sm:text-base font-extrabold text-white">
                {summary.kills} navicelle distrutte
              </p>
              <p className="font-mono-tabular text-2xl font-black text-rose-400">
                +{summary.score} PUNTI
              </p>
            </div>
          )}
        </div>

        {/* Bottom Hint / Skip-Bank Bar */}
        <div className="shrink-0 px-3 py-1.5 bg-[#1C070E] border-t-2 border-rose-600/80 flex items-center justify-between gap-2">
          <span className="font-arcade text-[9.5px] sm:text-[10px] text-amber-200/90 truncate">
            Trascina, usa ← → o scorri per muoverti · Tocca per sparare
          </span>
          <button
            type="button"
            onClick={() => finishGameRef.current?.()}
            className="px-2.5 py-1 rounded-lg bg-amber-400 text-[#1C050B] font-arcade text-[10px] font-black uppercase tracking-wider shrink-0 cursor-pointer hover:bg-amber-300"
          >
            Incassa
          </button>
        </div>
      </div>
    </div>
  );
}
