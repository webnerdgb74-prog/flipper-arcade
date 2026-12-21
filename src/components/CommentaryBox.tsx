import { ChevronDown, ChevronUp, MessageSquareText } from 'lucide-react';
import type { BallRecord, PitchId, WeatherId } from '../types.ts';
import { PITCH_CONFIGS, WEATHER_CONFIGS } from '../cricket/config.ts';

interface CommentaryBoxProps {
  entries: BallRecord[];
  weather: WeatherId;
  pitch: PitchId;
  collapsed: boolean;
  onToggleCollapse: () => void;
  isLightBackdrop: boolean;
}

function outcomeStyle(entry: BallRecord, light: boolean): string {
  if (entry.isOverSummary) {
    return light ? 'text-slate-600' : 'text-slate-300';
  }
  if (entry.outcome === 'wicket') return light ? 'text-rose-700' : 'text-rose-400';
  if (entry.outcome === 'six') return light ? 'text-amber-700' : 'text-amber-400';
  if (entry.outcome === 'four') return light ? 'text-emerald-700' : 'text-emerald-400';
  if (entry.outcome === 'dot') return light ? 'text-slate-500' : 'text-slate-400';
  return light ? 'text-sky-700' : 'text-sky-300';
}

function outcomeCode(entry: BallRecord): string {
  if (entry.isOverSummary) return 'OVER';
  if (entry.outcome === 'wicket') return 'W';
  if (entry.outcome === 'six') return '6';
  if (entry.outcome === 'four') return '4';
  if (entry.outcome === 'three') return '3';
  if (entry.outcome === 'two') return '2';
  if (entry.outcome === 'single') return '1';
  return '0';
}

export function CommentaryBox({
  entries,
  weather,
  pitch,
  collapsed,
  onToggleCollapse,
  isLightBackdrop,
}: CommentaryBoxProps) {
  const weatherCfg = WEATHER_CONFIGS[weather];
  const pitchCfg = PITCH_CONFIGS[pitch];

  const surfaceClass = isLightBackdrop
    ? 'bg-white/90 text-slate-900 border-slate-900/12'
    : 'bg-[#10141c]/88 text-slate-100 border-white/12';

  const mutedClass = isLightBackdrop ? 'text-slate-500' : 'text-slate-400';
  const dividerClass = isLightBackdrop ? 'border-slate-900/10' : 'border-white/10';

  return (
    <aside
      aria-label="Live match commentary"
      className={`pointer-events-auto fixed left-4 top-18 z-20 w-[min(320px,calc(100vw-2rem))] rounded-xl border shadow-lg transition-transform duration-200 ${surfaceClass}`}
    >
      <div className={`flex items-center justify-between gap-3 px-3.5 py-2.5 ${!collapsed ? `border-b ${dividerClass}` : ''}`}>
        <div className="flex min-w-0 items-center gap-2">
          <MessageSquareText className="h-4 w-4 shrink-0 text-amber-500" />
          <div className="min-w-0">
            <h2 className="truncate text-xs font-semibold tracking-wide">
              Ball-by-Ball Commentary
            </h2>
            <p className={`truncate text-[11px] ${mutedClass}`}>
              {weatherCfg.label} · {pitchCfg.label} pitch
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Expand commentary' : 'Collapse commentary'}
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition-colors ${
            isLightBackdrop ? 'hover:bg-slate-900/8 text-slate-600' : 'hover:bg-white/10 text-slate-300'
          }`}
        >
          {collapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
        </button>
      </div>

      {!collapsed && (
        <div className="drawer-scroll max-h-[280px] overflow-y-auto px-3.5 py-2.5">
          {entries.length === 0 ? (
            <div className={`py-4 text-xs leading-relaxed ${mutedClass}`}>
              Press <span className="font-semibold text-amber-500">Bowl</span> or hit{' '}
              <span className="font-mono font-medium">Space</span> to face the first delivery.
              Commentary updates live with every timing meter result.
            </div>
          ) : (
            <ul className="space-y-3">
              {entries.map((entry, idx) => (
                <li
                  key={entry.id}
                  className={`${idx > 0 ? `border-t pt-2.5 ${dividerClass}` : ''}`}
                >
                  <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
                    <span className={`font-mono font-semibold tabular-nums ${outcomeStyle(entry, isLightBackdrop)}`}>
                      {entry.isOverSummary ? entry.headline : `${entry.overLabel} · ${outcomeCode(entry)} · ${entry.headline}`}
                    </span>
                    {!entry.isOverSummary && (
                      <span className={`font-mono tabular-nums ${mutedClass}`}>
                        {entry.speedKmh} km/h
                      </span>
                    )}
                  </div>
                  <p className={`text-xs leading-relaxed ${isLightBackdrop ? 'text-slate-700' : 'text-slate-200'}`}>
                    {entry.commentary}
                  </p>
                  {!entry.isOverSummary && (
                    <div className={`mt-1 flex items-center gap-1.5 text-[10px] ${mutedClass}`}>
                      <span className="capitalize">{entry.timingQuality} timing</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {Math.abs(entry.swingDeg).toFixed(1)}° {entry.swingDeg >= 0 ? 'out' : 'in'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{entry.weather}</span>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </aside>
  );
}
