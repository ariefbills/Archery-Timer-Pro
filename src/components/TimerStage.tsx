import { AlertTriangle, Tv, ArrowLeft, ArrowRight, ArrowLeftRight } from 'lucide-react';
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
  onSelectFirstShooter?: (side: 'A' | 'B') => void;
  onSwitchAlternateTurn?: () => void;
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
  onSelectFirstShooter,
  onSwitchAlternateTurn,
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

  const isTeamOrMix =
    settings.alternateMode === 'team' || settings.alternateMode === 'mix_team';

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

  // Alternate calculation
  const activeSide = timer.alternateActiveSide;
  const isAActive = activeSide === 'A';
  const isBActive = activeSide === 'B';

  const isShootingPhase = timer.phase === 'shoot' || timer.phase === 'warning';
  const isPreparePhase = timer.phase === 'prepare';

  // Time remaining for Side A and Side B
  const fallbackPool =
    timer.shootOffActive
      ? Math.max(5, settings.shootDuration)
      : settings.alternateMode === 'team'
        ? 120
        : settings.alternateMode === 'mix_team'
          ? 80
          : 20;

  let timeStrA = String(fallbackPool);
  let timeStrB = String(fallbackPool);

  if (isTeamOrMix) {
    timeStrA = formatCountdown(timer.alternateRemainingMsA ?? fallbackPool * 1000, timeFormat);
    timeStrB = formatCountdown(timer.alternateRemainingMsB ?? fallbackPool * 1000, timeFormat);
  } else {
    // Individual / Individual Shoot-Off: 20s
    const baseStr = String(fallbackPool);
    if (isAActive && (isShootingPhase || isPreparePhase || timer.phase === 'paused')) {
      timeStrA = formattedTime;
      timeStrB = baseStr;
    } else if (isBActive && (isShootingPhase || isPreparePhase || timer.phase === 'paused')) {
      timeStrA = baseStr;
      timeStrB = formattedTime;
    } else {
      timeStrA = baseStr;
      timeStrB = baseStr;
    }
  }

  // Alternate mode label
  const alternateModeName =
    timer.shootOffActive
      ? isTeamOrMix
        ? `SHOOT-OFF BEREGU (${settings.shootDuration}d)`
        : `SHOOT-OFF ALTERNATE (${settings.shootDuration}d)`
      : settings.alternateMode === 'team'
        ? 'ALTERNATE BEREGU (120d POOL)'
        : settings.alternateMode === 'mix_team'
          ? 'ALTERNATE MIX TEAM (80d POOL)'
          : 'ALTERNATE INDIVIDU (20d / PANAH)';

  const alternateSubtitle =
    timer.shootOffActive
      ? 'Penentuan pemenang saat nilai seri'
      : settings.alternateMode === 'team'
        ? 'Waktu 120 detik per tim · 6 Panah · Di-pause saat ganti giliran'
        : settings.alternateMode === 'mix_team'
          ? 'Waktu 80 detik per tim · 4 Panah · Di-pause saat ganti giliran'
          : 'Total 3 panah per pemanah · 20 detik per panah · Otomatis bergantian';

  // Turns description
  let turnStatusText = '';
  if (timer.shootOffActive) {
    turnStatusText = isTeamOrMix ? 'Shoot-Off · 1 Termin Tim' : 'Shoot-Off · 1 Panah Penentu';
  } else if (!isTeamOrMix) {
    const curArrowA = Math.min(3, (timer.alternateArrowsShotA || 0) + (isAActive && !isTimerInactive ? 1 : 0));
    const curArrowB = Math.min(3, (timer.alternateArrowsShotB || 0) + (isBActive && !isTimerInactive ? 1 : 0));
    turnStatusText = `Giliran ke-${Math.min(6, timer.alternateTurnIndex + 1)}/6 · Panah ${isAActive ? Math.max(1, curArrowA) : Math.max(1, curArrowB)}/3`;
  } else {
    const terminArrows = settings.alternateMode === 'mix_team' ? '2 Panah' : '3 Panah';
    turnStatusText = timer.alternateTurnIndex < 2 ? `Termin 1 (${terminArrows} Awal)` : `Termin 2 (${terminArrows} Akhir)`;
  }

  return (
    <div className="flex-1 min-h-0 flex flex-col justify-between gap-2 px-3 sm:px-6 py-2 sm:py-3">
      {/* If Alternate Mode is Active -> Render Split Screen Arena */}
      {isAlternate ? (
        <div
          className={`flex-1 min-h-0 rounded-2xl border ${borderAccentClass} bg-white dark:bg-[#060A12] p-3 sm:p-5 flex flex-col justify-between gap-3 relative overflow-hidden transition-colors duration-150 shadow-xl`}
        >
          {/* Header Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200 dark:border-slate-800/80 shrink-0">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <span className="font-display font-extrabold text-sm sm:text-base lg:text-lg tracking-wider text-slate-800 dark:text-slate-100">
                {settings.competitionTitle}
              </span>
              <span className="text-slate-400 dark:text-slate-600">·</span>
              <span className="px-2.5 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-600 dark:text-emerald-400 font-display font-extrabold text-xs sm:text-sm tracking-wider">
                {alternateModeName}
              </span>
              <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400 font-medium">
                ({alternateSubtitle})
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="font-display font-extrabold text-xs sm:text-sm tracking-wider px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 text-slate-800 dark:text-slate-200">
                SET {settings.currentEnd} / {settings.totalEnds}
              </span>
              <span
                className={`font-display font-extrabold text-xs sm:text-sm tracking-wider px-2.5 py-1 rounded-lg border ${
                  timer.phase === 'emergency'
                    ? 'border-red-500 bg-red-500/20 text-red-500'
                    : activeLight === 'green'
                      ? 'border-emerald-500 bg-emerald-500/20 text-emerald-500'
                      : activeLight === 'yellow'
                        ? 'border-amber-400 bg-amber-400/20 text-amber-400'
                        : 'border-slate-400 bg-slate-400/20 text-slate-700 dark:text-slate-300'
                }`}
              >
                {phaseInfo.title}
              </span>
            </div>
          </div>

          {/* SPLIT SCREEN MAIN ARENA (PEMANAH A | DIRECTIONAL LAMPS | PEMANAH B) */}
          <div className="flex-1 min-h-0 flex flex-col lg:flex-row items-stretch justify-between gap-3 sm:gap-4 my-auto">
            
            {/* LEFT HALF: PEMANAH A / TIM A */}
            <div
              className={`flex-1 rounded-2xl border p-4 sm:p-6 flex flex-col justify-between transition-all duration-200 relative overflow-hidden ${
                isAActive && isShootingPhase
                  ? 'border-emerald-500 dark:border-emerald-400 ring-4 ring-emerald-500/30 bg-emerald-500/5 dark:bg-emerald-950/20 shadow-[0_0_40px_rgba(16,185,129,0.25)]'
                  : isAActive && isPreparePhase
                    ? 'border-amber-500 ring-2 ring-amber-500/30 bg-amber-500/5'
                    : 'border-slate-200 dark:border-slate-800/80 bg-slate-50 dark:bg-slate-900/40 opacity-75'
              }`}
            >
              {/* Archer/Team Title & Score */}
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                <div className="flex flex-col">
                  <span className="font-display font-extrabold text-xl sm:text-3xl tracking-wide text-slate-900 dark:text-white truncate">
                    {settings.teamAName || (isTeamOrMix ? 'TIM A' : 'PEMANAH A')}
                  </span>
                  <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                    {isTeamOrMix ? 'TIM KIRI (A)' : 'PEMANAH KIRI (A)'}
                  </span>
                </div>

                {settings.showScoreboard && (
                  <div className="flex items-center gap-2">
                    <span className="font-timer font-extrabold text-2xl sm:text-4xl text-slate-900 dark:text-white">
                      {settings.scoreA}
                    </span>
                    {!isPureStage && onScoreAdjust && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onScoreAdjust('A', -1)}
                          className="w-7 h-7 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold hover:bg-slate-100 cursor-pointer"
                        >
                          -
                        </button>
                        <button
                          type="button"
                          onClick={() => onScoreAdjust('A', 1)}
                          className="w-7 h-7 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold hover:bg-slate-100 cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Status Badge */}
              <div className="my-2 flex items-center justify-between">
                <span
                  className={`px-3 py-1 rounded-full font-display font-bold text-xs sm:text-sm tracking-wider uppercase inline-flex items-center gap-1.5 ${
                    isAActive && isShootingPhase
                      ? 'bg-emerald-500 text-white shadow-lg animate-pulse'
                      : isAActive && isPreparePhase
                        ? 'bg-amber-500 text-slate-950 font-extrabold'
                        : isTeamOrMix && !isAActive && isShootingPhase
                          ? 'bg-amber-500/20 text-amber-500 border border-amber-500/40'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-current"></span>
                  {isAActive && isShootingPhase
                    ? 'SEDANG MEMANAH'
                    : isAActive && isPreparePhase
                      ? 'PERSIAPAN (KE GARIS)'
                      : isTeamOrMix && !isAActive && isShootingPhase
                        ? 'WAKTU TER-PAUSE'
                        : 'MENUNGGU GILIRAN'}
                </span>

                {!isTeamOrMix && (
                  <div className="flex items-center gap-1.5" title="Indikator Anak Panah A">
                    {(timer.shootOffActive ? [1] : [1, 2, 3]).map((idx) => {
                      const doneA = timer.alternateArrowsShotA || 0;
                      const isCurrentlyShooting =
                        (isShootingPhase || isPreparePhase) && isAActive && idx === doneA + 1;
                      const isDone = idx <= doneA;
                      return (
                        <span
                          key={idx}
                          className={`w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full border flex items-center justify-center text-[10px] font-bold ${
                            isCurrentlyShooting
                              ? 'border-emerald-400 bg-emerald-500 text-white animate-pulse'
                              : isDone
                                ? 'border-emerald-500 bg-emerald-500/40 text-emerald-300'
                                : 'border-slate-300 dark:border-slate-700 bg-slate-200 dark:bg-slate-800 text-slate-500'
                          }`}
                        >
                          {idx}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Giant Digits for Side A */}
              <div className="flex-1 flex items-center justify-center my-auto py-2">
                <div
                  className={`font-timer font-extrabold leading-none tracking-tight select-none transition-colors duration-100 ${
                    isAActive && isShootingPhase
                      ? activeLight === 'yellow'
                        ? 'text-amber-400 dark:text-amber-300'
                        : 'text-emerald-500 dark:text-emerald-400'
                      : isAActive && isPreparePhase
                        ? 'text-red-400'
                        : isTeamOrMix && !isAActive && isShootingPhase
                          ? 'text-amber-500/80 dark:text-amber-400/80'
                          : 'text-slate-400 dark:text-slate-600'
                  } ${
                    isPureStage
                      ? 'text-[clamp(5rem,14vw,12rem)]'
                      : 'text-[clamp(4.25rem,12vw,9.5rem)]'
                  }`}
                >
                  {timeStrA}
                </div>
              </div>

              {/* Pool / Timing Sub-info */}
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500">
                <span>{isTeamOrMix ? 'Sisa Pool Tim A' : 'Durasi: 20d'}</span>
                {isTeamOrMix && isAActive && isShootingPhase && (
                  <span className="text-emerald-500 font-bold animate-pulse">● Waktu Berjalan</span>
                )}
                {isTeamOrMix && !isAActive && (
                  <span className="text-amber-500 font-medium">⏸ Dihentikan Sementara</span>
                )}
              </div>
            </div>

            {/* CENTER: DIRECTIONAL ARROW LAMPS (Lampu Panah A & B) */}
            <div className="w-full lg:w-48 xl:w-56 shrink-0 flex flex-row lg:flex-col items-center justify-between gap-3 p-3 rounded-2xl bg-slate-100 dark:bg-slate-900/90 border border-slate-300 dark:border-slate-800 shadow-md">
              
              {/* TOP / LEFT ARROW LAMP: A (points LEFT ◀) */}
              <button
                type="button"
                onClick={() => onSelectFirstShooter?.('A')}
                className={`w-full p-2.5 sm:p-3 rounded-xl border flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  isAActive && (isShootingPhase || isPreparePhase)
                    ? 'border-emerald-500 bg-emerald-500 text-white shadow-[0_0_25px_rgba(16,185,129,0.7)] animate-pulse'
                    : isTimerInactive && settings.alternateFirstShooter === 'A'
                      ? 'border-emerald-500 bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 animate-blink'
                      : 'border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 hover:border-emerald-500/50'
                }`}
                title="Pemanah A (Klik untuk atur A memanah duluan)"
              >
                <ArrowLeft className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />
                <span className="font-display font-extrabold text-sm sm:text-base tracking-wider uppercase">
                  {settings.teamAName || 'PEMANAH A'}
                </span>
                {isTimerInactive && settings.alternateFirstShooter === 'A' && (
                  <span className="text-[10px] bg-emerald-600 text-white px-1.5 py-0.5 rounded font-bold">1ST</span>
                )}
              </button>

              {/* CENTER STATUS & SWITCH BUTTON */}
              <div className="flex-1 w-full flex flex-col items-center justify-center text-center gap-2 py-1">
                {/* Traffic Light Dots */}
                <div className="flex items-center gap-2 p-1.5 rounded-full bg-slate-950 border border-slate-800">
                  <span
                    className={`w-3.5 h-3.5 rounded-full ${
                      activeLight === 'red'
                        ? 'bg-red-500 shadow-[0_0_12px_rgba(239,68,68,0.9)] animate-emergency'
                        : 'bg-red-950 opacity-40'
                    }`}
                  ></span>
                  <span
                    className={`w-3.5 h-3.5 rounded-full ${
                      activeLight === 'yellow'
                        ? 'bg-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.9)] animate-pulse'
                        : 'bg-amber-950 opacity-40'
                    }`}
                  ></span>
                  <span
                    className={`w-3.5 h-3.5 rounded-full ${
                      activeLight === 'green'
                        ? 'bg-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.9)]'
                        : 'bg-emerald-950 opacity-40'
                    }`}
                  ></span>
                </div>

                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  {turnStatusText}
                </div>

                {/* Touchscreen interactive Switch Turn button */}
                {!isPureStage && onSwitchAlternateTurn && (
                  <button
                    type="button"
                    onClick={onSwitchAlternateTurn}
                    className="w-full px-3 py-2 rounded-xl border border-emerald-500/50 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md cursor-pointer transition-transform active:scale-95"
                    title="Pindah giliran ke pemanah/tim berikutnya"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    <span>PINDAH (STOP)</span>
                  </button>
                )}
              </div>

              {/* BOTTOM / RIGHT ARROW LAMP: B (points RIGHT ▶) */}
              <button
                type="button"
                onClick={() => onSelectFirstShooter?.('B')}
                className={`w-full p-2.5 sm:p-3 rounded-xl border flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  isBActive && (isShootingPhase || isPreparePhase)
                    ? 'border-emerald-500 bg-emerald-500 text-white shadow-[0_0_25px_rgba(16,185,129,0.7)] animate-pulse'
                    : isTimerInactive && settings.alternateFirstShooter === 'B'
                      ? 'border-emerald-500 bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 animate-blink'
                      : 'border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 hover:border-emerald-500/50'
                }`}
                title="Pemanah B (Klik untuk atur B memanah duluan)"
              >
                <span className="font-display font-extrabold text-sm sm:text-base tracking-wider uppercase">
                  {settings.teamBName || 'PEMANAH B'}
                </span>
                <ArrowRight className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />
                {isTimerInactive && settings.alternateFirstShooter === 'B' && (
                  <span className="text-[10px] bg-emerald-600 text-white px-1.5 py-0.5 rounded font-bold">1ST</span>
                )}
              </button>

            </div>

            {/* RIGHT HALF: PEMANAH B / TIM B */}
            <div
              className={`flex-1 rounded-2xl border p-4 sm:p-6 flex flex-col justify-between transition-all duration-200 relative overflow-hidden ${
                isBActive && isShootingPhase
                  ? 'border-emerald-500 dark:border-emerald-400 ring-4 ring-emerald-500/30 bg-emerald-500/5 dark:bg-emerald-950/20 shadow-[0_0_40px_rgba(16,185,129,0.25)]'
                  : isBActive && isPreparePhase
                    ? 'border-amber-500 ring-2 ring-amber-500/30 bg-amber-500/5'
                    : 'border-slate-200 dark:border-slate-800/80 bg-slate-50 dark:bg-slate-900/40 opacity-75'
              }`}
            >
              {/* Archer/Team Title & Score */}
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                <div className="flex flex-col">
                  <span className="font-display font-extrabold text-xl sm:text-3xl tracking-wide text-slate-900 dark:text-white truncate">
                    {settings.teamBName || (isTeamOrMix ? 'TIM B' : 'PEMANAH B')}
                  </span>
                  <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                    {isTeamOrMix ? 'TIM KANAN (B)' : 'PEMANAH KANAN (B)'}
                  </span>
                </div>

                {settings.showScoreboard && (
                  <div className="flex items-center gap-2">
                    <span className="font-timer font-extrabold text-2xl sm:text-4xl text-slate-900 dark:text-white">
                      {settings.scoreB}
                    </span>
                    {!isPureStage && onScoreAdjust && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onScoreAdjust('B', -1)}
                          className="w-7 h-7 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold hover:bg-slate-100 cursor-pointer"
                        >
                          -
                        </button>
                        <button
                          type="button"
                          onClick={() => onScoreAdjust('B', 1)}
                          className="w-7 h-7 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold hover:bg-slate-100 cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Status Badge */}
              <div className="my-2 flex items-center justify-between">
                <span
                  className={`px-3 py-1 rounded-full font-display font-bold text-xs sm:text-sm tracking-wider uppercase inline-flex items-center gap-1.5 ${
                    isBActive && isShootingPhase
                      ? 'bg-emerald-500 text-white shadow-lg animate-pulse'
                      : isBActive && isPreparePhase
                        ? 'bg-amber-500 text-slate-950 font-extrabold'
                        : isTeamOrMix && !isBActive && isShootingPhase
                          ? 'bg-amber-500/20 text-amber-500 border border-amber-500/40'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-current"></span>
                  {isBActive && isShootingPhase
                    ? 'SEDANG MEMANAH'
                    : isBActive && isPreparePhase
                      ? 'PERSIAPAN (KE GARIS)'
                      : isTeamOrMix && !isBActive && isShootingPhase
                        ? 'WAKTU TER-PAUSE'
                        : 'MENUNGGU GILIRAN'}
                </span>

                {!isTeamOrMix && (
                  <div className="flex items-center gap-1.5" title="Indikator Anak Panah B">
                    {(timer.shootOffActive ? [1] : [1, 2, 3]).map((idx) => {
                      const doneB = timer.alternateArrowsShotB || 0;
                      const isCurrentlyShooting =
                        (isShootingPhase || isPreparePhase) && isBActive && idx === doneB + 1;
                      const isDone = idx <= doneB;
                      return (
                        <span
                          key={idx}
                          className={`w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full border flex items-center justify-center text-[10px] font-bold ${
                            isCurrentlyShooting
                              ? 'border-emerald-400 bg-emerald-500 text-white animate-pulse'
                              : isDone
                                ? 'border-emerald-500 bg-emerald-500/40 text-emerald-300'
                                : 'border-slate-300 dark:border-slate-700 bg-slate-200 dark:bg-slate-800 text-slate-500'
                          }`}
                        >
                          {idx}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Giant Digits for Side B */}
              <div className="flex-1 flex items-center justify-center my-auto py-2">
                <div
                  className={`font-timer font-extrabold leading-none tracking-tight select-none transition-colors duration-100 ${
                    isBActive && isShootingPhase
                      ? activeLight === 'yellow'
                        ? 'text-amber-400 dark:text-amber-300'
                        : 'text-emerald-500 dark:text-emerald-400'
                      : isBActive && isPreparePhase
                        ? 'text-red-400'
                        : isTeamOrMix && !isBActive && isShootingPhase
                          ? 'text-amber-500/80 dark:text-amber-400/80'
                          : 'text-slate-400 dark:text-slate-600'
                  } ${
                    isPureStage
                      ? 'text-[clamp(5rem,14vw,12rem)]'
                      : 'text-[clamp(4.25rem,12vw,9.5rem)]'
                  }`}
                >
                  {timeStrB}
                </div>
              </div>

              {/* Pool / Timing Sub-info */}
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500">
                <span>{isTeamOrMix ? 'Sisa Pool Tim B' : 'Durasi: 20d'}</span>
                {isTeamOrMix && isBActive && isShootingPhase && (
                  <span className="text-emerald-500 font-bold animate-pulse">● Waktu Berjalan</span>
                )}
                {isTeamOrMix && !isBActive && (
                  <span className="text-amber-500 font-medium">⏸ Dihentikan Sementara</span>
                )}
              </div>
            </div>

          </div>
        </div>
      ) : (
        /* STANDARD WORLD ARCHERY STAGE */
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
      )}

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
