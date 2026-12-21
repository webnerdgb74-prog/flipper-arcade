import {
  Camera,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudRain,
  Grid,
  Pause,
  Play,
  RotateCcw,
  Sun,
} from 'lucide-react';
import type {
  CameraPresetId,
  DeliveryPlan,
  FinishId,
  LightingId,
  MatchStats,
  PitchId,
  SceneId,
  ShotType,
  WeatherId,
} from '../types.ts';
import { FINISH_PRESETS } from '../scene/materials.ts';
import { PITCH_CONFIGS, SHOT_LABELS, WEATHER_CONFIGS } from '../cricket/config.ts';

interface ControlDockProps {
  sceneId: SceneId;
  onSelectScene: (id: SceneId) => void;
  hasDataTable: boolean;
  collapsed: boolean;
  onToggleCollapse: () => void;
  isLightBackdrop: boolean;
  // Studio 3D controls
  explode: number;
  onChangeExplode: (value: number) => void;
  finish: FinishId;
  onChangeFinish: (id: FinishId) => void;
  lighting: LightingId;
  onChangeLighting: (id: LightingId) => void;
  cameraPreset: CameraPresetId;
  onChangeCameraPreset: (id: CameraPresetId) => void;
  autoMotion: boolean;
  onToggleMotion: () => void;
  wireframe: boolean;
  onToggleWireframe: () => void;
  onSnapshot: () => void;
  // Cricket game controls
  weather: WeatherId;
  onChangeWeather: (id: WeatherId) => void;
  pitch: PitchId;
  onChangePitch: (id: PitchId) => void;
  shotType: ShotType;
  onChangeShotType: (shot: ShotType) => void;
  cricketPhase: 'ready' | 'bowling' | 'resolving';
  meterPos: number;
  lastMeterPos: number | null;
  activePlan: DeliveryPlan | null;
  match: MatchStats;
  onPrimaryAction: () => void;
  onResetMatch: () => void;
}

const SCENE_OPTIONS: Array<{ id: SceneId; label: string }> = [
  { id: 'cricket', label: 'Cricket Match' },
  { id: 'chronograph', label: 'Chronograph' },
  { id: 'turbine', label: 'Turbine' },
  { id: 'pavilion', label: 'Pavilion' },
  { id: 'microscope', label: 'Microscope' },
];

const LIGHTING_OPTIONS: Array<{ id: LightingId; label: string }> = [
  { id: 'warm-studio', label: 'Warm' },
  { id: 'cool-gallery', label: 'Cool' },
  { id: 'dramatic-rim', label: 'Rim' },
  { id: 'cyclorama', label: 'Light' },
];

const CAMERA_OPTIONS: Array<{ id: CameraPresetId; label: string }> = [
  { id: 'hero', label: 'Hero' },
  { id: 'detail', label: 'Close' },
  { id: 'side', label: 'Side' },
  { id: 'top', label: 'Top' },
];

const WEATHER_ORDER: WeatherId[] = ['sunny', 'overcast', 'rainy'];
const PITCH_ORDER: PitchId[] = ['dry', 'balanced', 'green', 'damp'];
const SHOT_ORDER: ShotType[] = ['defend', 'drive', 'loft'];

