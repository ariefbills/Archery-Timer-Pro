import { useEffect, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  Moon,
  SlidersHorizontal,
  Sun,
  Tv,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react';
import { useArcheryRoom } from './hooks/useArcheryRoom';
import { TimerStage } from './components/TimerStage';
import { JudgeControls } from './components/JudgeControls';
import { SettingsModal } from './components/SettingsModal';
import { WirelessDisplayModal } from './components/WirelessDisplayModal';
import { ShootOffModal } from './components/ShootOffModal';
import { MakeUpArrowsModal } from './components/MakeUpArrowsModal';
import { audioEngine } from './lib/audioEngine';
import { DEFAULT_SHORTCUTS, type ClientRole } from './shared/types';

function getInitialRole(): ClientRole {
  if (typeof window === 'undefined') return 'controller';
  const params = new URLSearchParams(window.location.search);
  return params.get('mode') === 'display' ? 'display' : 'controller';
}

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    navigator.maxTouchPoints > 0 ||
    window.innerWidth < 1024
  );
}

export default function App() {
  const [role, setRole] = useState<ClientRole>(getInitialRole);
  const [tvAudioEnabled, setTvAudioEnabled] = useState<boolean>(false);
  const [isDark, setIsDark] = useState<boolean>(true);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(detectTouchDevice);
  const [showFullscreenControls, setShowFullscreenControls] =
    useState<boolean>(detectTouchDevice);
  const [timeFormat, setTimeFormat] = useState<'seconds' | 'mmss'>('seconds');
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [wirelessOpen, setWirelessOpen] = useState<boolean>(false);
  const [shootOffOpen, setShootOffOpen] = useState<boolean>(false);
  const [makeUpOpen, setMakeUpOpen] = useState<boolean>(false);

  useEffect(() => {
    const updateTouch = () => {
      const touch = detectTouchDevice();
      setIsTouchDevice(touch);
      if (touch) {
        setShowFullscreenControls(true);
      }
    };
    window.addEventListener('resize', updateTouch);
    return () => window.removeEventListener('resize', updateTouch);
  }, []);

  const {
    roomCode,
    setRoomCode,
    connectionStatus,
    snapshot,
    updateSettings,
    sendCommand,
  } = useArcheryRoom(role, tvAudioEnabled);

  const isTvMode = role === 'display';
  const hideChrome = isTvMode || isFullscreen;
  const showControlsBar = !isTvMode && (!isFullscreen || showFullscreenControls);

  // Sync HTML dark class
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  // Listen to fullscreen state changes
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fallback visual fullscreen toggle if browser/iframe blocks native Fullscreen API
      setIsFullscreen((prev) => !prev);
    }
  };

  // Configurable PC Keyboard Shortcuts
  useEffect(() => {
    if (isTvMode || settingsOpen || wirelessOpen || shootOffOpen || makeUpOpen)
      return;

    const shortcuts = {
      ...DEFAULT_SHORTCUTS,
      ...(snapshot.settings.shortcuts || {}),
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      const code = e.code;
      const phase = snapshot.timer.phase;
      const isRunning =
        phase === 'prepare' || phase === 'shoot' || phase === 'warning';

      if (code === shortcuts.startStop) {
        e.preventDefault();
        if (phase === 'emergency') return;
        if (snapshot.settings.spaceBarMode === 'start_stop') {
          if (isRunning || phase === 'paused') {
            sendCommand({ type: 'STOP_WITH_BUZZER' });
          } else {
            sendCommand({ type: 'START_END' });
          }
        } else {
          if (isRunning || phase === 'paused') {
            sendCommand({ type: 'PAUSE_RESUME' });
          } else {
            sendCommand({ type: 'START_END' });
          }
        }
      } else if (code === shortcuts.stop) {
        e.preventDefault();
        if (isRunning || phase === 'paused') {
          sendCommand({ type: 'STOP_WITH_BUZZER' });
        }
      } else if (code === shortcuts.pauseResume) {
        e.preventDefault();
        if (isRunning || phase === 'paused') {
          sendCommand({ type: 'PAUSE_RESUME' });
        }
      } else if (code === shortcuts.nextStep) {
        e.preventDefault();
        sendCommand({ type: 'NEXT_STEP' });
      } else if (code === shortcuts.resetTimer) {
        e.preventDefault();
        sendCommand({ type: 'STOP_RESET' });
      } else if (code === shortcuts.resetRound) {
        e.preventDefault();
        sendCommand({ type: 'RESET_ROUND' });
      } else if (code === shortcuts.shootOff) {
        e.preventDefault();
        setShootOffOpen(true);
      } else if (code === shortcuts.buzzer) {
        e.preventDefault();
        sendCommand({ type: 'TEST_WHISTLE', payload: { whistleCount: 1 } });
      } else if (code === shortcuts.makeUp) {
        e.preventDefault();
        setMakeUpOpen(true);
      } else if (code === shortcuts.emergency) {
        e.preventDefault();
        sendCommand({
          type:
            phase === 'emergency' ? 'CLEAR_EMERGENCY' : 'EMERGENCY_STOP',
        });
      } else if (code === shortcuts.fullscreen) {
        e.preventDefault();
        void toggleFullscreen();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isTvMode,
    settingsOpen,
    wirelessOpen,
    shootOffOpen,
    makeUpOpen,
    snapshot.timer.phase,
    snapshot.settings.shortcuts,
    snapshot.settings.spaceBarMode,
    sendCommand,
  ]);

  const handleScoreAdjust = (side: 'A' | 'B', delta: number) => {
    if (side === 'A') {
      updateSettings({ scoreA: Math.max(0, snapshot.settings.scoreA + delta) });
    } else {
      updateSettings({ scoreB: Math.max(0, snapshot.settings.scoreB + delta) });
    }
  };

  return (
    <div className="h-[100dvh] w-screen overflow-hidden flex flex-col bg-slate-100 dark:bg-[#04070C] text-slate-900 dark:text-slate-50 transition-colors relative">
      {/* Top Bar (Controller Mode when not Fullscreen) */}
      {!hideChrome ? (
        <header className="flex items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6 py-2.5 border-b border-slate-200 dark:border-slate-800/90 bg-white/95 dark:bg-slate-950/95 shrink-0">
          {/* Zone 1: Single-line Brand Wordmark */}
          <span className="font-display font-extrabold text-xl sm:text-2xl tracking-wide text-slate-900 dark:text-white whitespace-nowrap shrink-0">
            ArcheryClock Pro
          </span>

          {/* Zone 2: Concise single-line navigation/action links */}
          <nav className="flex items-center gap-3 sm:gap-6 text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300 overflow-x-auto">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer py-1"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>Pengaturan WA</span>
            </button>
            <button
              type="button"
              onClick={() => setWirelessOpen(true)}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer py-1"
            >
              <Wifi
                className={`w-4 h-4 ${
                  connectionStatus === 'connected'
                    ? 'text-emerald-500'
                    : 'text-amber-500'
                }`}
              />
              <span>TV Nirkabel ({snapshot.connectedDisplays})</span>
            </button>
            <button
              type="button"
              onClick={() => setIsDark((prev) => !prev)}
              className="hidden sm:flex hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 items-center gap-1.5 cursor-pointer py-1"
            >
              {isDark ? (
                <>
                  <Sun className="w-4 h-4" />
                  <span>Mode Terang</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4" />
                  <span>Mode Gelap</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              className="flex hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 items-center gap-1.5 cursor-pointer py-1"
            >
              <Maximize2 className="w-4 h-4" />
              <span>Layar Penuh</span>
            </button>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setRole('display')}
              className="px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-bold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
            >
              <Tv className="w-3.5 h-3.5" />
              <span>Mode Layar TV</span>
            </button>
          </div>
        </header>
      ) : (
        /* Discrete Minimal Corner Bar in TV Mode / Fullscreen */
        <div
          className={`flex items-center justify-end gap-2 px-4 sm:px-6 pt-2 shrink-0 transition-opacity ${
            isTouchDevice || showFullscreenControls
              ? 'opacity-95'
              : 'opacity-30 hover:opacity-100'
          }`}
        >
          {isTvMode && (
            <>
              <span className="text-xs font-timer text-slate-400 mr-auto">
                ARENA: {roomCode} ·{' '}
                {connectionStatus === 'connected' ? 'Sinkron' : 'Menghubungkan...'}
              </span>
              <button
                type="button"
                onClick={() => {
                  audioEngine.unlock();
                  setTvAudioEnabled((prev) => !prev);
                }}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  tvAudioEnabled
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-500'
                    : 'border-slate-300 dark:border-slate-700 text-slate-400'
                }`}
              >
                {tvAudioEnabled ? (
                  <>
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Audio TV</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="w-3.5 h-3.5" />
                    <span>Bisu</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setRole('controller')}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 dark:bg-slate-200 text-white dark:text-slate-900 text-xs font-bold cursor-pointer"
              >
                Kontroler
              </button>
            </>
          )}

          {!isTvMode && isFullscreen && (
            <button
              type="button"
              onClick={() => setShowFullscreenControls((prev) => !prev)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
            >
              {showFullscreenControls ? 'Sembunyikan Tombol' : 'Tampilkan Tombol'}
            </button>
          )}

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer flex items-center gap-1.5"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Keluar Penuh</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Layar Penuh</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Main Landscape Timer Stage */}
      <TimerStage
        settings={snapshot.settings}
        timer={snapshot.timer}
        timeFormat={timeFormat}
        isTvMode={isTvMode}
        isFullscreen={isFullscreen}
        onScoreAdjust={handleScoreAdjust}
        onClearEmergency={() => sendCommand({ type: 'CLEAR_EMERGENCY' })}
        onJumpWave={(waveIndex) =>
          sendCommand({ type: 'JUMP_TO_WAVE', payload: { waveIndex } })
        }
        onSelectFirstShooter={(side) =>
          sendCommand({
            type: 'SET_ALTERNATE_FIRST',
            payload: { alternateFirstShooter: side },
          })
        }
        onSwitchAlternateTurn={() =>
          sendCommand({ type: 'SWITCH_ALTERNATE_TURN' })
        }
      />

      {/* Judge Control Dock (Always available on Touch devices in Fullscreen, hidden in TV Display Mode) */}
      {showControlsBar && (
        <JudgeControls
          settings={snapshot.settings}
          timer={snapshot.timer}
          compact={isFullscreen}
          onCommand={sendCommand}
          onUpdateSettings={updateSettings}
          onOpenShootOffModal={() => setShootOffOpen(true)}
          onOpenMakeUpModal={() => setMakeUpOpen(true)}
        />
      )}

      {/* Modals */}
      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={snapshot.settings}
        timeFormat={timeFormat}
        onTimeFormatChange={setTimeFormat}
        onUpdateSettings={updateSettings}
        onCommand={sendCommand}
      />

      <WirelessDisplayModal
        isOpen={wirelessOpen}
        onClose={() => setWirelessOpen(false)}
        roomCode={roomCode}
        onChangeRoomCode={setRoomCode}
        connectionStatus={connectionStatus}
        connectedDisplays={snapshot.connectedDisplays}
        connectedControllers={snapshot.connectedControllers}
        onSwitchToTvMode={() => setRole('display')}
      />

      <ShootOffModal
        isOpen={shootOffOpen}
        onClose={() => setShootOffOpen(false)}
        settings={snapshot.settings}
        onCommand={sendCommand}
      />

      <MakeUpArrowsModal
        isOpen={makeUpOpen}
        onClose={() => setMakeUpOpen(false)}
        settings={snapshot.settings}
        onCommand={sendCommand}
      />
    </div>
  );
}
