import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import type {
  ClientRole,
  CompetitionSettings,
  RoomSnapshot,
  TimerCommand,
  TimerPhase,
  TimerState,
  WsIncomingMessage,
  WsOutgoingMessage,
} from './src/shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_SERVER_SETTINGS: CompetitionSettings = {
  presetId: 'wa-qual-180',
  competitionTitle: 'KEJUARAAN PANAHAN TERBUKA 2026',
  runningText:
    'SELAMAT DATANG DI KEJUARAAN PANAHAN TERBUKA 2026 • STANDAR WAKTU WORLD ARCHERY • MOHON TENANG SAAT LAMPU HIJAU MENYALA',
  roundType: 'practice',
  seriesLabelMode: 'practice',
  currentSession: 1,
  totalSessions: 2,
  practiceRounds: 2,
  qualificationRounds: 6,
  nextSessionPracticeRounds: 1,
  currentEnd: 1,
  totalEnds: 6,
  sequenceMode: 'AB-CD',
  alternateMode: 'none',
  alternateFirstShooter: 'A',
  alternateArrowsPerSet: 3,
  prepDuration: 10,
  shootDuration: 180,
  warningThreshold: 30,
  shootOffIndPrepDuration: 10,
  shootOffIndShootDuration: 20,
  shootOffTeamPrepDuration: 10,
  shootOffTeamShootDuration: 60,
  makeUpArrowsCount: 1,
  makeUpSecPerArrow: 40,
  makeUpLabel: 'MAKE UP ARROWS',
  autoNextWave: true,
  autoAdvanceEnd: true,
  abCdRotate: true,
  buzzerProfile: 'whistle',
  volume: 100,
  muted: false,
  teamAName: 'PEMANAH A',
  teamBName: 'PEMANAH B',
  scoreA: 0,
  scoreB: 0,
  showScoreboard: false,
  spaceBarMode: 'start_stop',
  shortcuts: {
    startStop: 'Space',
    stop: 'KeyX',
    pauseResume: 'KeyP',
    nextStep: 'KeyN',
    resetTimer: 'KeyR',
    resetRound: 'KeyO',
    shootOff: 'KeyS',
    buzzer: 'KeyB',
    makeUp: 'KeyM',
    emergency: 'KeyE',
    fullscreen: 'KeyF',
  },
};

interface ClientConnection {
  ws: WebSocket;
  roomCode: string;
  role: ClientRole;
}

interface RoomSession {
  roomCode: string;
  settings: CompetitionSettings;
  savedBeforeSpecialMode: CompetitionSettings | null;
  makeUpAutoReturnAt: number | null;
  timer: TimerState;
  phaseStartedAt: number;
  phaseInitialRemainingMs: number;
  whistleSeq: number;
  clients: Set<ClientConnection>;
}

const rooms = new Map<string, RoomSession>();

function normalizeRoomCode(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  return cleaned.slice(0, 12) || 'ARENA-01';
}

function getWaveList(settings: CompetitionSettings): string[] {
  if (settings.roundType === 'makeup') {
    return [settings.makeUpLabel || 'MAKE UP'];
  }
  if (settings.alternateMode !== 'none' || settings.roundType === 'shootoff') {
    return ['ALT'];
  }
  switch (settings.sequenceMode) {
    case 'single':
      return ['ALL'];
    case 'AB':
      return ['A', 'B'];
    case 'ABC':
      return ['A', 'B', 'C'];
    case 'AB-CD': {
      // Practice always starts with AB first (no rotation during practice)
      if (settings.roundType === 'practice') {
        return ['AB', 'CD'];
      }
      const isEvenEnd = settings.currentEnd > 0 && settings.currentEnd % 2 === 0;
      if (settings.abCdRotate && isEvenEnd) {
        return ['CD', 'AB'];
      }
      return ['AB', 'CD'];
    }
    default:
      return ['ALL'];
  }
}

function getActiveAlternateLabel(
  settings: CompetitionSettings,
  side: 'A' | 'B'
): string {
  return side === 'A'
    ? settings.teamAName || 'PEMANAH A'
    : settings.teamBName || 'PEMANAH B';
}

function getAlternatePoolMs(
  settings: CompetitionSettings,
  shootOffActive = false
): number {
  if (shootOffActive) return Math.max(5, settings.shootDuration) * 1000;
  if (settings.alternateMode === 'team') return 120 * 1000;
  if (settings.alternateMode === 'mix_team') return 80 * 1000;
  return 20 * 1000;
}

function getAlternateTotalTurns(
  settings: CompetitionSettings,
  shootOffActive: boolean
): number {
  if (shootOffActive) {
    return 2;
  }
  if (settings.alternateMode === 'team' || settings.alternateMode === 'mix_team') {
    return 4; // 2 termin per tim (A1, B1, A2, B2)
  }
  return 6; // 3 panah bergantian (total 6 turn) untuk individual
}

