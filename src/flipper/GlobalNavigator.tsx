import { useEffect, useState } from 'react';
import {
  LayoutGrid,
  Mic,
  Music,
  Play,
  Sparkles,
  X,
} from 'lucide-react';
import { VoiceCommand } from './types';

const VOICE_STORAGE_KEY = 'mobile_kid_voice_commands';

interface GlobalNavigatorProps {
  open: boolean;
  onClose: () => void;
  muted: boolean;
  onToggleMute: () => void;
  onResetGame: () => void;
  onTriggerLaunch: () => void;
  onNotify: (message: string) => void;
}

const TARGET_OPTIONS = [
  { value: 'Home', label: 'Home Launcher' },
  { value: 'Canali TV', label: 'Canali TV' },
  { value: 'Giochi', label: 'Giochi Hub' },
  { value: 'Diario', label: 'Diario Attività' },
  { value: 'Contatti', label: 'I Miei Contatti' },
  { value: 'Impostazioni', label: 'Impostazioni Profilo' },
  { value: 'Profilo', label: 'Personalizza Profilo' },
  { value: 'Stereo', label: 'Stereo' },
];

export function GlobalNavigator({
  open,
  onClose,
  muted,
  onToggleMute,
  onResetGame,
  onTriggerLaunch,
  onNotify,
}: GlobalNavigatorProps) {
  const [status, setStatus] = useState('Pronto');
  const [target, setTarget] = useState('Home');
  const [phrase, setPhrase] = useState('');
  const [commands, setCommands] = useState<VoiceCommand[]>([]);

  useEffect(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(VOICE_STORAGE_KEY) || '[]');
      if (Array.isArray(parsed)) {
        setCommands(
          parsed.filter(
            (c) => c && typeof c.phrase === 'string' && typeof c.app === 'string'
          )
        );
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  if (!open) return null;

  const flashStatus = (msg: string) => {
    setStatus(msg);
    window.setTimeout(() => setStatus('Pronto'), 1400);
  };

  const executeCommand = (text: string) => {
    const q = text.toLowerCase();
    if (q.includes('stereo') || q.includes('musica') || q.includes('audio')) {
      onToggleMute();
      const label = muted ? 'Audio attivo!' : 'Audio muto!';
      flashStatus(label);
      onNotify(label);
    } else if (
      q.includes('lancia') ||
      q.includes('molla') ||
      q.includes('gioco') ||
      q.includes('giochi')
    ) {
      onTriggerLaunch();
      flashStatus('Lancio!');
      onNotify('Molla attivata dal Navigator!');
    } else if (
      q.includes('home') ||
      q.includes('tutte') ||
      q.includes('reset') ||
      q.includes('riavvia')
    ) {
      onResetGame();
      flashStatus('Riavviato!');
      onNotify('Nuova partita avviata!');
    } else {
      flashStatus('Eseguito!');
      onNotify(`Comando: "${text}"`);
    }
  };

  const handleRecord = () => {
    const text = phrase.trim() || `Apri ${target}`;
    const next = [{ phrase: text, app: target }, ...commands];
    setCommands(next);
    setPhrase('');
    try {
      localStorage.setItem(VOICE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
    flashStatus('Salvato!');
  };

  const handleExec = () => {
    const q = phrase.trim() || target || 'Home';
    executeCommand(q);
  };

  return (
    <div
      role="dialog"
      aria-label="Navigator comandi vocali"
      className="fixed bottom-[152px] left-1/2 -translate-x-1/2 z-40 w-[min(320px,92vw)] rounded-2xl bg-[#0D061A] text-white border-2 border-electric-blue neon-box-blue p-3 flex flex-col gap-2 shadow-2xl"
    >
      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-electric-blue/30">
        <div className="flex items-center gap-1.5">
          <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
            <rect x="8" y="2" width="8" height="11" rx="4" fill="#E2E8F0" stroke="#00F0FF" strokeWidth="1.6" />
            <rect x="7" y="12.5" width="10" height="2.4" rx="1" fill="#FF2A85" />
            <path d="M5.5 11.5 C5.5 15.8 8.4 18 12 18 C15.6 18 18.5 15.8 18.5 11.5" fill="none" stroke="#00F0FF" strokeWidth="1.6" strokeLinecap="round" />
            <line x1="12" y1="18" x2="12" y2="21.5" stroke="#00F0FF" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <span className="font-arcade text-xs font-extrabold uppercase text-electric-blue">
            Navigator
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-retro text-[8px] text-neon-pink">{status}</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi Navigator"
            className="w-6 h-6 rounded-full bg-retro-surface border border-neon-pink/60 inline-flex items-center justify-center text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={() => executeCommand('Stereo')}
          className="rounded-xl bg-violet-pop text-white border border-white/40 p-1.5 flex flex-col items-center gap-0.5 btn-3d-dome cursor-pointer"
        >
          <Music className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="font-arcade text-[9px] font-bold">
            {muted ? 'Audio' : 'Stereo'}
          </span>
        </button>
        <button
          type="button"
          onClick={() => executeCommand('Lancia')}
          className="rounded-xl bg-emerald-pop text-ink border border-white/40 p-1.5 flex flex-col items-center gap-0.5 btn-3d-dome cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="font-arcade text-[9px] font-bold">Bolla</span>
        </button>
        <button
          type="button"
          onClick={() => executeCommand('Reset')}
          className="rounded-xl bg-sky-pop text-ink border border-white/40 p-1.5 flex flex-col items-center gap-0.5 btn-3d-dome cursor-pointer"
        >
          <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="font-arcade text-[9px] font-bold">Reset</span>
        </button>
      </div>

      <div className="pt-1.5 border-t border-white/15 flex flex-col gap-1.5">
        <select
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          aria-label="App da avviare con la voce"
          className="w-full rounded-lg bg-[#140B29] text-white border border-electric-blue/60 px-2 py-1 font-arcade text-[10px] font-bold"
        >
          {TARGET_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <input
          type="text"
          value={phrase}
          onChange={(e) => setPhrase(e.target.value)}
          placeholder='Es. "Apri Giochi"'
          aria-label="Comando vocale"
          className="w-full rounded-lg bg-[#140B29] text-white placeholder:text-slate-400 border border-electric-blue/60 px-2 py-1 font-body text-[11px] font-bold"
        />

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={handleRecord}
            className="px-2 py-1 rounded-lg bg-emerald-pop text-ink border border-ink inline-flex items-center justify-center gap-1 font-arcade text-[10px] font-bold cursor-pointer btn-3d-dome"
          >
            <Mic className="w-3 h-3" aria-hidden="true" />
            <span>Registra</span>
          </button>
          <button
            type="button"
            onClick={handleExec}
            className="px-2 py-1 rounded-lg bg-sunny text-ink border border-ink inline-flex items-center justify-center gap-1 font-arcade text-[10px] font-bold cursor-pointer btn-3d-dome"
          >
            <Play className="w-3 h-3" aria-hidden="true" />
            <span>Esegui</span>
          </button>
        </div>

        {commands.length > 0 && (
          <div className="flex flex-col gap-1 max-h-24 overflow-y-auto">
            {commands.slice(0, 4).map((cmd, idx) => (
              <button
                key={`${cmd.phrase}-${idx}`}
                type="button"
                onClick={() => executeCommand(cmd.app || cmd.phrase)}
                className="w-full text-left rounded-lg bg-[#140B29] text-electric-blue border border-electric-blue/35 px-2 py-1 font-arcade text-[9px] font-bold truncate cursor-pointer hover:border-neon-pink"
              >
                &ldquo;{cmd.phrase}&rdquo; &rarr; {cmd.app}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
