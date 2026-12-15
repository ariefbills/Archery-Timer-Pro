import { useEffect, useState } from 'react';
import {
  Check,
  Clock,
  Keyboard,
  Layers,
  MessageSquareText,
  RotateCcw,
  Volume2,
  X,
} from 'lucide-react';
import {
  DEFAULT_SHORTCUTS,
  WORLD_ARCHERY_PRESETS,
  type AlternateMode,
  type BuzzerProfile,
  type CompetitionPreset,
  type CompetitionSettings,
  type KeyboardShortcuts,
  type RoundType,
  type SequenceMode,
  type TimerCommand,
} from '../shared/types';
import { audioEngine } from '../lib/audioEngine';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: CompetitionSettings;
  timeFormat: 'seconds' | 'mmss';
  onTimeFormatChange: (fmt: 'seconds' | 'mmss') => void;
  onUpdateSettings: (partial: Partial<CompetitionSettings>) => void;
  onCommand: (cmd: TimerCommand) => void;
}

type SettingsTab = 'aturan' | 'urutan' | 'info' | 'audio' | 'shortcut';

export function formatKeyLabel(code: string): string {
  if (code === 'Space') return 'SPACE BAR';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return code.toUpperCase();
}

export function SettingsModal({
  isOpen,
  onClose,
  settings,
  timeFormat,
  onTimeFormatChange,
  onUpdateSettings,
  onCommand,
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('aturan');
  const [listeningAction, setListeningAction] = useState<
    keyof KeyboardShortcuts | null
  >(null);

  useEffect(() => {
    if (!listeningAction || !isOpen) return;
    const handleKeyCapture = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setListeningAction(null);
        return;
      }
      onUpdateSettings({
        shortcuts: {
          ...settings.shortcuts,
          [listeningAction]: e.code,
        },
      });
      setListeningAction(null);
    };
    window.addEventListener('keydown', handleKeyCapture, true);
    return () => window.removeEventListener('keydown', handleKeyCapture, true);
  }, [listeningAction, isOpen, settings.shortcuts, onUpdateSettings]);

  if (!isOpen) return null;

  const applyPreset = (preset: CompetitionPreset) => {
    onUpdateSettings({
      presetId: preset.id,
      roundType: preset.roundType,
      seriesLabelMode:
        preset.roundType === 'practice'
          ? 'practice'
          : preset.roundType === 'qualification'
            ? 'qualification'
            : 'series',
      prepDuration: preset.prepDuration,
      shootDuration: preset.shootDuration,
      warningThreshold: preset.warningThreshold,
      sequenceMode: preset.sequenceMode,
      alternateMode: preset.alternateMode,
      alternateArrowsPerSet: preset.alternateArrowsPerSet,
      totalEnds: preset.totalEnds,
      qualificationRounds:
        preset.roundType === 'qualification'
          ? preset.totalEnds
          : settings.qualificationRounds,
      currentEnd: 1,
      showScoreboard: preset.alternateMode !== 'none',
    });
  };

  const buzzerOptions: {
    id: BuzzerProfile;
    name: string;
    desc: string;
  }[] = [
    {
      id: 'whistle',
      name: 'Peluit Wasit (Official Pea Whistle)',
      desc: 'Suara peluit wasit panahan standar turnamen.',
    },
    {
      id: 'horn',
      name: 'Horn Arena (World Archery Horn)',
      desc: 'Klakson elektronik bernada tegas untuk lapangan outdoor.',
    },
    {
      id: 'buzzer',
      name: 'Buzzer Digital',
      desc: 'Nada elektronik tajam berfrekuensi tinggi.',
    },
    {
      id: 'bell',
      name: 'Bell / Gong Olahraga',
      desc: 'Dentang lonceng arena yang jernih dan nyaring.',
    },
  ];

  const shortcutItems: {
    key: keyof KeyboardShortcuts;
    label: string;
    desc: string;
  }[] = [
    {
      key: 'startStop',
      label: 'Mulai Tembak / Stop',
      desc: 'Menjalankan atau menghentikan timer (sesuai mode Space Bar)',
    },
    {
      key: 'stop',
      label: 'STOP (Ke 0 + Buzzer)',
      desc: 'Menghentikan timer langsung ke 0 disertai bunyi buzzer',
    },
    {
      key: 'pauseResume',
      label: 'Jeda / Lanjut',
      desc: 'Menjeda sementara tanpa mengulang waktu',
    },
    {
      key: 'nextStep',
      label: 'Gelombang / Giliran Berikutnya',
      desc: 'Lewati persiapan atau pindah gelombang AB/CD atau A/B',
    },
    {
      key: 'resetTimer',
      label: 'Reset Waktu',
      desc: 'Kembalikan hitungan detik ke durasi awal round',
    },
    {
      key: 'resetRound',
      label: 'Reset Round ke 0',
      desc: 'Mengembalikan angka Round berjalan menjadi 0',
    },
    {
      key: 'shootOff',
      label: 'Shoot Off (SO)',
      desc: 'Buka pengaturan cepat Shoot Off Individu/Beregu',
    },
    {
      key: 'buzzer',
      label: 'Buzzer Manual',
      desc: 'Membunyikan peluit/buzzer secara manual',
    },
    {
      key: 'makeUp',
      label: 'Make Up Arrows',
      desc: 'Buka mode waktu panah pengganti (Medical / Equipment)',
    },
    {
      key: 'emergency',
      label: 'Emergency Stop',
      desc: 'Hentikan total dengan 5x peluit darurat',
    },
    {
      key: 'fullscreen',
      label: 'Layar Penuh (Full Screen)',
      desc: 'Tampilkan hanya angka besar, lampu samping, kode round & pemanah',
    },
  ];

  const tabs: { id: SettingsTab; label: string; icon: typeof Clock }[] = [
    { id: 'aturan', label: 'Aturan & Preset WA', icon: Clock },
    { id: 'urutan', label: 'Sesi, Round & Urutan', icon: Layers },
    { id: 'info', label: 'Running Text & Lomba', icon: MessageSquareText },
    { id: 'audio', label: 'Suara & Volume', icon: Volume2 },
    { id: 'shortcut', label: 'Shortcut Keyboard', icon: Keyboard },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Pengaturan Pertandingan World Archery"
    >
      <div className="w-full max-w-4xl max-h-[90vh] rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 flex flex-col overflow-hidden shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div>
            <h2 className="font-display font-bold text-2xl tracking-wide">
              Pengaturan Pertandingan World Archery
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Konfigurasi sesi, round practice/kualifikasi, urutan AB-CD, shoot-off, peluit, dan shortcut keyboard PC
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Tutup Pengaturan"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 px-5 pt-3 border-b border-slate-200 dark:border-slate-800 overflow-x-auto shrink-0">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2.5 text-xs sm:text-sm font-semibold rounded-t-xl border-b-2 flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400 bg-emerald-500/5'
                    : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {activeTab === 'aturan' && (
            <>
              <div>
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-3">
                  Preset Standar World Archery
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {WORLD_ARCHERY_PRESETS.map((preset) => {
                    const selected = settings.presetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyPreset(preset)}
                        className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                          selected
                            ? 'border-emerald-500 bg-emerald-500/10'
                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                            {preset.category}
                          </span>
                          {selected && (
                            <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                          )}
                        </div>
                        <div className="font-bold text-sm mt-1">
                          {preset.name}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                          {preset.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Waktu Persiapan (Detik)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={settings.prepDuration}
                    onChange={(e) =>
                      onUpdateSettings({
                        presetId: 'custom',
                        prepDuration: Math.max(0, Number(e.target.value)),
                      })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-timer font-bold text-lg"
                  />
                  <span className="text-xs text-slate-500 mt-1 block">
                    Standar WA: 10 detik (2x peluit)
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Waktu Tembak (Detik)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={600}
                    value={settings.shootDuration}
                    onChange={(e) =>
                      onUpdateSettings({
                        presetId: 'custom',
                        shootDuration: Math.max(5, Number(e.target.value)),
                      })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-timer font-bold text-lg"
                  />
                  <span className="text-xs text-slate-500 mt-1 block">
                    Contoh: 180d (6 panah) · 90d (3 panah) · 20d (Alt)
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Lampu Kuning / Warning (Detik)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={120}
                    value={settings.warningThreshold}
                    onChange={(e) =>
                      onUpdateSettings({
                        presetId: 'custom',
                        warningThreshold: Math.max(0, Number(e.target.value)),
                      })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-timer font-bold text-lg"
                  />
                  <span className="text-xs text-slate-500 mt-1 block">
                    Standar WA: 30 detik terakhir
                  </span>
                </div>
              </div>

              {/* Shoot Off Default Durations */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <h4 className="text-sm font-bold">
                  Pengaturan Waktu Default Shoot-Off (Individu & Beregu)
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">
                      SO Individu Persiapan (d)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={60}
                      value={settings.shootOffIndPrepDuration}
                      onChange={(e) =>
                        onUpdateSettings({
                          shootOffIndPrepDuration: Math.max(
                            0,
                            Number(e.target.value)
                          ),
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-timer font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">
                      SO Individu Tembak (d)
                    </label>
                    <input
                      type="number"
                      min={5}
                      max={180}
                      value={settings.shootOffIndShootDuration}
                      onChange={(e) =>
                        onUpdateSettings({
                          shootOffIndShootDuration: Math.max(
                            5,
                            Number(e.target.value)
                          ),
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-timer font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">
                      SO Beregu Persiapan (d)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={60}
                      value={settings.shootOffTeamPrepDuration}
                      onChange={(e) =>
                        onUpdateSettings({
                          shootOffTeamPrepDuration: Math.max(
                            0,
                            Number(e.target.value)
                          ),
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-timer font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">
                      SO Beregu Tembak (d)
                    </label>
                    <input
                      type="number"
                      min={5}
                      max={240}
                      value={settings.shootOffTeamShootDuration}
                      onChange={(e) =>
                        onUpdateSettings({
                          shootOffTeamShootDuration: Math.max(
                            5,
                            Number(e.target.value)
                          ),
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-timer font-bold"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold">Format Tampilan Angka</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    World Archery resmi menggunakan total detik (misal 180, 179, ... 0)
                  </div>
                </div>
                <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => onTimeFormatChange('seconds')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      timeFormat === 'seconds'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Detik (180)
                  </button>
                  <button
                    type="button"
                    onClick={() => onTimeFormatChange('mmss')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      timeFormat === 'mmss'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Menit:Detik (03:00)
                  </button>
                </div>
              </div>
            </>
          )}

          {activeTab === 'urutan' && (
            <div className="space-y-6">
              {/* Session, Practice Rounds, Qualification Rounds, Next Session Practice */}
              <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5 space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Struktur Sesi & Jumlah Round (Practice & Kualifikasi)
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Atur jumlah sesi, jumlah round Practice (kode P1, P2...) dan Kualifikasi (angka 1, 2...), serta Practice di sesi berikutnya.
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Jumlah Sesi
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={settings.totalSessions}
                      onChange={(e) =>
                        onUpdateSettings({
                          totalSessions: Math.max(1, Number(e.target.value)),
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-timer font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Practice (Round)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={12}
                      value={settings.practiceRounds}
                      onChange={(e) =>
                        onUpdateSettings({
                          practiceRounds: Math.max(0, Number(e.target.value)),
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-timer font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Kualifikasi (Round)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={36}
                      value={settings.qualificationRounds}
                      onChange={(e) =>
                        onUpdateSettings({
                          qualificationRounds: Math.max(
                            1,
                            Number(e.target.value)
                          ),
                          totalEnds: Math.max(1, Number(e.target.value)),
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-timer font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Sesi Aktif
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={Math.max(1, settings.totalSessions)}
                      value={settings.currentSession}
                      onChange={(e) =>
                        onUpdateSettings({
                          currentSession: Math.max(1, Number(e.target.value)),
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-timer font-bold"
                    />
                  </div>
                </div>

                {/* Next Session Practice Count */}
                <div className="pt-2 border-t border-emerald-500/20 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      Sesi Berikutnya Ada Practice Berapa Kali?
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Pilih 0, 1, 2, 3, atau isi angka custom untuk sesi ke-2 dst.
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {[0, 1, 2, 3].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({ nextSessionPracticeRounds: n })
                        }
                        className={`w-9 h-9 rounded-lg border font-timer font-bold text-sm cursor-pointer ${
                          settings.nextSessionPracticeRounds === n
                            ? 'border-emerald-500 bg-emerald-600 text-white'
                            : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                    <input
                      type="number"
                      min={0}
                      max={12}
                      value={settings.nextSessionPracticeRounds}
                      onChange={(e) =>
                        onUpdateSettings({
                          nextSessionPracticeRounds: Math.max(
                            0,
                            Number(e.target.value)
                          ),
                        })
                      }
                      className="w-16 h-9 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-timer font-bold text-sm text-center"
                      aria-label="Custom jumlah practice sesi berikutnya"
                    />
                  </div>
                </div>
              </div>

              {/* Active Round & Mode */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                    Babak Aktif Saat Ini
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        ['practice', 'Practice (P1, P2...)'],
                        ['qualification', 'Kualifikasi (1, 2...)'],
                        ['elimination', 'Eliminasi'],
                        ['final', 'Final / Medali'],
                      ] as [RoundType, string][]
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({
                            roundType: val,
                            seriesLabelMode:
                              val === 'practice'
                                ? 'practice'
                                : val === 'qualification'
                                  ? 'qualification'
                                  : 'series',
                          })
                        }
                        className={`px-3 py-2 rounded-xl border text-xs font-bold text-left cursor-pointer ${
                          settings.roundType === val
                            ? 'border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                    Edit Round Berjalan (- / + / Reset ke 0)
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onCommand({ type: 'PREV_END' })}
                      className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 font-bold text-base hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      -
                    </button>
                    <input
                      type="number"
                      min={0}
                      max={36}
                      value={settings.currentEnd}
                      onChange={(e) =>
                        onUpdateSettings({
                          currentEnd: Math.max(0, Number(e.target.value)),
                        })
                      }
                      className="w-20 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-timer font-bold text-center"
                    />
                    <button
                      type="button"
                      onClick={() => onCommand({ type: 'NEXT_END' })}
                      className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 font-bold text-base hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      +
                    </button>
                    <button
                      type="button"
                      onClick={() => onCommand({ type: 'RESET_ROUND' })}
                      className="px-3 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-xs font-bold hover:bg-slate-300 dark:hover:bg-slate-700 cursor-pointer"
                    >
                      Reset ke 0
                    </button>
                  </div>
                </div>
              </div>

              {/* Sequence AB, ABC, AB-CD */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                  Urutan Tembak (Shooting Sequence)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {(
                    [
                      ['single', 'Tunggal (Single)', 'Semua menembak bersamaan'],
                      ['AB', 'Sequence AB', 'Gelombang A lalu B'],
                      ['ABC', 'Sequence ABC', 'Gelombang A → B → C'],
                      [
                        'AB-CD',
                        'Sequence AB-CD',
                        'Practice: AB→CD tetap · Kualifikasi: rotasi ganjil/genap',
                      ],
                    ] as [SequenceMode, string, string][]
                  ).map(([mode, title, desc]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onUpdateSettings({ sequenceMode: mode })}
                      className={`p-3 rounded-xl border text-left cursor-pointer ${
                        settings.sequenceMode === mode
                          ? 'border-emerald-500 bg-emerald-500/10'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="font-bold text-sm">{title}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {desc}
                      </div>
                    </button>
                  ))}
                </div>

                <div className="mt-3 flex flex-wrap gap-4 text-sm">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.abCdRotate}
                      onChange={(e) =>
                        onUpdateSettings({ abCdRotate: e.target.checked })
                      }
                      className="w-4 h-4 accent-emerald-500"
                    />
                    <span>
                      Rotasi AB-CD di Kualifikasi (Ganjil AB→CD, Genap CD→AB · Practice tetap AB→CD)
                    </span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.autoNextWave}
                      onChange={(e) =>
                        onUpdateSettings({ autoNextWave: e.target.checked })
                      }
                      className="w-4 h-4 accent-emerald-500"
                    />
                    <span>Otomatis lanjut gelombang berikutnya (2x peluit)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.autoAdvanceEnd}
                      onChange={(e) =>
                        onUpdateSettings({ autoAdvanceEnd: e.target.checked })
                      }
                      className="w-4 h-4 accent-emerald-500"
                    />
                    <span>Otomatis lanjut ke Round/Sesi berikutnya saat Mulai</span>
                  </label>
                </div>
              </div>

              {/* Alternate Shoot (Individu / Beregu) */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold">
                      Alternate Shoot (Tembak Bergantian Individu / Beregu)
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Digunakan pada babak Eliminasi / Final agar Pemanah/Tim A & B menembak bergantian.
                    </p>
                  </div>
                  <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    {(
                      [
                        ['none', 'Nonaktif'],
                        ['individual', 'Individu (20d)'],
                        ['team', 'Beregu (120d)'],
                        ['mix_team', 'Mix Team (80d)'],
                      ] as [AlternateMode, string][]
                    ).map(([m, label]) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({
                            alternateMode: m,
                            showScoreboard: m !== 'none',
                            shootDuration:
                              m === 'team'
                                ? 120
                                : m === 'mix_team'
                                  ? 80
                                  : m === 'individual'
                                    ? 20
                                    : settings.shootDuration,
                            warningThreshold:
                              m === 'team'
                                ? 30
                                : m === 'mix_team'
                                  ? 20
                                  : m === 'individual'
                                    ? 5
                                    : settings.warningThreshold,
                            alternateArrowsPerSet:
                              m === 'team' ? 6 : m === 'mix_team' ? 4 : 3,
                            totalEnds: m === 'individual' ? 5 : 4,
                            teamAName:
                              m === 'team' || m === 'mix_team'
                                ? 'TIM A'
                                : m === 'individual'
                                  ? 'PEMANAH A'
                                  : settings.teamAName,
                            teamBName:
                              m === 'team' || m === 'mix_team'
                                ? 'TIM B'
                                : m === 'individual'
                                  ? 'PEMANAH B'
                                  : settings.teamBName,
                          })
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                          settings.alternateMode === m
                            ? 'bg-emerald-600 text-white'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {settings.alternateMode !== 'none' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">
                        Nama Pihak A
                      </label>
                      <input
                        type="text"
                        value={settings.teamAName}
                        onChange={(e) =>
                          onUpdateSettings({ teamAName: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">
                        Nama Pihak B
                      </label>
                      <input
                        type="text"
                        value={settings.teamBName}
                        onChange={(e) =>
                          onUpdateSettings({ teamBName: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">
                        Penembak Pertama
                      </label>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(['A', 'B'] as const).map((side) => (
                          <button
                            key={side}
                            type="button"
                            onClick={() =>
                              onUpdateSettings({ alternateFirstShooter: side })
                            }
                            className={`py-2 rounded-lg border text-xs font-bold cursor-pointer ${
                              settings.alternateFirstShooter === side
                                ? 'border-emerald-500 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                : 'border-slate-300 dark:border-slate-700'
                            }`}
                          >
                            Pihak {side}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">
                        Panah / Set (per Pihak)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={12}
                        value={settings.alternateArrowsPerSet}
                        onChange={(e) =>
                          onUpdateSettings({
                            alternateArrowsPerSet: Math.max(
                              1,
                              Number(e.target.value)
                            ),
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-timer font-bold text-sm"
                      />
                    </div>
                  </div>
                )}

                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.showScoreboard}
                    onChange={(e) =>
                      onUpdateSettings({ showScoreboard: e.target.checked })
                    }
                    className="w-4 h-4 accent-emerald-500"
                  />
                  <span>Tampilkan Skor Pertandingan (A vs B) di Layar Timer & TV</span>
                </label>
              </div>
            </div>
          )}

          {activeTab === 'info' && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Judul Kompetisi / Event
                </label>
                <input
                  type="text"
                  value={settings.competitionTitle}
                  onChange={(e) =>
                    onUpdateSettings({ competitionTitle: e.target.value })
                  }
                  placeholder="Contoh: KEJUARAAN PANAHAN NASIONAL 2026"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Teks Berjalan (Running Text saat Timer Tidak Aktif)
                </label>
                <textarea
                  rows={3}
                  value={settings.runningText}
                  onChange={(e) =>
                    onUpdateSettings({ runningText: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                />
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-500 mb-2">
                  Template Cepat Info Lomba:
                </div>
                <div className="flex flex-wrap gap-2">
                  {[
                    'SESI OFFICIAL PRACTICE — PEMANAH DIPERSILAKAN MELAKUKAN PENYETELAN ALAT',
                    'BABAK KUALIFIKASI BERLANGSUNG — HARAP MENJAGA KETENANGAN DI AREA GARIS TEMBAK',
                    'BABAK ELIMINASI & FINAL — IKUTI ARAHAN WASIT DAN LAMPU SINYAL WORLD ARCHERY',
                  ].map((tpl) => (
                    <button
                      key={tpl}
                      type="button"
                      onClick={() => onUpdateSettings({ runningText: tpl })}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 text-left cursor-pointer"
                    >
                      {tpl}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'audio' && (
            <div className="space-y-6">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                  Pilih Jenis Suara Peluit / Buzzer
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {buzzerOptions.map((opt) => {
                    const active = settings.buzzerProfile === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          onUpdateSettings({ buzzerProfile: opt.id });
                          audioEngine.unlock();
                          audioEngine.playPattern(
                            1,
                            opt.id,
                            settings.volume,
                            false
                          );
                        }}
                        className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-emerald-500 bg-emerald-500/10'
                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-400'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-sm">{opt.name}</span>
                          {active && (
                            <Check className="w-4 h-4 text-emerald-500" />
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                          {opt.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm font-bold">
                    Volume Master (hingga Maksimal 100%)
                  </label>
                  <span className="font-timer font-bold text-lg text-emerald-600 dark:text-emerald-400">
                    {settings.muted ? 'MUTE' : `${settings.volume}%`}
                  </span>
                </div>
                <div className="flex items-center gap-3">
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
                    className="flex-1 accent-emerald-500 cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({ volume: 100, muted: false })
                    }
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                  >
                    MAX 100%
                  </button>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                <div className="text-sm font-bold mb-2">
                  Uji Coba Pola Peluit World Archery
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {(
                    [
                      [2, '2x Peluit', 'Persiapan (Ke Garis)'],
                      [1, '1x Peluit', 'Mulai Menembak'],
                      [3, '3x Peluit', 'Selesai / Stop'],
                      [5, '5x Peluit', 'Darurat / Emergency'],
                    ] as [1 | 2 | 3 | 5, string, string][]
                  ).map(([count, title, desc]) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() =>
                        onCommand({
                          type: 'TEST_WHISTLE',
                          payload: { whistleCount: count },
                        })
                      }
                      className="p-3 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-left cursor-pointer"
                    >
                      <div className="font-bold text-sm">{title}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {desc}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'shortcut' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
                <div>
                  <div className="text-sm font-bold">
                    Fungsi Tombol Mulai / Stop Utama (Space Bar)
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Pilih apakah menekan Space Bar saat timer berjalan akan menghentikan ke 0 (Stop + Buzzer) atau menjeda (Pause).
                  </div>
                </div>
                <div className="flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({ spaceBarMode: 'start_stop' })
                    }
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      settings.spaceBarMode === 'start_stop'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Mulai & Stop (Ke 0)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({ spaceBarMode: 'start_pause' })
                    }
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      settings.spaceBarMode === 'start_pause'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Mulai & Jeda
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Klik tombol key di sebelah kanan untuk mengganti shortcut keyboard PC Anda.
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ shortcuts: { ...DEFAULT_SHORTCUTS } })
                  }
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Default</span>
                </button>
              </div>

              <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                {shortcutItems.map((item) => {
                  const isListening = listeningAction === item.key;
                  const boundCode =
                    settings.shortcuts?.[item.key] ||
                    DEFAULT_SHORTCUTS[item.key];
                  return (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-4 px-4 py-3 bg-white dark:bg-slate-900/60"
                    >
                      <div>
                        <div className="font-bold text-sm">{item.label}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {item.desc}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setListeningAction(item.key)}
                        className={`min-w-[120px] px-3 py-2 rounded-lg border font-timer font-bold text-xs text-center cursor-pointer transition-colors ${
                          isListening
                            ? 'border-amber-400 bg-amber-500/20 text-amber-500 animate-pulse'
                            : 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:border-emerald-500'
                        }`}
                      >
                        {isListening
                          ? 'Tekan Tombol...'
                          : formatKeyLabel(boundCode)}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm cursor-pointer"
          >
            Selesai & Terapkan
          </button>
        </div>
      </div>
    </div>
  );
}