function advanceRoundProgression(settings: CompetitionSettings): void {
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
      // Practice finished -> immediately start Qualification Round 1 (AB-CD rotation begins)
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
}

function createInitialTimerState(settings: CompetitionSettings): TimerState {
  const waves = getWaveList(settings);
  const isAlternate = settings.alternateMode !== 'none';
  const totalTurns = isAlternate
    ? getAlternateTotalTurns(settings, false)
    : 1;
  const activeDetail = isAlternate
    ? getActiveAlternateLabel(settings, settings.alternateFirstShooter)
    : waves[0];
  const nextDetail = isAlternate
    ? getActiveAlternateLabel(
        settings,
        settings.alternateFirstShooter === 'A' ? 'B' : 'A'
      )
    : waves[1] || '';

  const poolMs = getAlternatePoolMs(settings, settings.roundType === 'shootoff');
  const initialDurationMs = isAlternate
    ? poolMs
    : settings.shootDuration * 1000;

  return {
    phase: 'idle',
    previousPhaseBeforePause: null,
    remainingMs: initialDurationMs,
    totalPhaseMs: initialDurationMs,
    activeDetail,
    nextDetail,
    waveIndex: 0,
    totalWaves: waves.length,
    alternateTurnIndex: 0,
    alternateTotalTurns: totalTurns,
    alternateActiveSide: settings.alternateFirstShooter,
    alternateRemainingMsA: poolMs,
    alternateRemainingMsB: poolMs,
    alternateArrowsShotA: 0,
    alternateArrowsShotB: 0,
    alternateRotationPhase: 1,
    shootOffActive: settings.roundType === 'shootoff',
    shootOffType: 'individual',
    makeUpActive: settings.roundType === 'makeup',
    whistleEvent: null,
    updatedAt: Date.now(),
  };
}

function getOrCreateRoom(roomCode: string): RoomSession {
  const code = normalizeRoomCode(roomCode);
  let room = rooms.get(code);
  if (!room) {
    const settings: CompetitionSettings = { ...DEFAULT_SERVER_SETTINGS };
    room = {
      roomCode: code,
      settings,
      savedBeforeSpecialMode: null,
      makeUpAutoReturnAt: null,
      timer: createInitialTimerState(settings),
      phaseStartedAt: 0,
      phaseInitialRemainingMs: settings.shootDuration * 1000,
      whistleSeq: 0,
      clients: new Set(),
    };
    rooms.set(code, room);
  }
  return room;
}

function saveBaseSettingsIfNeeded(room: RoomSession): void {
  if (
    room.settings.roundType !== 'makeup' &&
    room.settings.roundType !== 'shootoff'
  ) {
    room.savedBeforeSpecialMode = {
      ...room.settings,
      shortcuts: { ...room.settings.shortcuts },
    };
  }
}

function restoreFromMakeUp(room: RoomSession): void {
  room.makeUpAutoReturnAt = null;
  if (room.savedBeforeSpecialMode) {
    room.settings = {
      ...room.savedBeforeSpecialMode,
      shortcuts: { ...room.savedBeforeSpecialMode.shortcuts },
    };
    room.savedBeforeSpecialMode = null;
  } else {
    room.settings.roundType = 'qualification';
    room.settings.seriesLabelMode = 'qualification';
  }
  room.timer.makeUpActive = false;
  room.timer.shootOffActive = false;
  resetTimerToIdle(room);
}

function buildSnapshot(room: RoomSession): RoomSnapshot {
  let connectedDisplays = 0;
  let connectedControllers = 0;
  for (const client of room.clients) {
    if (client.ws.readyState === WebSocket.OPEN) {
      if (client.role === 'display') {
        connectedDisplays += 1;
      } else {
        connectedControllers += 1;
      }
    }
  }
  return {
    roomCode: room.roomCode,
    settings: room.settings,
    timer: room.timer,
    connectedDisplays,
    connectedControllers,
  };
}

function broadcastRoom(room: RoomSession): void {
  const message: WsOutgoingMessage = {
    event: 'state:sync',
    snapshot: buildSnapshot(room),
  };
  const payload = JSON.stringify(message);
  for (const client of room.clients) {
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(payload);
    }
  }
}

function emitWhistle(
  room: RoomSession,
  count: 1 | 2 | 3 | 5,
  reason: string
): void {
  room.whistleSeq += 1;
  room.timer.whistleEvent = {
    id: room.whistleSeq,
    count,
    reason,
    timestamp: Date.now(),
  };
}

