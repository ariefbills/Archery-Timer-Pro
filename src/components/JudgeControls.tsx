import {
  AlertOctagon,
  BellRing,
  ChevronLeft,
  ChevronRight,
  FastForward,
  Pause,
  Play,
  RotateCcw,
  Square,
  Stethoscope,
  Swords,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  CompetitionSettings,
  TimerCommand,
  TimerState,
} from '../shared/types';
import { getCompactRoundCode } from './TimerStage';

interface JudgeControlsProps {
  settings: CompetitionSettings;
  timer: TimerState;
  compact?: boolean;
  onCommand: (cmd: TimerCommand) => void;
  onUpdateSettings: (partial: Partial<CompetitionSettings>) => void;
  onOpenShootOffModal: () => void;
  onOpenMakeUpModal: () => void;
}

export function JudgeControls({
  settings,
  timer,
  compact = false,
  onCommand,
  onUpdateSettings,
  onOpenShootOffModal,
  onOpenMakeUpModal,
}: JudgeControlsProps) {
  const isRunning =
    timer.phase === 'prepare' ||
    timer.phase === 'shoot' ||
    timer.phase === 'warning';
  const isPaused = timer.phase === 'paused';
  const isEmergency = timer.phase === 'emergency';

  const handlePrimaryPlayPause = () => {
    if (isEmergency) return;
    if (isRunning || isPaused) {
      onCommand({ type: 'PAUSE_RESUME' });
    } else {
      onCommand({ type: 'START_END' });
    }
  };

  const compactCode = getCompactRoundCode(settings);

  return (
    <div className={compact ? 'px-3 sm:px-6 pb-2 shrink-0' : 'px-3 sm:px-6 pb-3 shrink-0'}>
      <div
        className={`rounded-2xl border border-slate-300 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 flex flex-wrap items-center justify-between gap-2 ${
          compact ? 'p-2' : 'p-2.5 sm:p-3'
        }`}
      >
        {/* Left: Core Timer Playback Controls */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            disabled={isEmergency}
            onClick={handlePrimaryPlayPause}
            className={`min-h-[44px] px-4 py-2 rounded-xl font-bold text-sm flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 ${
              isRunning
                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white'
            }`}
          >
            {isRunning ? (
              <>
                <Pause className="w-4 h-4" />
                <span>Jeda</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4" />
                <span>{isPaused ? 'Lanjut' : 'Mulai'}</span>
              </>
            )}
          </button>

          {/* STOP Timer / Switch turn in Alternate */}
          <button
            type="button"
            disabled={isEmergency || (!isRunning && !isPaused)}
            onClick={() => onCommand({ type: 'STOP_WITH_BUZZER' })}
            className={`min-h-[44px] px-3.5 py-2 rounded-xl font-bold text-sm flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 ${
              settings.alternateMode !== 'none' && isRunning
                ? 'bg-amber-600 hover:bg-amber-500 text-white shadow-md'
                : 'bg-rose-600 hover:bg-rose-500 text-white'
            }`}
            title={
              settings.alternateMode !== 'none'
                ? 'Pindah ke pemanah/tim berikutnya'
                : 'Hentikan timer ke 0 dengan bunyi buzzer'
            }
          >
            <Square className="w-4 h-4 fill-current" />
            <span>
              {settings.alternateMode !== 'none' && isRunning
                ? 'PINDAH (STOP)'
                : 'STOP'}
            </span>
          </button>

          {/* Dedicated Stop Set button for Alternate when running */}
          {settings.alternateMode !== 'none' && isRunning && (
            <button
              type="button"
              disabled={isEmergency}
              onClick={() => onCommand({ type: 'STOP_RESET' })}
              className="min-h-[44px] px-2.5 py-2 rounded-xl bg-rose-700/80 hover:bg-rose-600 text-white font-bold text-xs flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Hentikan set saat ini secara total"
            >
              <span>Stop Set</span>
            </button>
          )}

          <button
            type="button"
            disabled={isEmergency || timer.phase === 'idle'}
            onClick={() => onCommand({ type: 'NEXT_STEP' })}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 font-semibold text-sm flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
          >
            <FastForward className="w-4 h-4" />
            <span>
              {settings.alternateMode !== 'none' || timer.shootOffActive
                ? 'Ganti Giliran'
                : 'Next'}
            </span>
          </button>

          <button
            type="button"
            disabled={isEmergency}
            onClick={() => onCommand({ type: 'STOP_RESET' })}
            className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold text-sm flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
            title="Reset waktu kembali ke durasi awal"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset</span>
          </button>

          {/* Manual Buzzer Button */}
          <button
            type="button"
            onClick={() =>
              onCommand({
                type: 'TEST_WHISTLE',
                payload: { whistleCount: 1 },
              })
            }
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-indigo-400/50 bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-700 dark:text-indigo-300 font-bold text-sm flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Bunyikan buzzer/peluit secara manual"
          >
            <BellRing className="w-4 h-4" />
            <span>BUZZER</span>
          </button>
        </div>

        {/* Center: Session, Round Mode Selector (Practice/Qualification/Elimination/ShootOff/MakeUp) & Round -/+ */}
        <div className="flex flex-wrap items-center gap-2">
          {!compact && settings.totalSessions > 1 && (
            <div className="flex items-center gap-0.5 bg-slate-100 dark:bg-slate-950/70 p-1 rounded-xl border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                disabled={isEmergency}
                onClick={() => onCommand({ type: 'PREV_SESSION' })}
                className="min-h-[34px] w-7 flex items-center justify-center rounded-lg hover:bg-white dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-40"
                aria-label="Sesi Sebelumnya"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="px-1.5 font-timer font-bold text-xs text-slate-700 dark:text-slate-200 whitespace-nowrap">
                S{settings.currentSession}/{settings.totalSessions}
              </span>
              <button
                type="button"
                disabled={isEmergency}
                onClick={() => onCommand({ type: 'NEXT_SESSION' })}
                className="min-h-[34px] w-7 flex items-center justify-center rounded-lg hover:bg-white dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-40"
                aria-label="Sesi Berikutnya"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Direct Round Mode Switcher on Main Screen */}
          <select
            disabled={isEmergency}
            value={settings.roundType}
            onChange={(e) => {
              const val = e.target.value as CompetitionSettings['roundType'];
              if (val === 'shootoff') {
                onOpenShootOffModal();
              } else if (val === 'makeup') {
                onOpenMakeUpModal();
              } else {
                onCommand({
                  type: 'SWITCH_ROUND_TYPE',
                  payload: { roundType: val },
                });
              }
            }}
            aria-label="Pilih Mode Round"
            className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-950/80 text-slate-900 dark:text-slate-100 font-bold text-xs sm:text-sm cursor-pointer disabled:opacity-40"
          >
            <option value="practice">Practice</option>
            <option value="qualification">Qualification</option>
            <option value="elimination">Elimination</option>
            <option value="final">Final</option>
            <option value="shootoff">Shoot Off (SO)</option>
            <option value="makeup">Make Up Arrows</option>
          </select>

          {/* Alternate Shoot Mode Switcher */}
          <select
            disabled={isEmergency}
            value={settings.alternateMode}
            onChange={(e) =>
              onCommand({
                type: 'SET_ALTERNATE_MODE',
                payload: {
                  alternateMode: e.target
                    .value as CompetitionSettings['alternateMode'],
                },
              })
            }
            aria-label="Mode Alternate Shoot"
            className={`min-h-[44px] px-3 py-2 rounded-xl border font-bold text-xs sm:text-sm cursor-pointer disabled:opacity-40 ${
              settings.alternateMode !== 'none'
                ? 'border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                : 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-950/80 text-slate-900 dark:text-slate-100'
            }`}
          >
            <option value="none">Normal (WA)</option>
            <option value="individual">Alternate: Individu (20d)</option>
            <option value="team">Alternate: Beregu (120d Pool)</option>
            <option value="mix_team">Alternate: Mix Team (80d Pool)</option>
          </select>

          {/* Alternate First Shooter Controls (A Duluan / B Duluan) */}
          {settings.alternateMode !== 'none' && (
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-950/70 p-1 rounded-xl border border-slate-200 dark:border-slate-800">
              <span className="text-[11px] font-semibold text-slate-500 pl-1 hidden xl:inline">Mulai:</span>
              <button
                type="button"
                onClick={() =>
                  onCommand({
                    type: 'SET_ALTERNATE_FIRST',
                    payload: { alternateFirstShooter: 'A' },
                  })
                }
                className={`px-2 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  settings.alternateFirstShooter === 'A'
                    ? 'border border-emerald-500 bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                ◀ A Duluan
              </button>
              <button
                type="button"
                onClick={() =>
                  onCommand({
                    type: 'SET_ALTERNATE_FIRST',
                    payload: { alternateFirstShooter: 'B' },
                  })
                }
                className={`px-2 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  settings.alternateFirstShooter === 'B'
                    ? 'border border-emerald-500 bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                B Duluan ▶
              </button>
            </div>
          )}

          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-950/70 p-1 rounded-xl border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              disabled={isEmergency}
              onClick={() => onCommand({ type: 'PREV_END' })}
              className="min-h-[36px] w-8 flex items-center justify-center rounded-lg hover:bg-white dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-40"
              aria-label="Kurangi Round"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 font-timer font-bold text-sm text-slate-900 dark:text-slate-100 whitespace-nowrap">
              {compact ? compactCode : `Round: ${compactCode}`}
            </span>
            <button
              type="button"
              disabled={isEmergency}
              onClick={() => onCommand({ type: 'NEXT_END' })}
              className="min-h-[36px] w-8 flex items-center justify-center rounded-lg hover:bg-white dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-40"
              aria-label="Tambah Round"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={isEmergency}
              onClick={() => onCommand({ type: 'RESET_ROUND' })}
              className="min-h-[36px] px-2.5 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap cursor-pointer disabled:opacity-40"
              title="Reset angka Round berjalan kembali ke 0"
            >
              {compact ? '0' : 'Reset Round'}
            </button>
          </div>

          {settings.roundType === 'makeup' && (
            <button
              type="button"
              disabled={isEmergency}
              onClick={() => onCommand({ type: 'EXIT_MAKE_UP' })}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              Kembali ke Sesi
            </button>
          )}
        </div>

        {/* Right: Volume + MAKE UP ARROWS + SHOOT OFF + EMERGENCY */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {!compact && (
            <div className="flex items-center gap-1 px-2 py-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50">
              <button
                type="button"
                onClick={() => onUpdateSettings({ muted: !settings.muted })}
                className="min-h-[32px] w-7 flex items-center justify-center rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                aria-label={settings.muted ? 'Aktifkan Suara' : 'Bisukan Suara'}
              >
                {settings.muted ? (
                  <VolumeX className="w-4 h-4 text-red-500" />
                ) : (
                  <Volume2 className="w-4 h-4 text-emerald-500" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={100}
                value={settings.muted ? 0 : settings.volume}
                onChange={(e) =>
                  onUpdateSettings({
                    volume: Number(e.target.value),
                    muted: Number(e.target.value) === 0,
                  })
                }
                className="w-14 sm:w-16 accent-emerald-500 cursor-pointer"
                aria-label="Volume Peluit"
              />
              <span className="font-timer text-xs font-semibold text-slate-600 dark:text-slate-300 w-8 text-right">
                {settings.muted ? '0%' : `${settings.volume}%`}
              </span>
            </div>
          )}

          <button
            type="button"
            disabled={isEmergency}
            onClick={onOpenMakeUpModal}
            className={`min-h-[44px] px-3 py-2 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 ${
              settings.roundType === 'makeup'
                ? 'bg-sky-500 text-white'
                : 'bg-sky-500/15 hover:bg-sky-500/25 text-sky-700 dark:text-sky-300 border border-sky-500/40'
            }`}
          >
            <Stethoscope className="w-4 h-4" />
            <span>MAKE UP</span>
          </button>

          <button
            type="button"
            disabled={isEmergency}
            onClick={onOpenShootOffModal}
            className={`min-h-[44px] px-3.5 py-2 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 ${
              timer.shootOffActive || settings.roundType === 'shootoff'
                ? 'bg-amber-400 text-slate-950 ring-2 ring-amber-300'
                : 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border border-amber-500/40'
            }`}
          >
            <Swords className="w-4 h-4" />
            <span>SHOOT OFF</span>
          </button>

          <button
            type="button"
            onClick={() =>
              onCommand({
                type: isEmergency ? 'CLEAR_EMERGENCY' : 'EMERGENCY_STOP',
              })
            }
            className={`min-h-[44px] px-3.5 py-2 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isEmergency
                ? 'bg-white text-red-700 border-2 border-red-500'
                : 'bg-red-600 hover:bg-red-500 text-white'
            }`}
          >
            <AlertOctagon className="w-4 h-4" />
            <span>{isEmergency ? 'RESET DARURAT' : 'EMERGENCY'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
