import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_SETTINGS,
  type ClientRole,
  type CompetitionSettings,
  type RoomSnapshot,
  type TimerCommand,
  type WsIncomingMessage,
  type WsOutgoingMessage,
} from '../shared/types';
import { audioEngine } from '../lib/audioEngine';

const SETTINGS_STORAGE_KEY = 'archeryclock_pro_settings_v1';
const ROOM_STORAGE_KEY = 'archeryclock_pro_room_v1';

function getInitialRoomCode(): string {
  if (typeof window === 'undefined') return 'ARENA-01';
  const params = new URLSearchParams(window.location.search);
  const urlRoom = params.get('room');
  if (urlRoom) {
    return urlRoom.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '') || 'ARENA-01';
  }
  const saved = window.localStorage.getItem(ROOM_STORAGE_KEY);
  return saved || 'ARENA-01';
}

function loadSavedSettings(): CompetitionSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<CompetitionSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      shortcuts: {
        ...DEFAULT_SETTINGS.shortcuts,
        ...(parsed.shortcuts || {}),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function useArcheryRoom(role: ClientRole, tvAudioEnabled: boolean) {
  const [roomCode, setRoomCodeState] = useState<string>(getInitialRoomCode);
  const [connectionStatus, setConnectionStatus] = useState<
    'connecting' | 'connected' | 'reconnecting'
  >('connecting');
  const [snapshot, setSnapshot] = useState<RoomSnapshot>(() => ({
    roomCode: getInitialRoomCode(),
    settings: loadSavedSettings(),
    timer: {
      phase: 'idle',
      previousPhaseBeforePause: null,
      remainingMs: loadSavedSettings().shootDuration * 1000,
      totalPhaseMs: loadSavedSettings().shootDuration * 1000,
      activeDetail: 'AB',
      nextDetail: 'CD',
      waveIndex: 0,
      totalWaves: 2,
      alternateTurnIndex: 0,
      alternateTotalTurns: 1,
      alternateActiveSide: 'A',
      alternateRemainingMsA: 20000,
      alternateRemainingMsB: 20000,
      alternateArrowsShotA: 0,
      alternateArrowsShotB: 0,
      alternateRotationPhase: 1,
      shootOffActive: false,
      shootOffType: 'individual',
      makeUpActive: false,
      whistleEvent: null,
      updatedAt: Date.now(),
    },
    connectedDisplays: 0,
    connectedControllers: 1,
  }));

  const wsRef = useRef<WebSocket | null>(null);
  const lastWhistleIdRef = useRef<number>(0);
  const hasSyncedInitialSettingsRef = useRef<boolean>(false);
  const roleRef = useRef<ClientRole>(role);
  const tvAudioRef = useRef<boolean>(tvAudioEnabled);
  roleRef.current = role;
  tvAudioRef.current = tvAudioEnabled;

  const sendRaw = useCallback((msg: WsIncomingMessage) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  }, []);

  useEffect(() => {
    let active = true;
    let reconnectTimer: number | undefined;

    function connect() {
      if (!active) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (!active) return;
        setConnectionStatus('connected');
        const joinMsg: WsIncomingMessage = {
          event: 'room:join',
          roomCode,
          role: roleRef.current,
        };
        ws.send(JSON.stringify(joinMsg));

        // If controller has saved settings on initial connect, push them if server is fresh
        if (
          roleRef.current === 'controller' &&
          !hasSyncedInitialSettingsRef.current
        ) {
          hasSyncedInitialSettingsRef.current = true;
          const saved = loadSavedSettings();
          const updateMsg: WsIncomingMessage = {
            event: 'settings:update',
            roomCode,
            settings: saved,
          };
          ws.send(JSON.stringify(updateMsg));
        }
      };

      ws.onmessage = (event) => {
        if (!active) return;
        try {
          const parsed = JSON.parse(event.data) as WsOutgoingMessage;
          if (parsed.event === 'state:sync') {
            const nextSnap = parsed.snapshot;
            setSnapshot(nextSnap);

            // Persist controller settings locally
            if (roleRef.current === 'controller') {
              window.localStorage.setItem(
                SETTINGS_STORAGE_KEY,
                JSON.stringify(nextSnap.settings)
              );
            }

            // Trigger whistle audio idempotently
            const whistle = nextSnap.timer.whistleEvent;
            if (whistle && whistle.id > lastWhistleIdRef.current) {
              const isFresh = Date.now() - whistle.timestamp < 4000;
              lastWhistleIdRef.current = whistle.id;
              const shouldPlayAudio =
                roleRef.current === 'controller' || tvAudioRef.current;
              if (isFresh && shouldPlayAudio) {
                audioEngine.playPattern(
                  whistle.count,
                  nextSnap.settings.buzzerProfile,
                  nextSnap.settings.volume,
                  nextSnap.settings.muted
                );
              }
            } else if (whistle && lastWhistleIdRef.current === 0) {
              lastWhistleIdRef.current = whistle.id;
            }
          }
        } catch {
          // Ignore malformed server payload
        }
      };

      ws.onclose = () => {
        if (!active) return;
        setConnectionStatus('reconnecting');
        reconnectTimer = window.setTimeout(connect, 1200);
      };

      ws.onerror = () => {
        ws.close();
      };
    }

    setConnectionStatus('connecting');
    connect();

    return () => {
      active = false;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [roomCode]);

  // Re-announce role if user toggles between Controller and TV Display mode
  useEffect(() => {
    sendRaw({
      event: 'room:join',
      roomCode,
      role,
    });
  }, [role, roomCode, sendRaw]);

  const savedBeforeSpecialRef = useRef<CompetitionSettings | null>(null);

  // Helper functions for local fallback execution
  const getWaveListLocal = useCallback((settings: CompetitionSettings): string[] => {
    if (settings.roundType === 'makeup') return [settings.makeUpLabel || 'MAKE UP'];
    if (settings.roundType === 'shootoff') return ['SO'];
    if (settings.sequenceMode === 'single' || settings.sequenceMode === 'AB' || settings.sequenceMode === 'ABC') {
      return ['ALL'];
    }
    if (settings.sequenceMode === 'AB-CD') {
      if (settings.roundType === 'practice') return ['AB', 'CD'];
      const isEven = settings.currentEnd > 0 && settings.currentEnd % 2 === 0;
      if (settings.abCdRotate && isEven) return ['CD', 'AB'];
      return ['AB', 'CD'];
    }
    return ['ALL'];
  }, []);

  const advanceProgressionLocal = useCallback((settings: CompetitionSettings): void => {
    if (settings.currentEnd === 0) {
      settings.currentEnd = 1;
      return;
    }
    if (settings.roundType === 'practice') {
      const practiceLimit =
        settings.currentSession <= 1
          ? settings.practiceRounds
          : settings.nextSessionPracticeRounds;
      if (practiceLimit > 0 && settings.currentEnd < practiceLimit) {
        settings.currentEnd += 1;
      } else {
        settings.roundType = 'qualification';
        settings.seriesLabelMode = 'qualification';
        settings.currentEnd = 1;
        settings.totalEnds = settings.qualificationRounds;
      }
      return;
    }
    if (settings.roundType === 'qualification') {
      const qualLimit = settings.qualificationRounds;
      if (qualLimit === 0 || settings.currentEnd < qualLimit) {
        settings.currentEnd += 1;
      } else if (settings.currentSession < settings.totalSessions) {
        settings.currentSession += 1;
        if (settings.nextSessionPracticeRounds > 0) {
          settings.roundType = 'practice';
          settings.seriesLabelMode = 'practice';
          settings.currentEnd = 1;
          settings.totalEnds = settings.nextSessionPracticeRounds;
        } else {
          settings.roundType = 'qualification';
          settings.seriesLabelMode = 'qualification';
          settings.currentEnd = 1;
          settings.totalEnds = settings.qualificationRounds;
        }
      } else {
        settings.currentEnd += 1;
      }
      return;
    }
    settings.currentEnd += 1;
  }, []);

  const getAlternatePoolMsLocal = useCallback((settings: CompetitionSettings, shootOffActive = false): number => {
    if (shootOffActive) return Math.max(5, settings.shootDuration) * 1000;
    if (settings.alternateMode === 'team') return 120 * 1000;
    if (settings.alternateMode === 'mix_team') return 80 * 1000;
    return 20 * 1000;
  }, []);

  const getAlternateTotalTurnsLocal = useCallback((settings: CompetitionSettings, shootOffActive: boolean): number => {
    if (shootOffActive) return 2;
    if (settings.alternateMode === 'team' || settings.alternateMode === 'mix_team') return 4;
    return 6;
  }, []);

  const setRoomCode = useCallback((nextCode: string) => {
    const normalized =
      nextCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12) ||
      'ARENA-01';
    window.localStorage.setItem(ROOM_STORAGE_KEY, normalized);
    lastWhistleIdRef.current = 0;
    setRoomCodeState(normalized);
  }, []);

  const updateSettings = useCallback(
    (partial: Partial<CompetitionSettings>) => {
      setSnapshot((prev) => {
        const merged = { ...prev.settings, ...partial };
        if (roleRef.current === 'controller') {
          window.localStorage.setItem(
            SETTINGS_STORAGE_KEY,
            JSON.stringify(merged)
          );
        }
        const waves = getWaveListLocal(merged);
        const activeDetail = waves[prev.timer.waveIndex] || 'ALL';
        const nextDetail = waves[prev.timer.waveIndex + 1] || '';
        return {
          ...prev,
          settings: merged,
          timer: {
            ...prev.timer,
            activeDetail,
            nextDetail,
            totalWaves: waves.length,
          },
        };
      });
      sendRaw({
        event: 'settings:update',
        roomCode,
        settings: partial,
      });
    },
    [roomCode, sendRaw, getWaveListLocal]
  );

  // Local fallback command handler for offline / Cloudflare Pages / static hosting
  const executeLocalCommand = useCallback(
    (command: TimerCommand) => {
      setSnapshot((prev) => {
        const nextSnap: RoomSnapshot = JSON.parse(JSON.stringify(prev));
        const s = nextSnap.settings;
        const t = nextSnap.timer;
        const waves = getWaveListLocal(s);
        const isAlternate = (s.alternateMode !== 'none' || t.shootOffActive) && !t.makeUpActive;
        const isConnected = wsRef.current && wsRef.current.readyState === WebSocket.OPEN;

        const playWhistleLocal = (count: 1 | 2 | 3 | 5) => {
          if (!isConnected) {
            audioEngine.playPattern(count, s.buzzerProfile, s.volume, s.muted);
          }
        };

        const enterPrepare = (waveIdx: number) => {
          t.waveIndex = waveIdx;
          t.totalWaves = waves.length;

          if (isAlternate) {
            const poolMs = getAlternatePoolMsLocal(s, t.shootOffActive);
            t.alternateRemainingMsA = poolMs;
            t.alternateRemainingMsB = poolMs;
            t.alternateArrowsShotA = 0;
            t.alternateArrowsShotB = 0;
            t.alternateRotationPhase = 1;
            t.alternateTurnIndex = 0;
            t.alternateActiveSide = s.alternateFirstShooter;
            t.alternateTotalTurns = getAlternateTotalTurnsLocal(s, t.shootOffActive);
            t.activeDetail = s.alternateFirstShooter === 'A' ? s.teamAName : s.teamBName;
            t.nextDetail = s.alternateFirstShooter === 'A' ? s.teamBName : s.teamAName;
          } else {
            t.activeDetail = waves[waveIdx] || 'ALL';
            t.nextDetail = waves[waveIdx + 1] || '';
          }

          if (s.prepDuration > 0) {
            t.phase = 'prepare';
            t.previousPhaseBeforePause = null;
            t.remainingMs = s.prepDuration * 1000;
            t.totalPhaseMs = s.prepDuration * 1000;
            t.updatedAt = Date.now();
            playWhistleLocal(2);
          } else {
            enterShoot();
          }
        };

        const enterShoot = () => {
          let shootMs = s.shootDuration * 1000;
          let warningMs = s.warningThreshold * 1000;

          if (isAlternate) {
            if (s.alternateMode === 'team' || s.alternateMode === 'mix_team') {
              shootMs = t.alternateActiveSide === 'A' ? t.alternateRemainingMsA : t.alternateRemainingMsB;
              warningMs = s.warningThreshold * 1000;
            } else {
              shootMs = t.shootOffActive ? Math.max(5, s.shootDuration) * 1000 : 20 * 1000;
              warningMs = t.shootOffActive ? Math.max(0, s.warningThreshold) * 1000 : 5 * 1000;
            }
          }

          t.phase = (warningMs > 0 && shootMs <= warningMs) ? 'warning' : 'shoot';
          t.previousPhaseBeforePause = null;
          t.remainingMs = shootMs;
          t.totalPhaseMs = shootMs;
          t.updatedAt = Date.now();
          playWhistleLocal(1);
        };

        const advanceAlternateTurnLocal = () => {
          const isTeamOrMix = s.alternateMode === 'team' || s.alternateMode === 'mix_team';

          if (!isTeamOrMix) {
            // Individual Alternate
            if (t.alternateActiveSide === 'A') {
              t.alternateArrowsShotA = (t.alternateArrowsShotA || 0) + 1;
            } else {
              t.alternateArrowsShotB = (t.alternateArrowsShotB || 0) + 1;
            }

            const nextTurn = t.alternateTurnIndex + 1;
            if (nextTurn < t.alternateTotalTurns) {
              const nextSide = t.alternateActiveSide === 'A' ? 'B' : 'A';
              t.alternateTurnIndex = nextTurn;
              t.alternateActiveSide = nextSide;
              t.activeDetail = nextSide === 'A' ? s.teamAName : s.teamBName;
              t.nextDetail = nextTurn + 1 < t.alternateTotalTurns ? (nextSide === 'A' ? s.teamBName : s.teamAName) : '';
              enterShoot();
              return;
            }

            t.phase = 'finished';
            t.remainingMs = 0;
            t.updatedAt = Date.now();
            playWhistleLocal(3);
            return;
          }

          // Team / Mix Team Alternate
          const nextTurn = t.alternateTurnIndex + 1;
          const firstSide = s.alternateFirstShooter;
          const secondSide = firstSide === 'A' ? 'B' : 'A';

          if (t.shootOffActive) {
            if (nextTurn < t.alternateTotalTurns) {
              t.alternateTurnIndex = nextTurn;
              t.alternateActiveSide = secondSide;
              t.activeDetail = secondSide === 'A' ? s.teamAName : s.teamBName;
              t.nextDetail = '';
              enterShoot();
              return;
            }
            t.phase = 'finished';
            t.remainingMs = 0;
            t.updatedAt = Date.now();
            playWhistleLocal(3);
            return;
          }

          if (nextTurn === 1) {
            t.alternateTurnIndex = 1;
            t.alternateActiveSide = secondSide;
            t.activeDetail = secondSide === 'A' ? s.teamAName : s.teamBName;
            t.nextDetail = firstSide === 'A' ? s.teamAName : s.teamBName;
            enterShoot();
            return;
          }

          if (nextTurn === 2) {
            t.alternateTurnIndex = 2;
            t.alternateActiveSide = firstSide;
            t.activeDetail = firstSide === 'A' ? s.teamAName : s.teamBName;
            t.nextDetail = secondSide === 'A' ? s.teamAName : s.teamBName;
            enterShoot();
            return;
          }

          if (nextTurn === 3) {
            if (firstSide === 'A') t.alternateRemainingMsA = 0;
            else t.alternateRemainingMsB = 0;

            t.alternateTurnIndex = 3;
            t.alternateActiveSide = secondSide;
            t.activeDetail = secondSide === 'A' ? s.teamAName : s.teamBName;
            t.nextDetail = '';
            enterShoot();
            return;
          }

          if (secondSide === 'A') t.alternateRemainingMsA = 0;
          else t.alternateRemainingMsB = 0;

          t.phase = 'finished';
          t.remainingMs = 0;
          t.updatedAt = Date.now();
          playWhistleLocal(3);
        };

        switch (command.type) {
          case 'START_END': {
            if (t.phase === 'emergency') break;
            if (t.phase === 'finished') {
              if (s.autoAdvanceEnd) advanceProgressionLocal(s);
              enterPrepare(0);
            } else if (t.phase === 'paused' && t.previousPhaseBeforePause) {
              t.phase = t.previousPhaseBeforePause;
              t.previousPhaseBeforePause = null;
              t.updatedAt = Date.now();
            } else {
              enterPrepare(t.waveIndex || 0);
            }
            break;
          }

          case 'SKIP_PREP': {
            if (t.phase === 'prepare') {
              enterShoot();
            }
            break;
          }

          case 'PAUSE_RESUME': {
            if (t.phase === 'emergency') break;
            if (t.phase === 'prepare' || t.phase === 'shoot' || t.phase === 'warning') {
              t.previousPhaseBeforePause = t.phase;
              t.phase = 'paused';
              t.updatedAt = Date.now();
            } else if (t.phase === 'paused' && t.previousPhaseBeforePause) {
              t.phase = t.previousPhaseBeforePause;
              t.previousPhaseBeforePause = null;
              t.updatedAt = Date.now();
            }
            break;
          }

          case 'STOP_WITH_BUZZER': {
            if (t.phase === 'emergency') break;

            if (isAlternate && (t.phase === 'shoot' || t.phase === 'warning')) {
              advanceAlternateTurnLocal();
              break;
            }

            const nextWave = t.waveIndex + 1;
            // Requirement: In AB-CD, if stopped while AB was shooting, immediately start CD preparation!
            if (s.sequenceMode === 'AB-CD' && nextWave < waves.length) {
              enterPrepare(nextWave);
            } else {
              t.phase = 'finished';
              t.previousPhaseBeforePause = null;
              t.remainingMs = 0;
              t.updatedAt = Date.now();
              playWhistleLocal(3);
              if (s.roundType === 'makeup' && savedBeforeSpecialRef.current) {
                Object.assign(s, savedBeforeSpecialRef.current);
                savedBeforeSpecialRef.current = null;
              } else if (s.autoAdvanceEnd) {
                advanceProgressionLocal(s);
                t.phase = 'idle';
                t.remainingMs = s.shootDuration * 1000;
                t.totalPhaseMs = s.shootDuration * 1000;
                t.waveIndex = 0;
                const newWaves = getWaveListLocal(s);
                t.activeDetail = newWaves[0] || 'ALL';
                t.nextDetail = newWaves[1] || '';
              }
            }
            break;
          }

          case 'NEXT_STEP': {
            if (t.phase === 'emergency') break;

            if (isAlternate) {
              if (t.phase === 'prepare') {
                enterShoot();
              } else if (t.phase === 'shoot' || t.phase === 'warning' || t.phase === 'paused') {
                advanceAlternateTurnLocal();
              } else {
                advanceProgressionLocal(s);
                t.phase = 'idle';
                t.remainingMs = s.shootDuration * 1000;
                t.totalPhaseMs = s.shootDuration * 1000;
                t.updatedAt = Date.now();
              }
              break;
            }

            if (t.phase === 'prepare') {
              enterShoot();
            } else if (t.phase === 'shoot' || t.phase === 'warning' || t.phase === 'paused') {
              const nextWave = t.waveIndex + 1;
              if (nextWave < waves.length) {
                enterPrepare(nextWave);
              } else {
                t.phase = 'finished';
                t.remainingMs = 0;
                t.updatedAt = Date.now();
                playWhistleLocal(3);
                if (s.autoAdvanceEnd) {
                  advanceProgressionLocal(s);
                  t.phase = 'idle';
                  t.remainingMs = s.shootDuration * 1000;
                  t.totalPhaseMs = s.shootDuration * 1000;
                  t.waveIndex = 0;
                  const newWaves = getWaveListLocal(s);
                  t.activeDetail = newWaves[0] || 'ALL';
                  t.nextDetail = newWaves[1] || '';
                }
              }
            } else {
              advanceProgressionLocal(s);
              t.phase = 'idle';
              t.remainingMs = s.shootDuration * 1000;
              t.totalPhaseMs = s.shootDuration * 1000;
              t.waveIndex = 0;
              const newWaves = getWaveListLocal(s);
              t.activeDetail = newWaves[0] || 'ALL';
              t.nextDetail = newWaves[1] || '';
              t.updatedAt = Date.now();
            }
            break;
          }

          case 'SWITCH_ALTERNATE_TURN': {
            if (t.phase === 'emergency') break;
            if (t.phase === 'prepare') {
              enterShoot();
            } else if (t.phase === 'shoot' || t.phase === 'warning') {
              advanceAlternateTurnLocal();
            }
            break;
          }

          case 'SET_ALTERNATE_FIRST': {
            const side = command.payload?.alternateFirstShooter === 'B' ? 'B' : 'A';
            s.alternateFirstShooter = side;
            if (t.phase === 'idle' || t.phase === 'finished') {
              t.alternateActiveSide = side;
              t.activeDetail = side === 'A' ? s.teamAName : s.teamBName;
              t.nextDetail = side === 'A' ? s.teamBName : s.teamAName;
              t.updatedAt = Date.now();
            }
            break;
          }

          case 'SET_ALTERNATE_MODE': {
            const mode = command.payload?.alternateMode || 'none';
            s.alternateMode = mode;
            if (mode === 'individual') {
              s.shootDuration = 20;
              s.warningThreshold = 5;
              s.alternateArrowsPerSet = 3;
              s.totalEnds = 5;
            } else if (mode === 'team') {
              s.shootDuration = 120;
              s.warningThreshold = 30;
              s.alternateArrowsPerSet = 6;
              s.totalEnds = 4;
            } else if (mode === 'mix_team') {
              s.shootDuration = 80;
              s.warningThreshold = 20;
              s.alternateArrowsPerSet = 4;
              s.totalEnds = 4;
            }
            s.showScoreboard = mode !== 'none';
            const pool = getAlternatePoolMsLocal(s, false);
            t.phase = 'idle';
            t.remainingMs = mode !== 'none' ? pool : s.shootDuration * 1000;
            t.totalPhaseMs = t.remainingMs;
            t.alternateTurnIndex = 0;
            t.alternateActiveSide = s.alternateFirstShooter;
            t.alternateTotalTurns = mode !== 'none' ? getAlternateTotalTurnsLocal(s, false) : 1;
            t.alternateRemainingMsA = pool;
            t.alternateRemainingMsB = pool;
            t.alternateArrowsShotA = 0;
            t.alternateArrowsShotB = 0;
            t.updatedAt = Date.now();
            break;
          }

          case 'STOP_RESET': {
            const pool = getAlternatePoolMsLocal(s, t.shootOffActive);
            t.phase = 'idle';
            t.previousPhaseBeforePause = null;
            t.waveIndex = 0;
            t.alternateTurnIndex = 0;
            t.alternateActiveSide = s.alternateFirstShooter;
            t.alternateTotalTurns = isAlternate ? getAlternateTotalTurnsLocal(s, t.shootOffActive) : 1;
            t.alternateRemainingMsA = pool;
            t.alternateRemainingMsB = pool;
            t.alternateArrowsShotA = 0;
            t.alternateArrowsShotB = 0;
            t.remainingMs = isAlternate ? pool : s.shootDuration * 1000;
            t.totalPhaseMs = t.remainingMs;
            t.activeDetail = isAlternate ? (s.alternateFirstShooter === 'A' ? s.teamAName : s.teamBName) : (waves[0] || 'ALL');
            t.nextDetail = isAlternate ? (s.alternateFirstShooter === 'A' ? s.teamBName : s.teamAName) : (waves[1] || '');
            t.updatedAt = Date.now();
            break;
          }

          case 'RESET_ROUND': {
            s.currentEnd = 0;
            t.phase = 'idle';
            t.previousPhaseBeforePause = null;
            t.waveIndex = 0;
            t.remainingMs = s.shootDuration * 1000;
            t.totalPhaseMs = s.shootDuration * 1000;
            t.activeDetail = waves[0] || 'ALL';
            t.nextDetail = waves[1] || '';
            t.updatedAt = Date.now();
            break;
          }

          case 'NEXT_END': {
            advanceProgressionLocal(s);
            t.phase = 'idle';
            t.waveIndex = 0;
            t.remainingMs = s.shootDuration * 1000;
            t.totalPhaseMs = s.shootDuration * 1000;
            const newWaves = getWaveListLocal(s);
            t.activeDetail = newWaves[0] || 'ALL';
            t.nextDetail = newWaves[1] || '';
            t.updatedAt = Date.now();
            break;
          }

          case 'PREV_END': {
            s.currentEnd = Math.max(0, s.currentEnd - 1);
            t.phase = 'idle';
            t.waveIndex = 0;
            t.remainingMs = s.shootDuration * 1000;
            t.totalPhaseMs = s.shootDuration * 1000;
            const newWaves = getWaveListLocal(s);
            t.activeDetail = newWaves[0] || 'ALL';
            t.nextDetail = newWaves[1] || '';
            t.updatedAt = Date.now();
            break;
          }

          case 'NEXT_SESSION': {
            s.currentSession = Math.min(s.totalSessions, s.currentSession + 1);
            t.phase = 'idle';
            t.waveIndex = 0;
            t.remainingMs = s.shootDuration * 1000;
            t.totalPhaseMs = s.shootDuration * 1000;
            t.updatedAt = Date.now();
            break;
          }

          case 'PREV_SESSION': {
            s.currentSession = Math.max(1, s.currentSession - 1);
            t.phase = 'idle';
            t.waveIndex = 0;
            t.remainingMs = s.shootDuration * 1000;
            t.totalPhaseMs = s.shootDuration * 1000;
            t.updatedAt = Date.now();
            break;
          }

          case 'JUMP_TO_WAVE': {
            const wIdx = Math.max(0, Math.min(command.payload?.waveIndex ?? 0, waves.length - 1));
            enterPrepare(wIdx);
            break;
          }

          case 'SWITCH_ROUND_TYPE': {
            if (command.payload?.roundType) {
              s.roundType = command.payload.roundType;
              t.phase = 'idle';
              t.waveIndex = 0;
              t.remainingMs = s.shootDuration * 1000;
              t.totalPhaseMs = s.shootDuration * 1000;
              const newWaves = getWaveListLocal(s);
              t.activeDetail = newWaves[0] || 'ALL';
              t.nextDetail = newWaves[1] || '';
              t.updatedAt = Date.now();
            }
            break;
          }

          case 'TRIGGER_SHOOT_OFF': {
            if (!savedBeforeSpecialRef.current) {
              savedBeforeSpecialRef.current = JSON.parse(JSON.stringify(s));
            }
            s.roundType = 'shootoff';
            t.shootOffActive = true;
            t.shootOffType = command.payload?.shootOffType || 'individual';
            s.prepDuration = command.payload?.prepSeconds ?? 10;
            s.shootDuration = command.payload?.shootSeconds ?? 20;
            s.warningThreshold = 5;
            t.phase = 'idle';
            t.waveIndex = 0;
            t.remainingMs = s.shootDuration * 1000;
            t.totalPhaseMs = s.shootDuration * 1000;
            t.activeDetail = 'SO';
            t.nextDetail = '';
            t.updatedAt = Date.now();
            break;
          }

          case 'TRIGGER_MAKE_UP': {
            if (!savedBeforeSpecialRef.current) {
              savedBeforeSpecialRef.current = JSON.parse(JSON.stringify(s));
            }
            s.roundType = 'makeup';
            t.makeUpActive = true;
            s.makeUpArrowsCount = command.payload?.makeUpArrows ?? 1;
            s.makeUpSecPerArrow = command.payload?.makeUpSecPerArrow ?? 40;
            s.shootDuration = command.payload?.makeUpTotalSeconds ?? 40;
            s.prepDuration = command.payload?.makeUpPrepSeconds ?? 10;
            s.warningThreshold = 10;
            s.makeUpLabel = command.payload?.makeUpLabel || `MAKE UP (${s.makeUpArrowsCount} PANAH)`;
            t.phase = 'idle';
            t.waveIndex = 0;
            t.remainingMs = s.shootDuration * 1000;
            t.totalPhaseMs = s.shootDuration * 1000;
            t.activeDetail = s.makeUpLabel;
            t.nextDetail = '';
            t.updatedAt = Date.now();
            break;
          }

          case 'EXIT_MAKE_UP': {
            if (savedBeforeSpecialRef.current) {
              Object.assign(s, savedBeforeSpecialRef.current);
              savedBeforeSpecialRef.current = null;
            } else {
              s.roundType = 'qualification';
            }
            t.makeUpActive = false;
            t.phase = 'idle';
            t.waveIndex = 0;
            t.remainingMs = s.shootDuration * 1000;
            t.totalPhaseMs = s.shootDuration * 1000;
            const newWaves = getWaveListLocal(s);
            t.activeDetail = newWaves[0] || 'ALL';
            t.nextDetail = newWaves[1] || '';
            t.updatedAt = Date.now();
            break;
          }

          case 'EMERGENCY_STOP': {
            t.phase = 'emergency';
            t.previousPhaseBeforePause = null;
            t.updatedAt = Date.now();
            playWhistleLocal(5);
            break;
          }

          case 'CLEAR_EMERGENCY': {
            t.phase = 'idle';
            t.previousPhaseBeforePause = null;
            t.remainingMs = s.shootDuration * 1000;
            t.totalPhaseMs = s.shootDuration * 1000;
            t.updatedAt = Date.now();
            break;
          }

          case 'TEST_WHISTLE': {
            const count = command.payload?.whistleCount || 1;
            playWhistleLocal(count);
            break;
          }
        }

        if (roleRef.current === 'controller') {
          window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(s));
        }

        return nextSnap;
      });
    },
    [getWaveListLocal, advanceProgressionLocal]
  );

  // Local ticker for offline / static host mode when disconnected from Node WS server
  useEffect(() => {
    if (connectionStatus === 'connected') return;

    const interval = window.setInterval(() => {
      setSnapshot((prev) => {
        const p = prev.timer.phase;
        if (p !== 'prepare' && p !== 'shoot' && p !== 'warning') return prev;

        const nextSnap: RoomSnapshot = JSON.parse(JSON.stringify(prev));
        const s = nextSnap.settings;
        const t = nextSnap.timer;
        const nextRem = Math.max(0, t.remainingMs - 100);
        t.remainingMs = nextRem;
        t.updatedAt = Date.now();

        const isAlternate = (s.alternateMode !== 'none' || t.shootOffActive) && !t.makeUpActive;
        const isTeamOrMix = isAlternate && (s.alternateMode === 'team' || s.alternateMode === 'mix_team');

        if (isTeamOrMix && (p === 'shoot' || p === 'warning')) {
          if (t.alternateActiveSide === 'A') {
            t.alternateRemainingMsA = nextRem;
          } else {
            t.alternateRemainingMsB = nextRem;
          }
        }

        if (nextRem <= 0) {
          if (p === 'prepare') {
            let shootMs = s.shootDuration * 1000;
            if (isAlternate) {
              shootMs = isTeamOrMix
                ? (t.alternateActiveSide === 'A' ? t.alternateRemainingMsA : t.alternateRemainingMsB)
                : 20 * 1000;
            }
            t.phase = (s.warningThreshold > 0 && shootMs <= s.warningThreshold * 1000) ? 'warning' : 'shoot';
            t.remainingMs = shootMs;
            t.totalPhaseMs = shootMs;
            audioEngine.playPattern(1, s.buzzerProfile, s.volume, s.muted);
          } else if (isAlternate) {
            setTimeout(() => {
              executeLocalCommand({ type: 'SWITCH_ALTERNATE_TURN' });
            }, 0);
          } else {
            // Wave or round complete
            const waves = getWaveListLocal(s);
            const nextWave = t.waveIndex + 1;
            if (nextWave < waves.length) {
              t.waveIndex = nextWave;
              t.activeDetail = waves[nextWave] || 'ALL';
              t.nextDetail = waves[nextWave + 1] || '';
              if (s.prepDuration > 0) {
                t.phase = 'prepare';
                t.remainingMs = s.prepDuration * 1000;
                t.totalPhaseMs = s.prepDuration * 1000;
                audioEngine.playPattern(2, s.buzzerProfile, s.volume, s.muted);
              } else {
                const shootMs = s.shootDuration * 1000;
                t.phase = (s.warningThreshold > 0 && s.shootDuration <= s.warningThreshold) ? 'warning' : 'shoot';
                t.remainingMs = shootMs;
                t.totalPhaseMs = shootMs;
                audioEngine.playPattern(1, s.buzzerProfile, s.volume, s.muted);
              }
            } else {
              t.phase = 'finished';
              t.remainingMs = 0;
              audioEngine.playPattern(3, s.buzzerProfile, s.volume, s.muted);
              if (s.roundType === 'makeup' && savedBeforeSpecialRef.current) {
                setTimeout(() => {
                  executeLocalCommand({ type: 'EXIT_MAKE_UP' });
                }, 2500);
              } else if (s.autoAdvanceEnd) {
                advanceProgressionLocal(s);
                t.phase = 'idle';
                t.waveIndex = 0;
                t.remainingMs = s.shootDuration * 1000;
                t.totalPhaseMs = s.shootDuration * 1000;
                const newWaves = getWaveListLocal(s);
                t.activeDetail = newWaves[0] || 'ALL';
                t.nextDetail = newWaves[1] || '';
              }
            }
          }
        } else if (p === 'shoot' && s.warningThreshold > 0 && nextRem <= s.warningThreshold * 1000) {
          t.phase = 'warning';
        }

        return nextSnap;
      });
    }, 100);

    return () => window.clearInterval(interval);
  }, [connectionStatus, getWaveListLocal, advanceProgressionLocal, executeLocalCommand]);

  const sendCommand = useCallback(
    (command: TimerCommand) => {
      audioEngine.unlock();
      // Execute command locally so buttons respond instantly (even if offline or on static host like Cloudflare)
      executeLocalCommand(command);
      sendRaw({
        event: 'timer:command',
        roomCode,
        command,
      });
    },
    [roomCode, sendRaw, executeLocalCommand]
  );

  return {
    roomCode,
    setRoomCode,
    connectionStatus,
    snapshot,
    updateSettings,
    sendCommand,
  };
}
