import { useState } from 'react';
import { Stethoscope, Wrench, X } from 'lucide-react';
import type { CompetitionSettings, TimerCommand } from '../shared/types';

interface MakeUpArrowsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: CompetitionSettings;
  onCommand: (cmd: TimerCommand) => void;
}

export function MakeUpArrowsModal({
  isOpen,
  onClose,
  settings,
  onCommand,
}: MakeUpArrowsModalProps) {
  const [arrows, setArrows] = useState<number>(settings.makeUpArrowsCount || 1);
  const [secPerArrow, setSecPerArrow] = useState<number>(
    settings.makeUpSecPerArrow || 40
  );
  const [customTotal, setCustomTotal] = useState<number>(
    (settings.makeUpArrowsCount || 1) * (settings.makeUpSecPerArrow || 40)
  );
  const [prepSeconds, setPrepSeconds] = useState<number>(10);
  const [reason, setReason] = useState<'equipment' | 'medical'>('equipment');
  const [targetLabel, setTargetLabel] = useState<string>(
    settings.makeUpLabel || 'MAKE UP ARROWS'
  );

  if (!isOpen) return null;

  const handleArrowsOrRateChange = (nextArrows: number, nextRate: number) => {
    setArrows(nextArrows);
    setSecPerArrow(nextRate);
    setCustomTotal(nextArrows * nextRate);
  };

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    onCommand({
      type: 'TRIGGER_MAKE_UP',
      payload: {
        makeUpArrows: arrows,
        makeUpSecPerArrow: secPerArrow,
        makeUpTotalSeconds: customTotal,
        makeUpPrepSeconds: prepSeconds,
        makeUpLabel:
          targetLabel.trim() ||
          `${reason === 'medical' ? 'MEDICAL' : 'EQUIP'} · ${arrows} PANAH`,
      },
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Pengaturan Make Up Arrows"
    >
      <form
        onSubmit={handleApply}
        className="w-full max-w-lg rounded-2xl border border-sky-500/50 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 overflow-hidden shadow-2xl"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <Stethoscope className="w-5 h-5 text-sky-500" />
            <div>
              <h2 className="font-display font-bold text-2xl tracking-wide">
                Make Up Arrows
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sesuaikan waktu tembak untuk sisa anak panah terbanyak (Medical / Equipment Failure)
              </p>
            </div>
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
          {/* Reason */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setReason('equipment');
                setTargetLabel('EQUIPMENT FAILURE');
              }}
              className={`p-3 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer ${
                reason === 'equipment'
                  ? 'border-sky-500 bg-sky-500/10 text-sky-600 dark:text-sky-400'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <Wrench className="w-4 h-4 shrink-0" />
              <span className="text-xs font-bold">Equipment Failure</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setReason('medical');
                setTargetLabel('MEDICAL ISSUE');
              }}
              className={`p-3 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer ${
                reason === 'medical'
                  ? 'border-sky-500 bg-sky-500/10 text-sky-600 dark:text-sky-400'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <Stethoscope className="w-4 h-4 shrink-0" />
              <span className="text-xs font-bold">Medical Issue</span>
            </button>
          </div>

          {/* Remaining Arrows Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Jumlah Sisa Anak Panah Terbanyak
            </label>
            <div className="grid grid-cols-6 gap-2">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => handleArrowsOrRateChange(n, secPerArrow)}
                  className={`py-2.5 rounded-xl border font-timer font-bold text-base cursor-pointer ${
                    arrows === n
                      ? 'border-sky-500 bg-sky-500 text-white'
                      : 'border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          {/* Seconds per arrow & custom total */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Detik / Panah
              </label>
              <input
                type="number"
                min={5}
                max={120}
                value={secPerArrow}
                onChange={(e) =>
                  handleArrowsOrRateChange(
                    arrows,
                    Math.max(5, Number(e.target.value))
                  )
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-timer font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Total Waktu (Detik)
              </label>
              <input
                type="number"
                min={5}
                max={600}
                value={customTotal}
                onChange={(e) => setCustomTotal(Math.max(5, Number(e.target.value)))}
                className="w-full px-3 py-2 rounded-xl border border-sky-400 bg-sky-500/5 font-timer font-bold text-sky-600 dark:text-sky-400"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Persiapan (Detik)
              </label>
              <input
                type="number"
                min={0}
                max={30}
                value={prepSeconds}
                onChange={(e) => setPrepSeconds(Math.max(0, Number(e.target.value)))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-timer font-bold"
              />
            </div>
          </div>

          {/* Target / Archer Label */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Keterangan Atlet / Target di Layar
            </label>
            <input
              type="text"
              value={targetLabel}
              onChange={(e) => setTargetLabel(e.target.value)}
              placeholder="Contoh: TARGET 4B · MAKE UP"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-semibold"
            />
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-sm cursor-pointer"
          >
            Terapkan Make Up ({customTotal}d)
          </button>
        </div>
      </form>
    </div>
  );
}
