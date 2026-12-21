import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  ChevronDown,
  ChevronUp,
  CornerUpLeft,
  CornerUpRight,
  Mic,
  Rocket,
  RotateCcw,
  Skull,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { MobileKidFlipper3DEngine } from './flipper/engine3d';
import { GlobalNavigator } from './flipper/GlobalNavigator';
import { SpaceShooterBonus } from './flipper/SpaceShooterBonus';
import { CameraMode, FlipperHudState } from './flipper/types';

const INITIAL_HUD: FlipperHudState = {
  score: 0,
  highScore: 0,
  balls: 3,
  profilePoints: 850,
  status: 'Tocca MOLLA!',
  nextBallLabel: 'Canali',
  won: false,
  tilted: false,
  muted: false,
  procScoring: false,
  procStatusText: 'ATTIVA',
  procChipSub: 'BUMPER BUS',
  leftPressed: false,
  rightPressed: false,
  upperLeftPressed: false,
  upperRightPressed: false,
  level: 'lower',
  gameOver: false,
  cameraMode: 'arcade',
  combo: 0,
  bonusActive: false,
};

const BADGE_IMAGE_SRC = '/assets/aistudio/image_1_71625b83.png';

const CAMERA_LABELS: { id: CameraMode; label: string }[] = [
  { id: 'arcade', label: 'Arcade' },
  { id: 'action', label: 'Action' },
  { id: 'top', label: 'Top' },
];

