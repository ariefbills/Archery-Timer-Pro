import { useState } from 'react';
import { Swords, Users, User, X } from 'lucide-react';
import type { CompetitionSettings, TimerCommand } from '../shared/types';

interface ShootOffModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: CompetitionSettings;
  onCommand: (cmd: TimerCommand) => void;
}

export function ShootOffModal({
  isOpen,
  onClose,
  settings,
  onCommand,
}: ShootOffModalProps) {
  const [indPrep, setIndPrep] = useState<number>(
    settings.shootOffIndPrepDuration ?? 10
  );
  const [indShoot, setIndShoot] = useState<number>(
    settings.shootOffIndShootDuration ?? 20
  );
  const [teamPrep, setTeamPrep] = useState<number>(
    settings.shootOffTeamPrepDuration ?? 10
  );
  const [teamShoot, setTeamShoot] = useState<number>(
    settings.shootOffTeamShootDuration ?? 60
  );

  if (!isOpen) return null;

  const activateShootOff = (type: 'individual' | 'team') => {
    onCommand({
      type: 'TRIGGER_SHOOT_OFF',
      payload: {
        shootOffType: type,
        prepSeconds: type === 'individual' ? indPrep : teamPrep,
        shootSeconds: type === 'individual' ? indShoot : teamShoot,
      },
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Aktifkan Mode Shoot-Off"
    >
      <div className="w-full max-w-xl rounded-2xl border border-amber-500/50 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <Swords className="w-5 h-5 text-amber-500" />
            <h2 className="font-display font-bold text-2xl tracking-wide">
              Mode Shoot-Off (SO)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] min-w-[38px] rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Atur durasi persiapan dan waktu tembak untuk Shoot-Off Individu maupun Beregu, lalu pilih mode yang akan dijalankan:
          </p>

          {/* Individual Shoot-Off Card */}
          <div className="p-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/50 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-bold text-base">Shoot-Off Individu</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Alternate 1 anak panah per pemanah (Pemanah A vs B)
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => activateShootOff('individual')}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm whitespace-nowrap cursor-pointer"
              >
                Aktifkan Individu
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div>
                <label className="block text-xs text-slate-500 mb-1">
                  Persiapan (Detik)
                </label>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={indPrep}
                  onChange={(e) => setIndPrep(Math.max(0, Number(e.target.value)))}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-timer font-bold text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">
                  Waktu Tembak (Detik)
                </label>
                <input
                  type="number"
                  min={5}
                  max={180}
                  value={indShoot}
                  onChange={(e) => setIndShoot(Math.max(5, Number(e.target.value)))}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-timer font-bold text-sm"
                />
              </div>
            </div>
          </div>

          {/* Team Shoot-Off Card */}
          <div className="p-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/50 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-bold text-base">Shoot-Off Beregu / Tim</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Tim A vs Tim B (1 anak panah per pemanah dalam tim)
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => activateShootOff('team')}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm whitespace-nowrap cursor-pointer"
              >
                Aktifkan Beregu
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div>
                <label className="block text-xs text-slate-500 mb-1">
                  Persiapan (Detik)
                </label>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={teamPrep}
                  onChange={(e) => setTeamPrep(Math.max(0, Number(e.target.value)))}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-timer font-bold text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">
                  Waktu Tembak (Detik)
                </label>
                <input
                  type="number"
                  min={5}
                  max={240}
                  value={teamShoot}
                  onChange={(e) => setTeamShoot(Math.max(5, Number(e.target.value)))}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-timer font-bold text-sm"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
