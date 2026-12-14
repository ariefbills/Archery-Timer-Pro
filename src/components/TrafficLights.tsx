import type { TimerPhase, TrafficLight } from '../shared/types';

interface TrafficLightsProps {
  phase: TimerPhase;
  isTvMode?: boolean;
}

export function getActiveTrafficLight(phase: TimerPhase): TrafficLight {
  if (phase === 'shoot') return 'green';
  if (phase === 'warning') return 'yellow';
  return 'red';
}

export function getPhaseLabel(phase: TimerPhase): {
  title: string;
  subtitle: string;
} {
  switch (phase) {
    case 'prepare':
      return {
        title: 'PERSIAPAN',
        subtitle: 'Menuju Garis Tembak · Jangan Menembak',
      };
    case 'shoot':
      return {
        title: 'TEMBAK',
        subtitle: 'Waktu Menembak Aktif',
      };
    case 'warning':
      return {
        title: 'PERINGATAN',
        subtitle: 'Sisa Waktu Kritis',
      };
    case 'paused':
      return {
        title: 'JEDA',
        subtitle: 'Timer Dihentikan Sementara',
      };
    case 'finished':
      return {
        title: 'SELESAI',
        subtitle: 'Turunkan Busur · Cabut Anak Panah',
      };
    case 'emergency':
      return {
        title: 'DARURAT',
        subtitle: 'BERHENTI TOTAL · AMANKAN BUSUR',
      };
    case 'idle':
    default:
      return {
        title: 'SIAP',
        subtitle: 'Menunggu Aba-Aba Wasit',
      };
  }
}

export function TrafficLights({ phase, isTvMode = false }: TrafficLightsProps) {
  const active = getActiveTrafficLight(phase);
  const isEmergency = phase === 'emergency';

  const lampSize = isTvMode
    ? 'w-20 h-20 sm:w-24 sm:h-24 lg:w-28 lg:h-28 xl:w-32 xl:h-32'
    : 'w-14 h-14 sm:w-16 sm:h-16 lg:w-20 lg:h-20 xl:w-24 xl:h-24';

  return (
    <div
      className="flex flex-row lg:flex-col items-center justify-center gap-3 sm:gap-4 lg:gap-5 p-3 sm:p-4 lg:p-5 rounded-2xl bg-slate-900/90 dark:bg-slate-900/95 border border-slate-700/80 shadow-lg shrink-0"
      aria-label={`Lampu Sinyal: ${active.toUpperCase()}`}
    >
      {/* RED LAMP */}
      <div className="flex flex-col items-center gap-1.5">
        <div
          className={`${lampSize} rounded-full transition-all duration-150 border-2 flex items-center justify-center ${
            active === 'red'
              ? `bg-red-500 border-red-300 shadow-[0_0_40px_rgba(239,68,68,0.9)] ${
                  isEmergency ? 'animate-emergency' : ''
                }`
              : 'bg-red-950/50 border-red-900/40 opacity-35'
          }`}
        >
          <span
            className={`font-display font-bold text-xs sm:text-sm tracking-wider ${
              active === 'red' ? 'text-white' : 'text-red-300/40'
            }`}
          >
            STOP
          </span>
        </div>
      </div>

      {/* YELLOW LAMP */}
      <div className="flex flex-col items-center gap-1.5">
        <div
          className={`${lampSize} rounded-full transition-all duration-150 border-2 flex items-center justify-center ${
            active === 'yellow'
              ? 'bg-amber-400 border-amber-200 shadow-[0_0_40px_rgba(251,191,36,0.9)]'
              : 'bg-amber-950/40 border-amber-900/40 opacity-35'
          }`}
        >
          <span
            className={`font-display font-bold text-xs sm:text-sm tracking-wider ${
              active === 'yellow' ? 'text-slate-950' : 'text-amber-300/40'
            }`}
          >
            WARN
          </span>
        </div>
      </div>

      {/* GREEN LAMP */}
      <div className="flex flex-col items-center gap-1.5">
        <div
          className={`${lampSize} rounded-full transition-all duration-150 border-2 flex items-center justify-center ${
            active === 'green'
              ? 'bg-emerald-500 border-emerald-200 shadow-[0_0_40px_rgba(16,185,129,0.9)]'
              : 'bg-emerald-950/40 border-emerald-900/40 opacity-35'
          }`}
        >
          <span
            className={`font-display font-bold text-xs sm:text-sm tracking-wider ${
              active === 'green' ? 'text-slate-950' : 'text-emerald-300/40'
            }`}
          >
            GO
          </span>
        </div>
      </div>
    </div>
  );
}