function enterPreparePhase(
  room: RoomSession,
  waveIndex: number,
  reason: string
): void {
  const now = Date.now();
  const waves = getWaveList(room.settings);
  const isAlternate =
    (room.settings.alternateMode !== 'none' || room.timer.shootOffActive) &&
    !room.timer.makeUpActive;
  const side = room.settings.alternateFirstShooter;

  room.timer.waveIndex = waveIndex;
  room.timer.totalWaves = waves.length;
  room.timer.alternateTurnIndex = 0;
  room.timer.alternateActiveSide = side;
  room.timer.alternateTotalTurns = isAlternate
    ? getAlternateTotalTurns(room.settings, room.timer.shootOffActive)
    : 1;

  if (isAlternate) {
    const poolMs = getAlternatePoolMs(room.settings, room.timer.shootOffActive);
    room.timer.alternateRemainingMsA = poolMs;
    room.timer.alternateRemainingMsB = poolMs;
    room.timer.alternateArrowsShotA = 0;
    room.timer.alternateArrowsShotB = 0;
    room.timer.alternateRotationPhase = 1;
  }

  room.timer.activeDetail = isAlternate
    ? getActiveAlternateLabel(room.settings, side)
    : waves[waveIndex] || 'ALL';
  room.timer.nextDetail = isAlternate
    ? getActiveAlternateLabel(room.settings, side === 'A' ? 'B' : 'A')
    : waves[waveIndex + 1] || '';

  if (room.settings.prepDuration > 0) {
    const prepMs = room.settings.prepDuration * 1000;
    room.timer.phase = 'prepare';
    room.timer.previousPhaseBeforePause = null;
    room.timer.remainingMs = prepMs;
    room.timer.totalPhaseMs = prepMs;
    room.phaseStartedAt = now;
    room.phaseInitialRemainingMs = prepMs;
    emitWhistle(room, 2, reason);
  } else {
    enterShootPhase(room, true);
  }
  room.timer.updatedAt = now;
}

function enterShootPhase(room: RoomSession, withWhistle: boolean): void {
  const now = Date.now();
  const isAlternate =
    (room.settings.alternateMode !== 'none' || room.timer.shootOffActive) &&
    !room.timer.makeUpActive;

  let shootMs = Math.max(1, room.settings.shootDuration) * 1000;
  let warningMs = Math.max(0, room.settings.warningThreshold) * 1000;

  if (isAlternate) {
    if (
      room.settings.alternateMode === 'team' ||
      room.settings.alternateMode === 'mix_team'
    ) {
      shootMs =
        room.timer.alternateActiveSide === 'A'
          ? Math.max(0, room.timer.alternateRemainingMsA)
          : Math.max(0, room.timer.alternateRemainingMsB);
      warningMs = room.settings.warningThreshold * 1000;
    } else {
      // Individual alternate / Shoot-Off Individu: 20 detik per panah (atau durasi shootoff)
      shootMs = room.timer.shootOffActive
        ? Math.max(5, room.settings.shootDuration) * 1000
        : 20 * 1000;
      warningMs = room.timer.shootOffActive
        ? Math.max(0, room.settings.warningThreshold) * 1000
        : 5 * 1000;
    }
  }

  const initialPhase: TimerPhase =
    warningMs > 0 && shootMs <= warningMs ? 'warning' : 'shoot';

  room.timer.phase = initialPhase;
  room.timer.previousPhaseBeforePause = null;
  room.timer.remainingMs = shootMs;
  room.timer.totalPhaseMs = shootMs;
  room.phaseStartedAt = now;
  room.phaseInitialRemainingMs = shootMs;
  if (withWhistle) {
    emitWhistle(room, 1, 'Mulai Tembak');
  }
  room.timer.updatedAt = now;
}

