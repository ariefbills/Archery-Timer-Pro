import { AlertTriangle, Tv } from 'lucide-react';
import type { CompetitionSettings, TimerState } from '../shared/types';
import {
  getActiveTrafficLight,
  getPhaseLabel,
  TrafficLights,
} from './TrafficLights';

interface TimerStageProps {
  settings: CompetitionSettings;
  timer: TimerState;
  timeFormat: 'seconds' | 'mmss';
  isTvMode: boolean;
  isFullscreen: boolean;
  onScoreAdjust?: (side: 'A' | 'B', delta: number) => void;
  onClearEmergency?: () => void;
  onJumpWave?: (waveIndex: number) => void;
}

function formatCountdown(
  remainingMs: number,
  format: 'seconds' | 'mmss'
): string {
  const totalSec = Math.max(0, Math.ceil(remainingMs / 1000));
  if (format === 'mmss') {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return String(totalSec);
}

export function getCompactRoundCode(settings: CompetitionSettings): string {
  if (settings.roundType === 'shootoff') {
    return 'SO';
  }
  if (settings.roundType === 'makeup') {
    return 'MU';
  }
  if (settings.roundType === 'practice') {
    return `P${settings.currentEnd}`;
  }
  if (settings.roundType === 'qualification') {
    return `${settings.currentEnd}`;
  }
  if (settings.roundType === 'elimination') {
    return `E${settings.currentEnd}`;
  }
  return `F${settings.currentEnd}`;
}

function formatRoundAndSeries(settings: CompetitionSettings): {
  roundLabel: string;
  seriesLabel: string;
} {
  const roundMap: Record<CompetitionSettings['roundType'], string> = {
    practice: 'PRACTICE',
    qualification: 'KUALIFIKASI',
    elimination: 'ELIMINASI',
    final: 'FINAL',
    shootoff: 'SHOOT-OFF',
    makeup: 'MAKE UP ARROWS',
  };

  const sessionPrefix =
    settings.totalSessions > 1 ? `SESI ${settings.currentSession} · ` : '';

  let seriesLabel = '';
  if (settings.roundType === 'shootoff') {
    seriesLabel = `${sessionPrefix}SO`;
  } else if (settings.roundType === 'makeup') {
    seriesLabel = `${sessionPrefix}${settings.makeUpArrowsCount} PANAH`;
  } else if (settings.roundType === 'practice') {
    seriesLabel = `${sessionPrefix}P${settings.currentEnd}`;
  } else if (settings.roundType === 'qualification') {
    seriesLabel = `${sessionPrefix}ROUND ${settings.currentEnd}${
      settings.qualificationRounds > 0 ? ` / ${settings.qualificationRounds}` : ''
    }`;
  } else {
    seriesLabel = `${sessionPrefix}ROUND ${settings.currentEnd}`;
  }

  return {
    roundLabel: roundMap[settings.roundType],
    seriesLabel,
  };
}

export function TimerStage({
  settings,
  timer,
  timeFormat,
  isTvMode,
  isFullscreen,
  onScoreAdjust,
  onClearEmergency,
  onJumpWave,
}: TimerStageProps) {
  const activeLight = getActiveTrafficLight(timer.phase);
  const phaseInfo = getPhaseLabel(timer.phase);
  const { roundLabel, seriesLabel } = formatRoundAndSeries(settings);
  const compactRoundCode = getCompactRoundCode(settings);
  const formattedTime = formatCountdown(timer.remainingMs, timeFormat);
  const progressPct =
    timer.totalPhaseMs > 0
      ? Math.max(0, Math.min(100, (timer.remainingMs / timer.totalPhaseMs) * 100))
      : 0;

  const isPureStage = isTvMode || isFullscreen;
  const isTimerInactive =
    timer.phase === 'idle' ||
    timer.phase === 'finished' ||
    timer.phase === 'paused';

  const isAlternate =
    (settings.alternateMode !== 'none' || timer.shootOffActive) &&
    !timer.makeUpActive;

  const digitColorClass =
    timer.phase === 'emergency'
      ? 'text-red-500 animate-emergency'
      : activeLight === 'green'
        ? 'text-emerald-400 dark:text-emerald-400'
        : activeLight === 'yellow'
          ? 'text-amber-400 dark:text-amber-300'
          : timer.phase === 'prepare'
            ? 'text-red-400'
            : 'text-slate-900 dark:text-white';

  const borderAccentClass =
    timer.phase === 'emergency'
      ? 'border-red-500 ring-2 ring-red-500/40'
      : activeLight === 'green'
        ? 'border-emerald-500/60'
        : activeLight === 'yellow'
          ? 'border-amber-400/70'
          : 'border-slate-300 dark:border-slate-800';

  const barColorClass =
    activeLight === 'green'
      ? 'bg-emerald-500'
      : activeLight === 'yellow'
        ? 'bg-amber-400'
        : 'bg-red-500';

  const currentArrowNum = Math.floor(timer.alternateTurnIndex / 2) + 1;
  const maxArrows = Math.max(1, Math.floor(timer.alternateTotalTurns / 2));

  return (
    <div className="flex-1 min-h-0 flex flex-col justify-between gap-2.5 px-3 sm:px-6 py-2 sm:py-3">
      {/* Main Landscape Stage: Traffic Lights on Side + Giant Digits + Round Code & Playing Archers */}
      <div
        className={`flex-1 min-h-0 rounded-2xl border ${borderAccentClass} bg-white dark:bg-[#070B13] px-4 sm:px-8 py-4 sm:py-6 flex flex-col lg:flex-row items-center justify-between gap-4 lg:gap-8 relative overflow-hidden transition-colors duration-150`}
      >
        {/* Side: Red / Yellow / Green Traffic Lights */}
        <TrafficLights phase={timer.phase} isTvMode={isPureStage} />

        {/* Center: Dominant Huge Countdown Numerals */}
        <div className="flex-1 min-w-0 flex flex-col items-center justify-center text-center w-full">
          {!isPureStage && (
            <>
              <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 mb-1">
                <span className="font-display font-bold tracking-wider text-sm sm:text-lg lg:text-xl text-slate-600 dark:text-slate-300">
                  {settings.competitionTitle}
                </span>
                <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">
                  ·
                </span>
                <span className="font-display font-bold tracking-wider text-sm sm:text-lg lg:text-xl text-emerald-600 dark:text-emerald-400">
                  {roundLabel}
                </span>
                <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">
                  ·
                </span>
                <span className="font-display font-bold tracking-wider text-sm sm:text-lg lg:text-xl text-slate-800 dark:text-slate-100 tabular-nums">
                  {seriesLabel}
                </span>
              </div>

              <div className="flex items-center justify-center gap-2.5 mb-1">
                <span
                  className={`font-display font-extrabold tracking-widest text-base sm:text-xl lg:text-2xl ${
                    timer.phase === 'emergency'
                      ? 'text-red-500'
                      : activeLight === 'green'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : activeLight === 'yellow'
                          ? 'text-amber-600 dark:text-amber-300'
                          : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {phaseInfo.title}
                </span>
                <span className="hidden sm:inline text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium">
                  — {phaseInfo.subtitle}
                </span>
              </div>
            </>
          )}

          {/* Huge Countdown Numerals */}
          <div className="w-full flex items-center justify-center my-auto">
            <div
              className={`font-timer font-extrabold leading-none tracking-tight select-none transition-colors duration-100 ${digitColorClass} ${
                isPureStage
                  ? 'text-[clamp(6.5rem,24vw,20rem)]'
                  : 'text-[clamp(4.75rem,18vw,13.5rem)]'
              }`}
            >
              {formattedTime}
            </div>
          </div>

          {/* Progress Bar */}
          <div className="w-full max-w-4xl mt-2 sm:mt-4">
            <div className="h-2.5 sm:h-3.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-150 ease-linear ${barColorClass}`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Right Side: Compact Round Code (P1 / 1 / SO / MU) + Playing Archer(s) */}
        <div className="w-full lg:w-64 xl:w-72 shrink-0 flex flex-row lg:flex-col items-stretch justify-center gap-3">
          {/* Round Code Card */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-4 py-3 flex flex-col items-center justify-center text-center">
            <span className="text-[11px] font-semibold tracking-wider text-slate-500 dark:text-slate-400 uppercase">
              {settings.totalSessions > 1
                ? `SESI ${settings.currentSession} · ROUND`
                : 'ROUND'}
            </span>
            <div
              className={`font-display font-extrabold tracking-wider leading-none mt-1 ${
                settings.roundType === 'shootoff'
                  ? 'text-amber-500 dark:text-amber-400'
                  : settings.roundType === 'makeup'
                    ? 'text-sky-500 dark:text-sky-400'
                    : 'text-slate-900 dark:text-white'
              } ${isPureStage ? 'text-6xl sm:text-7xl' : 'text-5xl sm:text-6xl'} ${
                timer.phase === 'idle' || timer.phase === 'finished'
                  ? 'animate-blink'
                  : ''
              }`}
            >
              {compactRoundCode}
            </div>
          </div>

          {/* Playing Archers / Line Indicator */}
          {isAlternate ? (
            <div className="flex-1 flex flex-row lg:flex-col gap-2">
              <div
                className={`flex-1 rounded-xl border p-3 transition-colors ${
                  timer.alternateActiveSide === 'A'
                    ? 'border-emerald-500 bg-emerald-500/10 dark:bg-emerald-500/15'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 opacity-65'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display font-bold text-lg sm:text-2xl tracking-wide text-slate-900 dark:text-white truncate">
                    {settings.teamAName || 'PEMANAH A'}
                  </span>
                  {timer.alternateActiveSide === 'A' && (
                    <span className="font-display font-bold text-xs sm:text-sm tracking-wider text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                      BERMAIN
                    </span>
                  )}
                </div>
                {settings.showScoreboard && (
                  <div className="mt-1.5 flex items-center justify-between">
                    <span className="font-timer font-extrabold text-2xl sm:text-3xl text-slate-900 dark:text-white">
                      {settings.scoreA}
                    </span>
                    {!isPureStage && onScoreAdjust && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onScoreAdjust('A', -1)}
                          className="w-7 h-7 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-bold hover:bg-slate-200 dark:hover:bg-slate-800"
                        >
                          -
                        </button>
                        <button
                          type="button"
                          onClick={() => onScoreAdjust('A', 1)}
                          className="w-7 h-7 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-bold hover:bg-slate-200 dark:hover:bg-slate-800"
                        >
                          +
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div
                className={`flex-1 rounded-xl border p-3 transition-colors ${
                  timer.alternateActiveSide === 'B'
                    ? 'border-emerald-500 bg-emerald-500/10 dark:bg-emerald-500/15'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 opacity-65'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display font-bold text-lg sm:text-2xl tracking-wide text-slate-900 dark:text-white truncate">
                    {settings.teamBName || 'PEMANAH B'}
                  </span>
                  {timer.alternateActiveSide === 'B' && (
                    <span className="font-display font-bold text-xs sm:text-sm tracking-wider text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                      BERMAIN
                    </span>
                  )}
                </div>
                {settings.showScoreboard && (
                  <div className="mt-1.5 flex items-center justify-between">
                    <span className="font-timer font-extrabold text-2xl sm:text-3xl text-slate-900 dark:text-white">
                      {settings.scoreB}
                    </span>
                    {!isPureStage && onScoreAdjust && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onScoreAdjust('B', -1)}
                          className="w-7 h-7 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-bold hover:bg-slate-200 dark:hover:bg-slate-800"
                        >
                          -
                        </button>
                        <button
                          type="button"
                          onClick={() => onScoreAdjust('B', 1)}
                          className="w-7 h-7 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-bold hover:bg-slate-200 dark:hover:bg-slate-800"
                        >
                          +
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="hidden lg:flex items-center justify-between px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-xs">
                <span className="text-slate-500 dark:text-slate-400">
                  {timer.shootOffActive ? 'Shoot-Off' : 'Panah'}
                </span>
                <span className="font-timer font-bold text-slate-900 dark:text-white">
                  {currentArrowNum} / {maxArrows}
                </span>
              </div>
            </div>
          ) : (
            <div className="flex-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 p-4 flex flex-col items-center justify-center text-center">
              <span className="text-[11px] font-semibold tracking-wider text-slate-500 dark:text-slate-400 uppercase">
                {timer.phase === 'idle' ? 'AKAN BERMAIN' : 'PEMANAH BERMAIN'}
              </span>
              <div
                className={`font-display font-extrabold text-emerald-600 dark:text-emerald-400 tracking-wider my-1 ${
                  timer.activeDetail.length > 5
                    ? 'text-2xl sm:text-3xl'
                    : isPureStage
                      ? 'text-6xl sm:text-7xl'
                      : 'text-5xl sm:text-6xl'
                } ${timer.phase === 'idle' ? 'animate-blink' : ''}`}
              >
                {timer.activeDetail}
              </div>
              {timer.nextDetail ? (
                <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                  Berikutnya:{' '}
                  <strong className="font-display text-base sm:text-lg tracking-wide">
                    {timer.nextDetail}
                  </strong>
                </div>
              ) : (
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {settings.roundType === 'makeup'
                    ? `${settings.makeUpArrowsCount} Panah Pengganti`
                    : settings.sequenceMode === 'single'
                      ? 'Semua Pemanah'
                      : settings.sequenceMode}
                </div>
              )}

              {settings.sequenceMode === 'AB-CD' && !isPureStage && onJumpWave && (
                <div className="w-full mt-2 pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-center gap-2">
                  <span className="text-[11px] text-slate-500 font-semibold">
                    Mulai Duluan:
                  </span>
                  <button
                    type="button"
                    onClick={() => onJumpWave(0)}
                    className={`px-2.5 py-1 rounded-lg border text-xs font-bold cursor-pointer ${
                      timer.waveIndex === 0
                        ? 'border-emerald-500 bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                        : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    AB Duluan
                  </button>
                  <button
                    type="button"
                    onClick={() => onJumpWave(1)}
                    className={`px-2.5 py-1 rounded-lg border text-xs font-bold cursor-pointer ${
                      timer.waveIndex === 1
                        ? 'border-emerald-500 bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                        : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    CD Duluan
                  </button>
                </div>
              )}

              {settings.showScoreboard && (
                <div className="w-full mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-around">
                  <div className="text-center">
                    <div className="text-xs text-slate-500 truncate max-w-20">
                      {settings.teamAName}
                    </div>
                    <div className="font-timer font-bold text-2xl text-slate-900 dark:text-white">
                      {settings.scoreA}
                    </div>
                  </div>
                  <span className="text-slate-400 font-bold">:</span>
                  <div className="text-center">
                    <div className="text-xs text-slate-500 truncate max-w-20">
                      {settings.teamBName}
                    </div>
                    <div className="font-timer font-bold text-2xl text-slate-900 dark:text-white">
                      {settings.scoreB}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Emergency Full-Stage Overlay */}
        {timer.phase === 'emergency' && (
          <div className="absolute inset-0 bg-red-950/90 backdrop-blur-xs flex flex-col items-center justify-center text-center p-6 z-20">
            <AlertTriangle className="w-16 h-16 sm:w-20 sm:h-20 text-red-400 animate-emergency mb-3" />
            <h2 className="font-display font-extrabold text-4xl sm:text-6xl lg:text-7xl tracking-wider text-white">
              EMERGENCY STOP
            </h2>
            <p className="text-base sm:text-xl text-red-100 mt-2 max-w-2xl">
              5x Peluit Darurat — Seluruh pemanah harap turunkan busur dan amankan anak panah segera.
            </p>
            {!isPureStage && onClearEmergency && (
              <button
                type="button"
                onClick={onClearEmergency}
                className="mt-6 px-6 py-3 rounded-xl bg-white text-red-900 font-bold text-base hover:bg-red-50 transition-colors cursor-pointer"
              >
                Reset Status Darurat
              </button>
            )}
          </div>
        )}
      </div>

      {/* Running Text Marquee Banner (Visible when Timer is Inactive) */}
      {isTimerInactive && (
        <div
          className="rounded-xl border border-slate-300 dark:border-slate-800 bg-slate-100 dark:bg-slate-900/95 px-4 py-2 overflow-hidden flex items-center gap-4 shrink-0"
          aria-label="Informasi Kompetisi Berjalan"
        >
          <div className="flex items-center gap-2 shrink-0 pr-3 border-r border-slate-300 dark:border-slate-700">
            <Tv className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span className="font-display font-bold text-sm tracking-wider text-slate-800 dark:text-slate-100 whitespace-nowrap">
              INFO LOMBA
            </span>
          </div>
          <div className="flex-1 overflow-hidden relative">
            <div className="animate-marquee text-sm sm:text-base font-medium text-slate-700 dark:text-slate-200">
              <span className="pr-16">
                {settings.runningText} — {roundLabel} ({seriesLabel})
              </span>
              <span className="pr-16" aria-hidden="true">
                {settings.runningText} — {roundLabel} ({seriesLabel})
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