export function ControlDock(props: ControlDockProps) {
  const {
    sceneId,
    onSelectScene,
    hasDataTable,
    collapsed,
    onToggleCollapse,
    isLightBackdrop,
    explode,
    onChangeExplode,
    finish,
    onChangeFinish,
    lighting,
    onChangeLighting,
    cameraPreset,
    onChangeCameraPreset,
    autoMotion,
    onToggleMotion,
    wireframe,
    onToggleWireframe,
    onSnapshot,
    weather,
    onChangeWeather,
    pitch,
    onChangePitch,
    shotType,
    onChangeShotType,
    cricketPhase,
    meterPos,
    lastMeterPos,
    activePlan,
    match,
    onPrimaryAction,
    onResetMatch,
  } = props;

  const isCricket = sceneId === 'cricket';
  const surface = isLightBackdrop
    ? 'bg-white/92 text-slate-900 border-slate-900/14'
    : 'bg-[#10141c]/92 text-slate-100 border-white/12';
  const subtleText = isLightBackdrop ? 'text-slate-500' : 'text-slate-400';
  const segWrap = isLightBackdrop ? 'bg-slate-900/6' : 'bg-white/6';
  const activeBtn = isLightBackdrop
    ? 'bg-slate-900 text-white'
    : 'bg-amber-500 text-slate-950 font-semibold';
  const idleBtn = isLightBackdrop
    ? 'text-slate-600 hover:text-slate-900 hover:bg-slate-900/6'
    : 'text-slate-300 hover:text-white hover:bg-white/8';
  const divider = isLightBackdrop ? 'bg-slate-900/12' : 'bg-white/12';

  const sweetCenter = activePlan ? activePlan.sweetSpotCenter : 0.54;
  const sweetWidth = activePlan ? activePlan.sweetSpotWidth : 0.085 * WEATHER_CONFIGS[weather].sweetSpotScale;
  const goodWidth = activePlan ? activePlan.goodWidth : sweetWidth * 2.3;

  const weatherMeta = WEATHER_CONFIGS[weather];
  const pitchMeta = PITCH_CONFIGS[pitch];

  const primaryLabel =
    match.status !== 'ready'
      ? 'New Match'
      : cricketPhase === 'bowling'
        ? 'Swing Now'
        : cricketPhase === 'resolving'
          ? 'Resolving'
          : 'Bowl';

  const sceneList = hasDataTable
    ? [...SCENE_OPTIONS, { id: 'data-sculpture' as SceneId, label: 'Doc 3D Data' }]
    : [...SCENE_OPTIONS, { id: 'data-sculpture' as SceneId, label: 'Data Matrix' }];

  return (
    <div
      className="pointer-events-none fixed bottom-4 left-1/2 z-20 flex w-[min(980px,95vw)] -translate-x-1/2 flex-col items-center transition-transform duration-200 ease-out"
      style={{ transform: collapsed ? 'translate(-50%, calc(100% - 34px))' : 'translate(-50%, 0)' }}
    >
      {/* Collapse handle */}
      <button
        type="button"
        onClick={onToggleCollapse}
        className={`pointer-events-auto mb-1.5 flex items-center gap-1.5 rounded-t-lg rounded-b-md border px-3 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${surface}`}
      >
        {collapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        <span>{collapsed ? 'Show Controls' : 'Hide Controls'}</span>
      </button>

      {/* Main Dock */}
      <div className={`pointer-events-auto w-full rounded-2xl border px-3.5 py-3 shadow-2xl ${surface}`}>
        {/* Row 1: Scene switcher + Camera presets + Snapshot */}
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b pb-2.5 border-current/10">
          <div className={`flex items-center gap-1 overflow-x-auto rounded-lg p-1 ${segWrap}`}>
            {sceneList.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectScene(item.id)}
                className={`rounded-md px-2.5 py-1 text-xs whitespace-nowrap shrink-0 transition-colors ${
                  sceneId === item.id ? activeBtn : idleBtn
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <div className={`flex items-center gap-0.5 rounded-lg p-1 ${segWrap}`}>
              {CAMERA_OPTIONS.map((cam) => (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => onChangeCameraPreset(cam.id)}
                  className={`rounded-md px-2 py-1 text-[11px] whitespace-nowrap shrink-0 transition-colors ${
                    cameraPreset === cam.id
                      ? isLightBackdrop
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'bg-white/16 text-white'
                      : idleBtn
                  }`}
                >
                  {cam.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onSnapshot}
              title="Download PNG snapshot"
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors ${idleBtn}`}
            >
              <Camera className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Row 2: Mode-specific controls */}
        {isCricket ? (
          <div className="flex flex-col gap-2.5">
            {/* Live Timing Meter Bar */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex min-w-[240px] flex-1 flex-col gap-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium">
                    {cricketPhase === 'bowling' && activePlan
                      ? `Timing Meter · ${activePlan.speedKmh} km/h · ${Math.abs(activePlan.swingDeg).toFixed(1)}° ${activePlan.swingDeg >= 0 ? 'outswing' : 'inswing'}`
                      : match.status === 'won'
                        ? 'Target chased down — start a new match'
                        : match.status === 'lost'
                          ? 'Innings complete — try again'
                          : 'Timing Meter · Hit Space to bowl & swing'}
                  </span>
                  <span className={`font-mono tabular-nums ${subtleText}`}>
                    {weatherMeta.label} · {weatherMeta.effectSummary[0]}
                  </span>
                </div>

                <div
                  className={`relative h-5 w-full overflow-hidden rounded-md border ${
                    isLightBackdrop ? 'border-slate-900/15 bg-slate-200/80' : 'border-white/15 bg-[#1b2230]'
                  }`}
                >
                  {/* Good timing zone */}
                  <div
                    className="absolute top-0 bottom-0 bg-sky-500/35"
                    style={{
                      left: `${Math.max(0, (sweetCenter - goodWidth) * 100)}%`,
                      width: `${Math.min(100, goodWidth * 200)}%`,
                    }}
                  />
                  {/* Perfect sweet spot zone */}
                  <div
                    className="absolute top-0 bottom-0 bg-emerald-500/75"
                    style={{
                      left: `${Math.max(0, (sweetCenter - sweetWidth) * 100)}%`,
                      width: `${Math.min(100, sweetWidth * 200)}%`,
                    }}
                  />
                  {/* Last shot marker */}
                  {lastMeterPos !== null && cricketPhase !== 'bowling' && (
                    <div
                      className="absolute top-0 bottom-0 w-0.5 bg-white/75"
                      style={{ left: `${Math.max(0, Math.min(100, lastMeterPos * 100))}%` }}
                    />
                  )}
                  {/* Active oscillating needle */}
                  <div
                    className="absolute top-0 bottom-0 w-1 -translate-x-1/2 rounded-sm bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.9)]"
                    style={{ left: `${Math.max(0, Math.min(100, meterPos * 100))}%` }}
                  />
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onPrimaryAction}
                  disabled={cricketPhase === 'resolving'}
                  className="h-9 min-w-[116px] rounded-lg bg-amber-500 px-4 text-xs font-semibold text-slate-950 whitespace-nowrap transition-colors hover:bg-amber-400 disabled:opacity-50"
                >
                  {primaryLabel}
                </button>
                <button
                  type="button"
                  onClick={onResetMatch}
                  title="Restart match"
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                    isLightBackdrop ? 'border-slate-900/12' : 'border-white/12'
                  } ${idleBtn}`}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Shot, Weather, and Pitch selectors */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-0.5">
              {/* Shot selector */}
              <div className="flex items-center gap-2">
                <span className={`text-[11px] font-medium ${subtleText}`}>Shot</span>
                <div className={`flex items-center gap-0.5 rounded-lg p-0.5 ${segWrap}`}>
                  {SHOT_ORDER.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => onChangeShotType(s)}
                      className={`rounded-md px-2.5 py-1 text-xs whitespace-nowrap transition-colors ${
                        shotType === s
                          ? isLightBackdrop
                            ? 'bg-slate-900 text-white'
                            : 'bg-white/18 text-white font-medium'
                          : idleBtn
                      }`}
                    >
                      {SHOT_LABELS[s]}
                    </button>
                  ))}
                </div>
              </div>

              <div className={`hidden h-4 w-px sm:block ${divider}`} />

              {/* Weather selector */}
              <div className="flex items-center gap-2">
                <span className={`text-[11px] font-medium ${subtleText}`}>Weather</span>
                <div className={`flex items-center gap-0.5 rounded-lg p-0.5 ${segWrap}`}>
                  {WEATHER_ORDER.map((wId) => {
                    const Icon = wId === 'sunny' ? Sun : wId === 'overcast' ? Cloud : CloudRain;
                    const active = weather === wId;
                    return (
                      <button
                        key={wId}
                        type="button"
                        onClick={() => onChangeWeather(wId)}
                        title={WEATHER_CONFIGS[wId].effectSummary.join(' · ')}
                        className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-xs whitespace-nowrap transition-colors ${
                          active ? activeBtn : idleBtn
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span>{WEATHER_CONFIGS[wId].label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className={`hidden h-4 w-px sm:block ${divider}`} />

              {/* Pitch selector */}
              <div className="flex items-center gap-2">
                <span className={`text-[11px] font-medium ${subtleText}`}>Pitch</span>
                <div className={`flex items-center gap-0.5 rounded-lg p-0.5 ${segWrap}`}>
                  {PITCH_ORDER.map((pId) => (
                    <button
                      key={pId}
                      type="button"
                      onClick={() => onChangePitch(pId)}
                      title={PITCH_CONFIGS[pId].effectLabel}
                      className={`rounded-md px-2 py-1 text-xs whitespace-nowrap transition-colors ${
                        pitch === pId
                          ? isLightBackdrop
                            ? 'bg-slate-900 text-white'
                            : 'bg-white/18 text-white font-medium'
                          : idleBtn
                      }`}
                    >
                      {PITCH_CONFIGS[pId].label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className={`flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] ${subtleText}`}>
              <span>Swing factor: {weatherMeta.swingMultiplier.toFixed(2)}×</span>
              <span aria-hidden="true">·</span>
              <span>Outfield: {Math.round(weatherMeta.outfieldSpeed * 100)}% speed</span>
              <span aria-hidden="true">·</span>
              <span>{pitchMeta.effectLabel}</span>
            </div>
          </div>
        ) : (
          /* Studio 3D Controls */
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Explode slider */}
            <label className="flex min-w-[160px] flex-1 items-center gap-2.5 text-xs">
              <span className={`whitespace-nowrap font-medium ${subtleText}`}>Explode</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={explode}
                onChange={(e) => onChangeExplode(parseFloat(e.target.value))}
                className={`studio-slider flex-1 ${isLightBackdrop ? 'studio-slider-light' : ''}`}
              />
              <span className="w-8 text-right font-mono text-[11px] tabular-nums">
                {Math.round(explode * 100)}%
              </span>
            </label>

            <div className={`hidden h-4 w-px sm:block ${divider}`} />

            {/* Finish swatches */}
            <div className="flex items-center gap-1.5">
              <span className={`text-[11px] font-medium ${subtleText}`}>Finish</span>
              {FINISH_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onChangeFinish(preset.id)}
                  title={preset.label}
                  aria-label={preset.label}
                  className={`h-6 w-6 rounded-full border-2 transition-transform ${
                    finish === preset.id ? 'scale-110 border-amber-400' : 'border-transparent hover:scale-105'
                  }`}
                  style={{ backgroundColor: preset.swatch }}
                />
              ))}
            </div>

            <div className={`hidden h-4 w-px sm:block ${divider}`} />

            {/* Lighting presets */}
            <div className="flex items-center gap-1">
              <span className={`mr-1 text-[11px] font-medium ${subtleText}`}>Light</span>
              <div className={`flex items-center gap-0.5 rounded-lg p-0.5 ${segWrap}`}>
                {LIGHTING_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeLighting(opt.id)}
                    className={`rounded-md px-2 py-1 text-[11px] whitespace-nowrap transition-colors ${
                      lighting === opt.id ? activeBtn : idleBtn
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className={`hidden h-4 w-px sm:block ${divider}`} />

            {/* Motion & Wireframe toggles */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onToggleMotion}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-xs whitespace-nowrap transition-colors ${
                  autoMotion ? activeBtn : idleBtn
                }`}
              >
                {autoMotion ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                <span>Motion</span>
              </button>
              <button
                type="button"
                onClick={onToggleWireframe}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-xs whitespace-nowrap transition-colors ${
                  wireframe ? activeBtn : idleBtn
                }`}
              >
                <Grid className="h-3 w-3" />
                <span>Wire</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