function advanceAlternateTurn(room: RoomSession): void {
  const now = Date.now();
  const s = room.settings;
  const t = room.timer;
  const isTeamOrMix =
    s.alternateMode === 'team' || s.alternateMode === 'mix_team';

  if (!isTeamOrMix) {
    // Individual Alternate (3 anak panah masing-masing, bergantian A & B)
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
      t.activeDetail = getActiveAlternateLabel(s, nextSide);
      t.nextDetail =
        nextTurn + 1 < t.alternateTotalTurns
          ? getActiveAlternateLabel(s, nextSide === 'A' ? 'B' : 'A')
          : '';
      enterShootPhase(room, true);
      return;
    }

    // Seluruh panah selesai (6 tembakan total)
    t.phase = 'finished';
    t.remainingMs = 0;
    t.updatedAt = now;
    emitWhistle(room, 3, 'Set Selesai');
    return;
  }

  // BEREGU (120d pool) & MIX TEAM (80d pool)
  // Simpan sisa waktu tim yang baru selesai menembak
  const elapsed = Math.max(0, now - room.phaseStartedAt);
  if (t.alternateActiveSide === 'A') {
    t.alternateRemainingMsA = Math.max(
      0,
      (room.phaseInitialRemainingMs || t.alternateRemainingMsA) - elapsed
    );
  } else {
    t.alternateRemainingMsB = Math.max(
      0,
      (room.phaseInitialRemainingMs || t.alternateRemainingMsB) - elapsed
    );
  }

  const nextTurn = t.alternateTurnIndex + 1;
  const firstSide = s.alternateFirstShooter;
  const secondSide = firstSide === 'A' ? 'B' : 'A';

  if (t.shootOffActive) {
    // Team Shoot-Off: 1 turn per team
    if (nextTurn < t.alternateTotalTurns) {
      t.alternateTurnIndex = nextTurn;
      t.alternateActiveSide = secondSide;
      t.activeDetail = getActiveAlternateLabel(s, secondSide);
      t.nextDetail = '';
      enterShootPhase(room, true);
      return;
    }
    t.phase = 'finished';
    t.remainingMs = 0;
    t.updatedAt = now;
    emitWhistle(room, 3, 'Shoot-Off Selesai');
    return;
  }

  if (nextTurn === 1) {
    // Termin 1: Tim 1 selesai -> PAUSE waktu Tim 1, pindah ke Tim 2
    t.alternateTurnIndex = 1;
    t.alternateActiveSide = secondSide;
    t.activeDetail = getActiveAlternateLabel(s, secondSide);
    t.nextDetail = getActiveAlternateLabel(s, firstSide);
    enterShootPhase(room, true);
    return;
  }

  if (nextTurn === 2) {
    // Termin 1: Tim 2 selesai -> PAUSE waktu Tim 2, pindah kembali ke Tim 1 (Termin 2)
    t.alternateTurnIndex = 2;
    t.alternateActiveSide = firstSide;
    t.activeDetail = getActiveAlternateLabel(s, firstSide);
    t.nextDetail = getActiveAlternateLabel(s, secondSide);
    enterShootPhase(room, true);
    return;
  }

  if (nextTurn === 3) {
    // Termin 2: Tim 1 selesai -> waktu Tim 1 jadi 0, pindah ke Tim 2 untuk termin terakhir
    if (firstSide === 'A') t.alternateRemainingMsA = 0;
    else t.alternateRemainingMsB = 0;

    t.alternateTurnIndex = 3;
    t.alternateActiveSide = secondSide;
    t.activeDetail = getActiveAlternateLabel(s, secondSide);
    t.nextDetail = '';
    enterShootPhase(room, true);
    return;
  }

  // nextTurn >= 4: Kedua tim sudah selesai 2 termin tembakan
  if (secondSide === 'A') t.alternateRemainingMsA = 0;
  else t.alternateRemainingMsB = 0;

  t.phase = 'finished';
  t.remainingMs = 0;
  t.updatedAt = now;
  emitWhistle(room, 3, 'Set Selesai');
}

function completeWaveOrTurn(room: RoomSession): void {
  const now = Date.now();
  const isAlternate =
    (room.settings.alternateMode !== 'none' || room.timer.shootOffActive) &&
    !room.timer.makeUpActive;

  if (isAlternate) {
    advanceAlternateTurn(room);
    return;
  }

  const waves = getWaveList(room.settings);
  const nextWave = room.timer.waveIndex + 1;
  if (nextWave < waves.length) {
    if (room.settings.autoNextWave) {
      enterPreparePhase(
        room,
        nextWave,
        `Gelombang ${waves[nextWave]} Bersiap`
      );
      return;
    } else {
      room.timer.phase = 'idle';
      room.timer.waveIndex = nextWave;
      room.timer.activeDetail = waves[nextWave];
      room.timer.nextDetail = waves[nextWave + 1] || '';
      room.timer.remainingMs = room.settings.shootDuration * 1000;
      room.timer.totalPhaseMs = room.settings.shootDuration * 1000;
      room.timer.updatedAt = now;
      emitWhistle(room, 2, `Gelombang ${waves[nextWave]} Bersiap`);
      return;
    }
  }

  room.timer.phase = 'finished';
  room.timer.remainingMs = 0;
  room.timer.updatedAt = now;
  if (room.settings.roundType === 'makeup' && room.savedBeforeSpecialMode) {
    room.makeUpAutoReturnAt = now + 2500;
  }
  emitWhistle(room, 3, 'Akhir Round — Cabut Anak Panah');
}

function resetTimerToIdle(room: RoomSession): void {
  const waves = getWaveList(room.settings);
  const isAlternate =
    (room.settings.alternateMode !== 'none' || room.timer.shootOffActive) &&
    !room.timer.makeUpActive;
  const side = room.settings.alternateFirstShooter;
  const poolMs = getAlternatePoolMs(room.settings, room.timer.shootOffActive);

  room.timer.phase = 'idle';
  room.timer.previousPhaseBeforePause = null;
  room.timer.waveIndex = 0;
  room.timer.totalWaves = waves.length;
  room.timer.alternateTurnIndex = 0;
  room.timer.alternateTotalTurns = isAlternate
    ? getAlternateTotalTurns(room.settings, room.timer.shootOffActive)
    : 1;
  room.timer.alternateActiveSide = side;
  room.timer.alternateRemainingMsA = poolMs;
  room.timer.alternateRemainingMsB = poolMs;
  room.timer.alternateArrowsShotA = 0;
  room.timer.alternateArrowsShotB = 0;
  room.timer.alternateRotationPhase = 1;

  room.timer.activeDetail = isAlternate
    ? getActiveAlternateLabel(room.settings, side)
    : waves[0] || 'ALL';
  room.timer.nextDetail = isAlternate
    ? getActiveAlternateLabel(room.settings, side === 'A' ? 'B' : 'A')
    : waves[1] || '';

  const initialMs = isAlternate
    ? poolMs
    : room.settings.shootDuration * 1000;

  room.timer.remainingMs = initialMs;
  room.timer.totalPhaseMs = initialMs;
  room.timer.updatedAt = Date.now();
}

