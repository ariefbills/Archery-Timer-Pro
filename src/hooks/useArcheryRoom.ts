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
        return { ...prev, settings: merged };
      });
      sendRaw({
        event: 'settings:update',
        roomCode,
        settings: partial,
      });
    },
    [roomCode, sendRaw]
  );

  const sendCommand = useCallback(
    (command: TimerCommand) => {
      audioEngine.unlock();
      sendRaw({
        event: 'timer:command',
        roomCode,
        command,
      });
    },
    [roomCode, sendRaw]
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