export default function App() {
  const stageRef = useRef<HTMLElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<MobileKidFlipper3DEngine | null>(null);
  const [hud, setHud] = useState<FlipperHudState>(INITIAL_HUD);
  const [rewardClaimed, setRewardClaimed] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const bonusActiveRef = useRef(false);
  bonusActiveRef.current = hud.bonusActive;

  useEffect(() => {
    const container = mountRef.current;
    const stage = stageRef.current;
    if (!container || !stage) return;

    const engine = new MobileKidFlipper3DEngine(container, (nextState) => {
      setHud(nextState);
    });
    engineRef.current = engine;
    engine.start();

    // Multi-touch / mouse pointer drag controls on the 3D screen
    const activePointers = new Map<number, 'left' | 'right'>();
    let wheelLeftTimer: number | null = null;
    let wheelRightTimer: number | null = null;

    const syncPointersToFlippers = () => {
      let hasLeft = false;
      let hasRight = false;
      activePointers.forEach((side) => {
        if (side === 'left') hasLeft = true;
        if (side === 'right') hasRight = true;
      });
      if (wheelLeftTimer === null) {
        engine.setLeft(hasLeft);
        engine.setUpperLeft(hasLeft);
      }
      if (wheelRightTimer === null) {
        engine.setRight(hasRight);
        engine.setUpperRight(hasRight);
      }
    };

    const sideFromClientX = (clientX: number): 'left' | 'right' => {
      const rect = stage.getBoundingClientRect();
      return clientX < rect.left + rect.width / 2 ? 'left' : 'right';
    };

    const handleStagePointerDown = (e: PointerEvent) => {
      if (bonusActiveRef.current) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const side = sideFromClientX(e.clientX);
      activePointers.set(e.pointerId, side);
      try {
        stage.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture is unsupported
      }
      const leftActive = side === 'left' || Array.from(activePointers.values()).includes('left');
      const rightActive = side === 'right' || Array.from(activePointers.values()).includes('right');
      engine.setLeft(leftActive);
      engine.setUpperLeft(leftActive);
      engine.setRight(rightActive);
      engine.setUpperRight(rightActive);
    };

    const handleStagePointerMove = (e: PointerEvent) => {
      if (!activePointers.has(e.pointerId)) return;
      const nextSide = sideFromClientX(e.clientX);
      if (activePointers.get(e.pointerId) !== nextSide) {
        activePointers.set(e.pointerId, nextSide);
        syncPointersToFlippers();
      }
    };

    const handleStagePointerUp = (e: PointerEvent) => {
      if (!activePointers.has(e.pointerId)) return;
      activePointers.delete(e.pointerId);
      syncPointersToFlippers();
    };

    // Mouse wheel / trackpad scroll controls for flippers
    const pulseFlipperFromWheel = (side: 'left' | 'right') => {
      if (side === 'left') {
        engine.setLeft(true);
        engine.setUpperLeft(true);
        if (wheelLeftTimer !== null) window.clearTimeout(wheelLeftTimer);
        wheelLeftTimer = window.setTimeout(() => {
          wheelLeftTimer = null;
          syncPointersToFlippers();
        }, 190);
      } else {
        engine.setRight(true);
        engine.setUpperRight(true);
        if (wheelRightTimer !== null) window.clearTimeout(wheelRightTimer);
        wheelRightTimer = window.setTimeout(() => {
          wheelRightTimer = null;
          syncPointersToFlippers();
        }, 190);
      }
    };

    const handleStageWheel = (e: WheelEvent) => {
      if (bonusActiveRef.current) return;
      e.preventDefault();
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        if (e.deltaX < -2) pulseFlipperFromWheel('left');
        else if (e.deltaX > 2) pulseFlipperFromWheel('right');
      } else {
        if (e.deltaY < -2) pulseFlipperFromWheel('left');
        else if (e.deltaY > 2) pulseFlipperFromWheel('right');
      }
    };

    const handleMotion = (e: DeviceMotionEvent) => engine.handleDeviceMotion(e);

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'TEXTAREA')
      ) {
        return;
      }
      if (e.code === 'KeyT') {
        engine.triggerTilt();
        return;
      }
      if (e.code === 'KeyM') {
        engine.toggleMute();
        return;
      }
      if (e.code === 'KeyH') {
        setDockCollapsed((v) => !v);
        setNavOpen(false);
        return;
      }
      if (e.code === 'Digit1') {
        engine.setCameraMode('arcade');
        return;
      }
      if (e.code === 'Digit2') {
        engine.setCameraMode('action');
        return;
      }
      if (e.code === 'Digit3') {
        engine.setCameraMode('top');
        return;
      }
      if (bonusActiveRef.current) return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        engine.setLeft(true);
      }
      if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        engine.setRight(true);
      }
      if (e.code === 'KeyQ') {
        e.preventDefault();
        engine.setUpperLeft(true);
      }
      if (e.code === 'KeyE') {
        e.preventDefault();
        engine.setUpperRight(true);
      }
      if (e.code === 'Tab') {
        e.preventDefault();
        engine.toggleLevel();
      }
      if (e.code === 'Space' || e.code === 'ArrowDown') {
        e.preventDefault();
        engine.tapLaunch();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (bonusActiveRef.current) return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') engine.setLeft(false);
      if (e.code === 'ArrowRight' || e.code === 'KeyD') engine.setRight(false);
      if (e.code === 'KeyQ') engine.setUpperLeft(false);
      if (e.code === 'KeyE') engine.setUpperRight(false);
    };

    const handleBlur = () => {
      activePointers.clear();
      if (wheelLeftTimer !== null) {
        window.clearTimeout(wheelLeftTimer);
        wheelLeftTimer = null;
      }
      if (wheelRightTimer !== null) {
        window.clearTimeout(wheelRightTimer);
        wheelRightTimer = null;
      }
      engine.setLeft(false);
      engine.setRight(false);
      engine.setUpperLeft(false);
      engine.setUpperRight(false);
    };

    stage.addEventListener('pointerdown', handleStagePointerDown);
    stage.addEventListener('pointermove', handleStagePointerMove);
    stage.addEventListener('pointerup', handleStagePointerUp);
    stage.addEventListener('pointercancel', handleStagePointerUp);
    stage.addEventListener('wheel', handleStageWheel, { passive: false });

    window.addEventListener('devicemotion', handleMotion);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);

    return () => {
      if (wheelLeftTimer !== null) window.clearTimeout(wheelLeftTimer);
      if (wheelRightTimer !== null) window.clearTimeout(wheelRightTimer);
      stage.removeEventListener('pointerdown', handleStagePointerDown);
      stage.removeEventListener('pointermove', handleStagePointerMove);
      stage.removeEventListener('pointerup', handleStagePointerUp);
      stage.removeEventListener('pointercancel', handleStagePointerUp);
      stage.removeEventListener('wheel', handleStageWheel);
      window.removeEventListener('devicemotion', handleMotion);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const handleClaim = () => {
    setRewardClaimed(true);
    engineRef.current?.claimReward();
  };

  const handleReset = () => {
    setRewardClaimed(false);
    engineRef.current?.resetGame();
  };

  return (
    <div className="w-full h-dvh max-h-dvh overflow-hidden flex flex-col bg-[#0b0408] text-slate-50 font-body select-none">
      {/* Row 1: Compact Top Arcade Header Strip (never overlaps the 3D marquee) */}
      <header className="shrink-0 z-20 px-2.5 pt-2 pb-1 flex justify-center">
        <div className="w-full max-w-[720px] rounded-2xl bg-[#0D061A] border-2 border-electric-blue/80 shadow-[0_4px_16px_rgba(0,0,0,0.65)] px-2.5 py-1 flex items-center justify-between gap-2">
          {/* Left: Reset + Leo Avatar + Title */}
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={handleReset}
              aria-label="Nuova partita"
              title="Riavvia partita"
              className="btn-3d-dome inline-flex items-center justify-center w-8 h-8 rounded-full bg-retro-surface text-electric-blue border-2 border-electric-blue shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <div
              className="leo-avatar-transit w-8 h-8 rounded-full bg-retro-surface border-2 border-neon-pink flex items-center justify-center shrink-0"
              title="Leo Avatar"
            >
              <svg viewBox="0 0 48 48" className="w-6 h-6" aria-hidden="true">
                <rect x="11" y="6" width="26" height="36" rx="7" fill="#140B29" stroke="#FF2A85" strokeWidth="2.5" />
                <rect x="15" y="13" width="18" height="16" rx="4" fill="#00F0FF" stroke="#05020A" strokeWidth="2" />
                <circle cx="20" cy="20" r="2.2" fill="#05020A" />
                <circle cx="28" cy="20" r="2.2" fill="#05020A" />
                <path d="M20 25 Q24 28 28 25" fill="none" stroke="#05020A" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </div>

            <div className="hidden sm:block min-w-0">
              <span className="block font-retro text-[6.5px] tracking-wider text-neon-pink leading-none">
                NEON ARCADE · 198X
              </span>
              <h1 className="font-arcade text-xs font-extrabold text-electric-blue neon-text-blue leading-tight uppercase tracking-wide truncate">
                Flipper 3D
              </h1>
            </div>
          </div>

          {/* Center: Compact Scoreboard */}
          <div className="flex items-center gap-2.5 sm:gap-4 px-2.5 py-0.5 rounded-xl bg-[#05020A] border border-neon-violet/70">
            <div className="flex flex-col items-center leading-none">
              <span className="font-retro text-[6px] text-electric-blue">PUNTI</span>
              <span className="font-mono-tabular text-sm font-extrabold text-neon-pink neon-text-pink">
                {hud.score}
              </span>
            </div>
            <div className="w-px h-5 bg-neon-violet/50" />
            <div className="flex flex-col items-center leading-none">
              <span className="font-retro text-[6px] text-neon-pink">TARGET</span>
              <span className="font-mono-tabular text-sm font-extrabold text-electric-blue neon-text-blue">
                500
              </span>
            </div>
            <div className="w-px h-5 bg-neon-violet/50" />
            <div className="flex flex-col items-center leading-none">
              <span className="font-retro text-[6px] text-electric-blue">PALLINE</span>
              <span className="font-mono-tabular text-sm font-extrabold text-white">
                {hud.balls}
              </span>
            </div>
            <div className="w-px h-5 bg-neon-violet/50" />
            <div className="flex flex-col items-center leading-none">
              <span className="font-retro text-[6px] text-amber-300">PIANO</span>
              <span
                className={`font-mono-tabular text-xs font-extrabold ${
                  hud.level === 'upper' ? 'text-amber-300' : 'text-emerald-300'
                }`}
              >
                {hud.level === 'upper' ? 'SUP' : 'INF'}
              </span>
            </div>
            {hud.combo >= 2 && (
              <>
                <div className="w-px h-5 bg-neon-violet/50" />
                <div className="flex flex-col items-center leading-none">
                  <span className="font-retro text-[6px] text-sunny">COMBO</span>
                  <span className="font-mono-tabular text-sm font-extrabold text-sunny">
                    x{hud.combo}
                  </span>
                </div>
              </>
            )}
          </div>

          {/* Right: Mute + Star Profile Points */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => engineRef.current?.toggleMute()}
              aria-label={hud.muted ? 'Attiva audio' : 'Silenzia audio'}
              title={hud.muted ? 'Attiva audio (M)' : 'Silenzia audio (M)'}
              className="btn-3d-dome inline-flex items-center justify-center w-8 h-8 rounded-full bg-retro-surface text-electric-blue border-2 border-electric-blue/80 cursor-pointer"
            >
              {hud.muted ? (
                <VolumeX className="w-3.5 h-3.5 text-neon-pink" aria-hidden="true" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>

            <div className="btn-3d-dome inline-flex items-center gap-1 px-2 py-1 rounded-full bg-retro-surface text-white border-2 border-neon-pink">
              <Star className="w-3 h-3 text-neon-pink fill-neon-pink" aria-hidden="true" />
              <span className="font-mono-tabular text-xs font-extrabold leading-none">
                {hud.profilePoints}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Row 2: Unobstructed Interactive 3D Pinball Stage (touch/drag/scroll directly to move flippers) */}
      <main
        ref={stageRef}
        title="Tocca, trascina o scorri a sinistra/destra per muovere le palette"
        className="flex-1 min-h-0 w-full relative overflow-hidden touch-none cursor-pointer"
      >
        <div ref={mountRef} className="w-full h-full pointer-events-none" />

        {/* Panic Tilt Alert Overlay (docked low so monster behind backbox stays fully visible!) */}
        {hud.tilted && (
          <div
            role="alert"
            className="pointer-events-none absolute left-1/2 bottom-3 -translate-x-1/2 z-30 rounded-2xl bg-rose-700 text-white border-[3px] border-amber-400 px-5 py-2.5 shadow-[0_0_24px_rgba(220,38,38,0.9)] flex items-center gap-3"
          >
            <Skull className="w-7 h-7 text-amber-300 shrink-0" aria-hidden="true" />
            <div className="flex flex-col leading-tight">
              <span className="font-retro text-xs sm:text-sm tracking-wider text-amber-300">
                TILT PANICO!
              </span>
              <span className="font-arcade text-[11px] font-bold text-white">
                Il mostro scuote il flipper! Controlli persi (-50 pt)
              </span>
            </div>
          </div>
        )}

        {/* Classic Arcade Space Shooter Special Bonus Mode */}
        {hud.bonusActive && (
          <SpaceShooterBonus
            onSfx={(type, pitch) => engineRef.current?.playSfx(type, pitch)}
            onFinish={(earnedPoints, shipsDestroyed) =>
              engineRef.current?.finishSpecialBonus(earnedPoints, shipsDestroyed)
            }
          />
        )}

        {/* Win Banner */}
        {hud.won && !hud.bonusActive && (
          <div className="absolute top-2 left-1/2 -translate-x-1/2 z-30 w-[min(400px,92vw)] rounded-2xl bg-[#0D061A] text-white border-[2.5px] border-neon-pink neon-box-pink p-2 flex items-center justify-between gap-2 shadow-2xl">
            <div className="flex items-center gap-2 min-w-0">
              <div className="flipper-badge-float-wrap w-9 h-10 shrink-0 flex items-center justify-center overflow-hidden">
                <img
                  src={BADGE_IMAGE_SRC}
                  alt="Badge Flipper Vincitore"
                  referrerPolicy="no-referrer"
                  className="flipper-badge-3d w-9 h-10 object-contain"
                />
              </div>
              <div className="min-w-0">
                <p className="font-retro text-[9.5px] text-neon-pink neon-text-pink">
                  Super Flipper!
                </p>
                <p className="font-arcade text-[10px] text-electric-blue truncate">
                  {rewardClaimed
                    ? 'Premio ritirato! Rigioca!'
                    : '+50 punti aggiunti al profilo'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={rewardClaimed ? handleReset : handleClaim}
              className="btn-3d-dome px-3 py-1 rounded-full bg-electric-blue text-retro-void border-2 border-white font-arcade text-[11px] font-bold uppercase tracking-wider shrink-0 cursor-pointer"
            >
              {rewardClaimed ? 'Gioca' : 'Ritira'}
            </button>
          </div>
        )}
      </main>

      {/* Navigator Popover (positioned cleanly without causing overflow) */}
      <GlobalNavigator
        open={navOpen && !dockCollapsed}
        onClose={() => setNavOpen(false)}
        muted={hud.muted}
        onToggleMute={() => engineRef.current?.toggleMute()}
        onResetGame={handleReset}
        onTriggerLaunch={() => engineRef.current?.tapLaunch()}
        onNotify={(msg) => engineRef.current?.setCustomStatus(msg)}
      />

      {/* Row 3: Compact Collapsible Bottom Control Deck (inside the single viewport, never covers flippers) */}
      <div className="shrink-0 z-20 px-2 pb-1.5 pt-0.5 flex flex-col items-center">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setDockCollapsed((v) => !v);
              setNavOpen(false);
            }}
            aria-expanded={!dockCollapsed}
            className="px-3 py-0.5 rounded-t-xl bg-[#0D061A] text-electric-blue border-2 border-b-0 border-neon-pink/80 font-arcade text-[9px] font-bold uppercase tracking-wider inline-flex items-center gap-1 cursor-pointer"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="w-3 h-3" aria-hidden="true" />
                <span>Comandi</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3 h-3" aria-hidden="true" />
                <span>Nascondi</span>
              </>
            )}
          </button>

          {dockCollapsed && (
            <button
              type="button"
              onClick={() => engineRef.current?.triggerTilt()}
              disabled={hud.tilted || hud.bonusActive}
              title="Attiva Tilt Panico (T)"
              className="px-2.5 py-0.5 rounded-t-xl bg-rose-700 text-amber-200 border-2 border-b-0 border-amber-400 font-arcade text-[9px] font-black uppercase tracking-wider inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <AlertTriangle className="w-3 h-3 text-amber-300" aria-hidden="true" />
              <span>TILT</span>
            </button>
          )}
        </div>

        {!dockCollapsed && (
          <footer className="w-full max-w-[600px] rounded-2xl bg-[#0D061A] border-2 border-neon-pink shadow-[0_6px_24px_rgba(0,0,0,0.75)] p-1.5 flex flex-col gap-1">
            {/* Sub-bar: Camera Switcher + Prominent TILT PANICO Button + Nav */}
            <div className="flex flex-wrap items-center justify-between gap-1.5 px-0.5">
              <div className="inline-flex items-center gap-0.5 bg-[#05020A] p-0.5 rounded-xl border border-electric-blue/40">
                <Camera className="w-3 h-3 text-electric-blue ml-1 mr-0.5 shrink-0" aria-hidden="true" />
                {CAMERA_LABELS.map((cam) => {
                  const active = hud.cameraMode === cam.id;
                  return (
                    <button
                      key={cam.id}
                      type="button"
                      onClick={() => engineRef.current?.setCameraMode(cam.id)}
                      className={`px-2 py-0.5 rounded-lg font-arcade text-[9px] font-bold uppercase tracking-wider cursor-pointer transition-colors ${
                        active
                          ? 'bg-electric-blue text-retro-void'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {cam.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => engineRef.current?.triggerTilt()}
                  disabled={hud.tilted || hud.bonusActive}
                  title="Attiva Tilt Panico (T)"
                  className="btn-3d-dome inline-flex items-center gap-1 px-2.5 py-1 rounded-full border-2 border-amber-400 bg-rose-700 text-white hover:bg-rose-600 disabled:opacity-50 font-arcade text-[9.5px] font-black uppercase tracking-wider cursor-pointer shrink-0 shadow-[0_0_12px_rgba(225,29,72,0.5)]"
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
                  <span>TILT</span>
                </button>
                <button
                  type="button"
                  onClick={() => setNavOpen((v) => !v)}
                  aria-expanded={navOpen}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border font-arcade text-[9px] font-bold uppercase tracking-wider cursor-pointer shrink-0 ${
                    navOpen
                      ? 'bg-sunny text-ink border-white'
                      : 'bg-retro-surface text-sunny border-sunny/70'
                  }`}
                >
                  <Mic className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>Nav</span>
                </button>
              </div>
            </div>

            {/* Upper Level (Piano Superiore) Dedicated Flippers + Deck Switch */}
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onPointerDown={() => engineRef.current?.setUpperLeft(true)}
                onPointerUp={() => engineRef.current?.setUpperLeft(false)}
                onPointerLeave={() => engineRef.current?.setUpperLeft(false)}
                onPointerCancel={() => engineRef.current?.setUpperLeft(false)}
                className={`btn-3d-dome min-h-8 rounded-lg bg-[#1A0E24] text-amber-300 border-2 border-amber-400 flex items-center justify-center gap-1 cursor-pointer select-none ${
                  hud.upperLeftPressed ? 'is-pressed bg-amber-500/20' : ''
                }`}
              >
                <CornerUpLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="font-arcade text-[9px] font-bold tracking-wider">UP SX (Q)</span>
              </button>

              <button
                type="button"
                onClick={() => engineRef.current?.toggleLevel()}
                title="Passa tra piano superiore e inferiore (Tab)"
                className={`btn-3d-dome min-h-8 rounded-lg border-2 font-arcade text-[9px] font-black tracking-wider flex items-center justify-center gap-1 cursor-pointer select-none ${
                  hud.level === 'upper'
                    ? 'bg-amber-400 text-[#1C050B] border-white'
                    : 'bg-emerald-950 text-emerald-300 border-emerald-400'
                }`}
              >
                <span>{hud.level === 'upper' ? '⚽ RIGORI' : 'AI RIGORI'}</span>
              </button>

              <button
                type="button"
                onPointerDown={() => engineRef.current?.setUpperRight(true)}
                onPointerUp={() => engineRef.current?.setUpperRight(false)}
                onPointerLeave={() => engineRef.current?.setUpperRight(false)}
                onPointerCancel={() => engineRef.current?.setUpperRight(false)}
                className={`btn-3d-dome min-h-8 rounded-lg bg-[#1A0E24] text-amber-300 border-2 border-amber-400 flex items-center justify-center gap-1 cursor-pointer select-none ${
                  hud.upperRightPressed ? 'is-pressed bg-amber-500/20' : ''
                }`}
              >
                <span className="font-arcade text-[9px] font-bold tracking-wider">UP DX (E)</span>
                <CornerUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            {/* Lower Level (Piano Inferiore) Main Flippers + Launch Spring */}
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onPointerDown={() => engineRef.current?.setLeft(true)}
                onPointerUp={() => engineRef.current?.setLeft(false)}
                onPointerLeave={() => engineRef.current?.setLeft(false)}
                onPointerCancel={() => engineRef.current?.setLeft(false)}
                className={`btn-3d-dome min-h-10 rounded-xl bg-retro-surface text-electric-blue border-[2.5px] border-electric-blue neon-box-blue flex items-center justify-center gap-1 cursor-pointer select-none ${
                  hud.leftPressed ? 'is-pressed' : ''
                }`}
              >
                <CornerUpLeft className="w-4 h-4" aria-hidden="true" />
                <span className="font-arcade text-[9.5px] font-bold tracking-wider">GIÙ SX</span>
              </button>

              <button
                type="button"
                onPointerDown={() => engineRef.current?.startSpringCharge()}
                onPointerUp={() => engineRef.current?.releaseSpring()}
                onPointerLeave={() => engineRef.current?.releaseSpring()}
                onPointerCancel={() => engineRef.current?.releaseSpring()}
                onClick={() => engineRef.current?.tapLaunch()}
                className="btn-3d-dome min-h-10 rounded-xl bg-retro-surface text-white border-[2.5px] border-neon-pink neon-box-pink flex items-center justify-center gap-1 cursor-pointer select-none"
              >
                <Rocket className="w-4 h-4 text-neon-pink" aria-hidden="true" />
                <span className="font-arcade text-[9.5px] font-bold tracking-wider">MOLLA</span>
              </button>

              <button
                type="button"
                onPointerDown={() => engineRef.current?.setRight(true)}
                onPointerUp={() => engineRef.current?.setRight(false)}
                onPointerLeave={() => engineRef.current?.setRight(false)}
                onPointerCancel={() => engineRef.current?.setRight(false)}
                className={`btn-3d-dome min-h-10 rounded-xl bg-retro-surface text-electric-blue border-[2.5px] border-neon-violet flex items-center justify-center gap-1 cursor-pointer select-none ${
                  hud.rightPressed ? 'is-pressed' : ''
                }`}
              >
                <span className="font-arcade text-[9.5px] font-bold tracking-wider">GIÙ DX</span>
                <CornerUpRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </footer>
        )}
      </div>
    </div>
  );
}