function handleCommand(room: RoomSession, cmd: TimerCommand): void {
  const now = Date.now();

  switch (cmd.type) {
    case 'EMERGENCY_STOP': {
      room.timer.phase = 'emergency';
      room.timer.previousPhaseBeforePause = null;
      room.timer.updatedAt = now;
      emitWhistle(room, 5, 'DARURAT / EMERGENCY STOP');
      break;
    }

    case 'CLEAR_EMERGENCY': {
      if (room.timer.phase === 'emergency') {
        resetTimerToIdle(room);
      }
      break;
    }

    case 'STOP_WITH_BUZZER': {
      if (room.timer.phase === 'emergency') return;
      const isAlternate =
        (room.settings.alternateMode !== 'none' || room.timer.shootOffActive) &&
        !room.timer.makeUpActive;

      // Jika sedang Alternate Shoot dan pemanah/tim sedang menembak, tombol STOP memindahkan giliran ke pemanah/tim berikutnya
      if (
        isAlternate &&
        (room.timer.phase === 'shoot' || room.timer.phase === 'warning')
      ) {
        advanceAlternateTurn(room);
        break;
      }

      if (!isAlternate) {
        const waves = getWaveList(room.settings);
        const nextWave = room.timer.waveIndex + 1;
        if (nextWave < waves.length) {
          // AB is done early -> trigger preparation for CD
          enterPreparePhase(
            room,
            nextWave,
            `Gelombang ${waves[nextWave]} Bersiap`
          );
          room.timer.updatedAt = now;
          broadcastRoom(room);
          break;
        }
      }

      room.timer.phase = 'finished';
      room.timer.previousPhaseBeforePause = null;
      room.timer.remainingMs = 0;
      room.timer.updatedAt = now;
      if (room.settings.roundType === 'makeup' && room.savedBeforeSpecialMode) {
        room.makeUpAutoReturnAt = now + 2500;
      }
      emitWhistle(room, 3, 'Timer Dihentikan (STOP)');
      break;
    }

    case 'START_END': {
      if (room.timer.phase === 'emergency') return;
      if (
        room.settings.roundType === 'makeup' &&
        room.timer.phase === 'finished' &&
        room.savedBeforeSpecialMode
      ) {
        restoreFromMakeUp(room);
        break;
      }
      if (room.timer.phase === 'paused' && room.timer.previousPhaseBeforePause) {
        room.timer.phase = room.timer.previousPhaseBeforePause;
        room.timer.previousPhaseBeforePause = null;
        room.phaseStartedAt = now;
        room.phaseInitialRemainingMs = room.timer.remainingMs;
        room.timer.updatedAt = now;
        break;
      }
      if (room.timer.phase === 'finished') {
        if (room.settings.autoAdvanceEnd) {
          advanceRoundProgression(room.settings);
        }
        room.timer.waveIndex = 0;
      } else if (room.settings.currentEnd === 0) {
        room.settings.currentEnd = 1;
      }
      const startWave =
        room.timer.phase === 'idle' ? room.timer.waveIndex : 0;
      enterPreparePhase(room, startWave, 'Persiapan — Menuju Garis Tembak');
      break;
    }

    case 'SKIP_PREP': {
      if (room.timer.phase === 'prepare') {
        enterShootPhase(room, true);
      }
      break;
    }

    case 'PAUSE_RESUME': {
      if (
        room.timer.phase === 'prepare' ||
        room.timer.phase === 'shoot' ||
        room.timer.phase === 'warning'
      ) {
        const elapsed = now - room.phaseStartedAt;
        room.timer.remainingMs = Math.max(
          0,
          room.phaseInitialRemainingMs - elapsed
        );
        room.timer.previousPhaseBeforePause = room.timer.phase;
        room.timer.phase = 'paused';
        room.timer.updatedAt = now;
      } else if (
        room.timer.phase === 'paused' &&
        room.timer.previousPhaseBeforePause
      ) {
        room.timer.phase = room.timer.previousPhaseBeforePause;
        room.timer.previousPhaseBeforePause = null;
        room.phaseStartedAt = now;
        room.phaseInitialRemainingMs = room.timer.remainingMs;
        room.timer.updatedAt = now;
      }
      break;
    }

    case 'NEXT_STEP': {
      if (room.timer.phase === 'emergency') return;
      if (room.timer.phase === 'prepare') {
        enterShootPhase(room, true);
      } else if (
        room.timer.phase === 'shoot' ||
        room.timer.phase === 'warning' ||
        room.timer.phase === 'paused'
      ) {
        completeWaveOrTurn(room);
      } else if (room.timer.phase === 'finished') {
        if (
          room.settings.roundType === 'makeup' &&
          room.savedBeforeSpecialMode
        ) {
          restoreFromMakeUp(room);
        } else {
          advanceRoundProgression(room.settings);
          resetTimerToIdle(room);
        }
      }
      break;
    }

    case 'JUMP_TO_WAVE': {
      if (room.timer.phase === 'emergency') return;
      const targetWaveIndex = cmd.payload?.waveIndex ?? 0;
      const waves = getWaveList(room.settings);
      if (targetWaveIndex >= 0 && targetWaveIndex < waves.length) {
        enterPreparePhase(
          room,
          targetWaveIndex,
          `Gelombang ${waves[targetWaveIndex]} Berpindah`
        );
      }
      break;
    }

    case 'STOP_RESET': {
      if (room.timer.phase === 'emergency') return;
      if (
        room.settings.roundType === 'makeup' &&
        room.timer.phase === 'finished' &&
        room.savedBeforeSpecialMode
      ) {
        restoreFromMakeUp(room);
      } else {
        room.makeUpAutoReturnAt = null;
        resetTimerToIdle(room);
      }
      break;
    }

    case 'RESET_ROUND': {
      if (room.timer.phase === 'emergency') return;
      room.settings.currentEnd = 0;
      resetTimerToIdle(room);
      break;
    }

    case 'EXIT_MAKE_UP': {
      if (room.timer.phase === 'emergency') return;
      restoreFromMakeUp(room);
      break;
    }

    case 'SWITCH_ROUND_TYPE': {
      if (room.timer.phase === 'emergency') return;
      const targetType = cmd.payload?.roundType;
      if (!targetType) return;

      if (targetType === 'shootoff') {
        handleCommand(room, { type: 'TRIGGER_SHOOT_OFF' });
        return;
      }
      if (targetType === 'makeup') {
        handleCommand(room, {
          type: 'TRIGGER_MAKE_UP',
          payload: {
            makeUpArrows: room.settings.makeUpArrowsCount,
            makeUpSecPerArrow: room.settings.makeUpSecPerArrow,
          },
        });
        return;
      }

      // Restore base settings if coming from makeup or shootoff
      room.makeUpAutoReturnAt = null;
      if (room.savedBeforeSpecialMode) {
        room.settings = {
          ...room.savedBeforeSpecialMode,
          shortcuts: { ...room.savedBeforeSpecialMode.shortcuts },
        };
        room.savedBeforeSpecialMode = null;
      }

      room.timer.makeUpActive = false;
      room.timer.shootOffActive = false;
      room.settings.roundType = targetType;

      if (targetType === 'practice') {
        room.settings.seriesLabelMode = 'practice';
        room.settings.totalEnds =
          room.settings.currentSession <= 1
            ? room.settings.practiceRounds
            : room.settings.nextSessionPracticeRounds;
        if (room.settings.currentEnd === 0) room.settings.currentEnd = 1;
      } else if (targetType === 'qualification') {
        room.settings.seriesLabelMode = 'qualification';
        room.settings.totalEnds = room.settings.qualificationRounds;
        if (room.settings.currentEnd === 0) room.settings.currentEnd = 1;
      } else {
        room.settings.seriesLabelMode = 'series';
        if (room.settings.currentEnd === 0) room.settings.currentEnd = 1;
      }

      resetTimerToIdle(room);
      break;
    }

    case 'TRIGGER_SHOOT_OFF': {
      saveBaseSettingsIfNeeded(room);
      room.makeUpAutoReturnAt = null;
      const shootOffType = cmd.payload?.shootOffType || 'individual';
      const prepSeconds =
        cmd.payload?.prepSeconds ??
        (shootOffType === 'team'
          ? room.settings.shootOffTeamPrepDuration
          : room.settings.shootOffIndPrepDuration);
      const shootSeconds =
        cmd.payload?.shootSeconds ??
        (shootOffType === 'team'
          ? room.settings.shootOffTeamShootDuration
          : room.settings.shootOffIndShootDuration);

      room.timer.shootOffActive = true;
      room.timer.makeUpActive = false;
      room.timer.shootOffType = shootOffType;
      room.settings.roundType = 'shootoff';
      room.settings.alternateMode = shootOffType;
      room.settings.alternateArrowsPerSet = 1;
      room.settings.prepDuration = Math.max(0, prepSeconds);
      room.settings.shootDuration = Math.max(5, shootSeconds);
      room.settings.warningThreshold = Math.min(
        shootSeconds > 10 ? 15 : 5,
        Math.floor(shootSeconds / 3)
      );
      if (shootOffType === 'individual') {
        room.settings.shootOffIndPrepDuration = Math.max(0, prepSeconds);
        room.settings.shootOffIndShootDuration = Math.max(5, shootSeconds);
      } else {
        room.settings.shootOffTeamPrepDuration = Math.max(0, prepSeconds);
        room.settings.shootOffTeamShootDuration = Math.max(5, shootSeconds);
      }
      room.settings.showScoreboard = true;
      resetTimerToIdle(room);
      break;
    }

    case 'TRIGGER_MAKE_UP': {
      saveBaseSettingsIfNeeded(room);
      room.makeUpAutoReturnAt = null;
      const arrows = Math.max(1, cmd.payload?.makeUpArrows ?? 1);
      const secPerArrow = Math.max(
        5,
        cmd.payload?.makeUpSecPerArrow ?? room.settings.makeUpSecPerArrow
      );
      const totalSeconds = Math.max(
        5,
        cmd.payload?.makeUpTotalSeconds ?? arrows * secPerArrow
      );
      const prepSeconds = Math.max(0, cmd.payload?.makeUpPrepSeconds ?? 10);
      const label = (cmd.payload?.makeUpLabel || '').trim() || `MAKE UP (${arrows} PANAH)`;

      room.timer.makeUpActive = true;
      room.timer.shootOffActive = false;
      room.settings.roundType = 'makeup';
      room.settings.makeUpArrowsCount = arrows;
      room.settings.makeUpSecPerArrow = secPerArrow;
      room.settings.makeUpLabel = label;
      room.settings.prepDuration = prepSeconds;
      room.settings.shootDuration = totalSeconds;
      room.settings.warningThreshold = Math.min(30, Math.floor(totalSeconds / 3));
      resetTimerToIdle(room);
      break;
    }

    case 'NEXT_END': {
      if (room.timer.phase === 'emergency') return;
      room.settings.currentEnd += 1;
      resetTimerToIdle(room);
      break;
    }

    case 'PREV_END': {
      if (room.timer.phase === 'emergency') return;
      room.settings.currentEnd = Math.max(0, room.settings.currentEnd - 1);
      resetTimerToIdle(room);
      break;
    }

    case 'NEXT_SESSION': {
      if (room.timer.phase === 'emergency') return;
      room.settings.currentSession += 1;
      if (room.settings.nextSessionPracticeRounds > 0) {
        room.settings.roundType = 'practice';
        room.settings.seriesLabelMode = 'practice';
        room.settings.currentEnd = 1;
        room.settings.totalEnds = room.settings.nextSessionPracticeRounds;
      } else {
        room.settings.roundType = 'qualification';
        room.settings.seriesLabelMode = 'qualification';
        room.settings.currentEnd = 1;
        room.settings.totalEnds = room.settings.qualificationRounds;
      }
      resetTimerToIdle(room);
      break;
    }

    case 'PREV_SESSION': {
      if (room.timer.phase === 'emergency') return;
      room.settings.currentSession = Math.max(
        1,
        room.settings.currentSession - 1
      );
      resetTimerToIdle(room);
      break;
    }

    case 'SWITCH_ALTERNATE_TURN': {
      if (room.timer.phase === 'emergency') return;
      const isAlternate =
        (room.settings.alternateMode !== 'none' || room.timer.shootOffActive) &&
        !room.timer.makeUpActive;
      if (isAlternate) {
        if (room.timer.phase === 'prepare') {
          enterShootPhase(room, true);
        } else if (
          room.timer.phase === 'shoot' ||
          room.timer.phase === 'warning'
        ) {
          advanceAlternateTurn(room);
        }
      }
      break;
    }

    case 'SET_ALTERNATE_FIRST': {
      const side = cmd.payload?.alternateFirstShooter === 'B' ? 'B' : 'A';
      room.settings.alternateFirstShooter = side;
      if (room.timer.phase === 'idle' || room.timer.phase === 'finished') {
        room.timer.alternateActiveSide = side;
        room.timer.activeDetail = getActiveAlternateLabel(room.settings, side);
        room.timer.nextDetail = getActiveAlternateLabel(
          room.settings,
          side === 'A' ? 'B' : 'A'
        );
        room.timer.updatedAt = now;
      }
      break;
    }

    case 'SET_ALTERNATE_MODE': {
      const mode = cmd.payload?.alternateMode || 'none';
      room.settings.alternateMode = mode;
      if (mode === 'individual') {
        room.settings.shootDuration = 20;
        room.settings.warningThreshold = 5;
        room.settings.alternateArrowsPerSet = 3;
        room.settings.totalEnds = 5;
      } else if (mode === 'team') {
        room.settings.shootDuration = 120;
        room.settings.warningThreshold = 30;
        room.settings.alternateArrowsPerSet = 6;
        room.settings.totalEnds = 4;
      } else if (mode === 'mix_team') {
        room.settings.shootDuration = 80;
        room.settings.warningThreshold = 20;
        room.settings.alternateArrowsPerSet = 4;
        room.settings.totalEnds = 4;
      }
      room.settings.showScoreboard = mode !== 'none';
      resetTimerToIdle(room);
      break;
    }

    case 'TEST_WHISTLE': {
      const count = cmd.payload?.whistleCount || 1;
      emitWhistle(room, count, 'Buzzer Manual');
      room.timer.updatedAt = now;
      break;
    }
  }
}

setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    if (
      room.makeUpAutoReturnAt &&
      now >= room.makeUpAutoReturnAt &&
      room.settings.roundType === 'makeup'
    ) {
      restoreFromMakeUp(room);
      broadcastRoom(room);
      continue;
    }

    const phase = room.timer.phase;
    if (phase !== 'prepare' && phase !== 'shoot' && phase !== 'warning') {
      continue;
    }

    const elapsed = now - room.phaseStartedAt;
    const prevSec = Math.ceil(room.timer.remainingMs / 1000);
    const nextRemaining = Math.max(0, room.phaseInitialRemainingMs - elapsed);
    room.timer.remainingMs = nextRemaining;
    room.timer.updatedAt = now;

    // Deduct from pool if team / mix_team
    const isTeamOrMix =
      (room.settings.alternateMode === 'team' ||
        room.settings.alternateMode === 'mix_team') &&
      !room.timer.makeUpActive;

    if (isTeamOrMix && (phase === 'shoot' || phase === 'warning')) {
      if (room.timer.alternateActiveSide === 'A') {
        room.timer.alternateRemainingMsA = nextRemaining;
      } else {
        room.timer.alternateRemainingMsB = nextRemaining;
      }
    }

    const nextSec = Math.ceil(nextRemaining / 1000);
    let changed = prevSec !== nextSec;

    if (nextRemaining <= 0) {
      if (phase === 'prepare') {
        enterShootPhase(room, true);
      } else {
        completeWaveOrTurn(room);
      }
      changed = true;
    } else if (
      phase === 'shoot' &&
      room.settings.warningThreshold > 0 &&
      nextRemaining <= room.settings.warningThreshold * 1000
    ) {
      room.timer.phase = 'warning';
      changed = true;
    }

    if (changed) {
      broadcastRoom(room);
    }
  }
}, 100);

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size });
  });

  app.get('/api/rooms/:code', (req, res) => {
    const room = getOrCreateRoom(req.params.code);
    res.json(buildSnapshot(room));
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    let currentConn: ClientConnection | null = null;

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as WsIncomingMessage;
        if (msg.event === 'room:join') {
          if (currentConn) {
            const oldRoom = rooms.get(currentConn.roomCode);
            oldRoom?.clients.delete(currentConn);
            if (oldRoom) broadcastRoom(oldRoom);
          }

          const room = getOrCreateRoom(msg.roomCode);
          currentConn = {
            ws,
            roomCode: room.roomCode,
            role: msg.role === 'display' ? 'display' : 'controller',
          };
          room.clients.add(currentConn);
          broadcastRoom(room);
        } else if (msg.event === 'settings:update') {
          const room = getOrCreateRoom(msg.roomCode);
          const prevSettings = room.settings;
          room.settings = { ...room.settings, ...msg.settings };

          if (room.settings.roundType !== 'shootoff') {
            room.timer.shootOffActive = false;
          }
          if (room.settings.roundType !== 'makeup') {
            room.timer.makeUpActive = false;
          }

          const timingChanged =
            prevSettings.shootDuration !== room.settings.shootDuration ||
            prevSettings.prepDuration !== room.settings.prepDuration ||
            prevSettings.sequenceMode !== room.settings.sequenceMode ||
            prevSettings.alternateMode !== room.settings.alternateMode ||
            prevSettings.alternateFirstShooter !==
              room.settings.alternateFirstShooter ||
            prevSettings.alternateArrowsPerSet !==
              room.settings.alternateArrowsPerSet ||
            prevSettings.currentEnd !== room.settings.currentEnd ||
            prevSettings.roundType !== room.settings.roundType ||
            prevSettings.abCdRotate !== room.settings.abCdRotate ||
            prevSettings.teamAName !== room.settings.teamAName ||
            prevSettings.teamBName !== room.settings.teamBName ||
            prevSettings.makeUpLabel !== room.settings.makeUpLabel;

          if (
            timingChanged &&
            (room.timer.phase === 'idle' || room.timer.phase === 'finished')
          ) {
            resetTimerToIdle(room);
          } else {
            room.timer.updatedAt = Date.now();
          }
          broadcastRoom(room);
        } else if (msg.event === 'timer:command') {
          const room = getOrCreateRoom(msg.roomCode);
          handleCommand(room, msg.command);
          broadcastRoom(room);
        }
      } catch (err) {
        const errMsg: WsOutgoingMessage = {
          event: 'room:error',
          message:
            err instanceof Error ? err.message : 'Invalid WebSocket message',
        };
        ws.send(JSON.stringify(errMsg));
      }
    });

    ws.on('close', () => {
      if (currentConn) {
        const room = rooms.get(currentConn.roomCode);
        if (room) {
          room.clients.delete(currentConn);
          broadcastRoom(room);
        }
      }
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`ArcheryClock Pro server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
