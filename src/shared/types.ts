export type RoundType =
  | 'practice'
  | 'qualification'
  | 'elimination'
  | 'final'
  | 'shootoff'
  | 'makeup';

export type SeriesLabelMode = 'practice' | 'series' | 'qualification';

export type SequenceMode = 'single' | 'AB' | 'ABC' | 'AB-CD';

export type AlternateMode = 'none' | 'individual' | 'team' | 'mix_team';

export type BuzzerProfile = 'whistle' | 'horn' | 'buzzer' | 'bell';

export type TimerPhase =
  | 'idle'
  | 'prepare'
  | 'shoot'
  | 'warning'
  | 'paused'
  | 'finished'
  | 'emergency';

export type TrafficLight = 'red' | 'yellow' | 'green';

export interface KeyboardShortcuts {
  startStop: string;
  stop: string;
  pauseResume: string;
  nextStep: string;
  resetTimer: string;
  resetRound: string;
  shootOff: string;
  buzzer: string;
  makeUp: string;
  emergency: string;
  fullscreen: string;
}

export const DEFAULT_SHORTCUTS: KeyboardShortcuts = {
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
};

export interface CompetitionPreset {
  id: string;
  name: string;
  category: string;
  description: string;
  roundType: RoundType;
  prepDuration: number;
  shootDuration: number;
  warningThreshold: number;
  sequenceMode: SequenceMode;
  alternateMode: AlternateMode;
  alternateArrowsPerSet: number;
  totalEnds: number;
}

export interface CompetitionSettings {
  presetId: string;
  competitionTitle: string;
  runningText: string;
  roundType: RoundType;
  seriesLabelMode: SeriesLabelMode;
  // Session & Round Progression
  currentSession: number;
  totalSessions: number;
  practiceRounds: number;
  qualificationRounds: number;
  nextSessionPracticeRounds: number;
  currentEnd: number;
  totalEnds: number;
  // Sequence & Alternate
  sequenceMode: SequenceMode;
  alternateMode: AlternateMode;
  alternateFirstShooter: 'A' | 'B';
  alternateArrowsPerSet: number;
  // Timing
  prepDuration: number;
  shootDuration: number;
  warningThreshold: number;
  // Shoot-off custom timing
  shootOffIndPrepDuration: number;
  shootOffIndShootDuration: number;
  shootOffTeamPrepDuration: number;
  shootOffTeamShootDuration: number;
  // Make Up Arrows info
  makeUpArrowsCount: number;
  makeUpSecPerArrow: number;
  makeUpLabel: string;
  // Automation
  autoNextWave: boolean;
  autoAdvanceEnd: boolean;
  abCdRotate: boolean;
  // Audio
  buzzerProfile: BuzzerProfile;
  volume: number;
  muted: boolean;
  // Scoreboard
  teamAName: string;
  teamBName: string;
  scoreA: number;
  scoreB: number;
  showScoreboard: boolean;
  // Keyboard shortcuts
  spaceBarMode: 'start_stop' | 'start_pause';
  shortcuts: KeyboardShortcuts;
}

export interface WhistleEvent {
  id: number;
  count: 1 | 2 | 3 | 5;
  reason: string;
  timestamp: number;
}

export interface TimerState {
  phase: TimerPhase;
  previousPhaseBeforePause: 'prepare' | 'shoot' | 'warning' | null;
  remainingMs: number;
  totalPhaseMs: number;
  activeDetail: string;
  nextDetail: string;
  waveIndex: number;
  totalWaves: number;
  alternateTurnIndex: number;
  alternateTotalTurns: number;
  alternateActiveSide: 'A' | 'B';
  alternateRemainingMsA: number;
  alternateRemainingMsB: number;
  alternateArrowsShotA: number;
  alternateArrowsShotB: number;
  alternateRotationPhase: number;
  shootOffActive: boolean;
  shootOffType: 'individual' | 'team';
  makeUpActive: boolean;
  whistleEvent: WhistleEvent | null;
  updatedAt: number;
}

export interface RoomSnapshot {
  roomCode: string;
  settings: CompetitionSettings;
  timer: TimerState;
  connectedDisplays: number;
  connectedControllers: number;
}

export type ClientRole = 'controller' | 'display';

export type TimerCommandType =
  | 'START_END'
  | 'SKIP_PREP'
  | 'PAUSE_RESUME'
  | 'STOP_WITH_BUZZER'
  | 'NEXT_STEP'
  | 'STOP_RESET'
  | 'RESET_ROUND'
  | 'EMERGENCY_STOP'
  | 'CLEAR_EMERGENCY'
  | 'TRIGGER_SHOOT_OFF'
  | 'TRIGGER_MAKE_UP'
  | 'EXIT_MAKE_UP'
  | 'SWITCH_ROUND_TYPE'
  | 'JUMP_TO_WAVE'
  | 'NEXT_END'
  | 'PREV_END'
  | 'NEXT_SESSION'
  | 'PREV_SESSION'
  | 'SWITCH_ALTERNATE_TURN'
  | 'SET_ALTERNATE_FIRST'
  | 'SET_ALTERNATE_MODE'
  | 'TEST_WHISTLE';

export interface TimerCommand {
  type: TimerCommandType;
  payload?: {
    roundType?: RoundType;
    shootOffType?: 'individual' | 'team';
    prepSeconds?: number;
    shootSeconds?: number;
    makeUpArrows?: number;
    makeUpSecPerArrow?: number;
    makeUpTotalSeconds?: number;
    makeUpPrepSeconds?: number;
    makeUpLabel?: string;
    waveIndex?: number;
    whistleCount?: 1 | 2 | 3 | 5;
    alternateFirstShooter?: 'A' | 'B';
    alternateMode?: AlternateMode;
  };
}

export type WsIncomingMessage =
  | {
      event: 'room:join';
      roomCode: string;
      role: ClientRole;
    }
  | {
      event: 'settings:update';
      roomCode: string;
      settings: Partial<CompetitionSettings>;
    }
  | {
      event: 'timer:command';
      roomCode: string;
      command: TimerCommand;
    };

export type WsOutgoingMessage =
  | {
      event: 'state:sync';
      snapshot: RoomSnapshot;
    }
  | {
      event: 'room:error';
      message: string;
    };

export const WORLD_ARCHERY_PRESETS: CompetitionPreset[] = [
  {
    id: 'wa-qual-180',
    name: 'WA Kualifikasi (6 Panah · 180d)',
    category: 'Kualifikasi Outdoor',
    description: 'Standar World Archery 6 anak panah: 10d persiapan, 180d tembak, 30d kuning.',
    roundType: 'qualification',
    prepDuration: 10,
    shootDuration: 180,
    warningThreshold: 30,
    sequenceMode: 'AB-CD',
    alternateMode: 'none',
    alternateArrowsPerSet: 6,
    totalEnds: 6,
  },
  {
    id: 'wa-qual-240',
    name: 'WA Kualifikasi (6 Panah · 240d)',
    category: 'Kualifikasi / Nasional',
    description: 'Format 4 menit per round (6 anak panah): 10d persiapan, 240d tembak, 30d kuning.',
    roundType: 'qualification',
    prepDuration: 10,
    shootDuration: 240,
    warningThreshold: 30,
    sequenceMode: 'AB-CD',
    alternateMode: 'none',
    alternateArrowsPerSet: 6,
    totalEnds: 6,
  },
  {
    id: 'wa-qual-90',
    name: 'WA Kualifikasi / Indoor (3 Panah · 90d)',
    category: 'Indoor / Eliminasi Awal',
    description: 'Standar 3 anak panah: 10d persiapan, 90d tembak, 30d kuning.',
    roundType: 'qualification',
    prepDuration: 10,
    shootDuration: 90,
    warningThreshold: 30,
    sequenceMode: 'AB',
    alternateMode: 'none',
    alternateArrowsPerSet: 3,
    totalEnds: 10,
  },
  {
    id: 'wa-qual-120',
    name: 'WA 3 Panah / Klasik (120d)',
    category: 'Kualifikasi / Indoor',
    description: 'Format 2 menit untuk 3 anak panah: 10d persiapan, 120d tembak, 30d kuning.',
    roundType: 'qualification',
    prepDuration: 10,
    shootDuration: 120,
    warningThreshold: 30,
    sequenceMode: 'AB',
    alternateMode: 'none',
    alternateArrowsPerSet: 3,
    totalEnds: 10,
  },
  {
    id: 'wa-elim-alt-ind',
    name: 'WA Eliminasi Individu Alternate (20d/Panah)',
    category: 'Alternate Shoot Individu',
    description: 'Tembak bergantian A & B: 10d persiapan awal, 20d per anak panah (3 panah/set).',
    roundType: 'elimination',
    prepDuration: 10,
    shootDuration: 20,
    warningThreshold: 5,
    sequenceMode: 'single',
    alternateMode: 'individual',
    alternateArrowsPerSet: 3,
    totalEnds: 5,
  },
  {
    id: 'wa-elim-team-120',
    name: 'WA Eliminasi Beregu / Team (120d)',
    category: 'Beregu (3 Pemanah)',
    description: 'Format beregu 6 anak panah: 10d persiapan, 120d tembak tim, 30d kuning.',
    roundType: 'elimination',
    prepDuration: 10,
    shootDuration: 120,
    warningThreshold: 30,
    sequenceMode: 'single',
    alternateMode: 'none',
    alternateArrowsPerSet: 6,
    totalEnds: 4,
  },
  {
    id: 'wa-elim-team-alt',
    name: 'WA Beregu Alternate (120d Pool Tim)',
    category: 'Alternate Shoot Beregu',
    description: 'Beregu bergantian Tim A & Tim B: 10d persiapan, 120d pool waktu per tim (6 panah/set).',
    roundType: 'final',
    prepDuration: 10,
    shootDuration: 120,
    warningThreshold: 30,
    sequenceMode: 'single',
    alternateMode: 'team',
    alternateArrowsPerSet: 6,
    totalEnds: 4,
  },
  {
    id: 'wa-mixed-team-alt',
    name: 'WA Mix Team Alternate (80d Pool Tim)',
    category: 'Alternate Shoot Mix Team',
    description: 'Beregu campuran bergantian Tim A & Tim B: 10d persiapan, 80d pool waktu per tim (4 panah/set).',
    roundType: 'final',
    prepDuration: 10,
    shootDuration: 80,
    warningThreshold: 20,
    sequenceMode: 'single',
    alternateMode: 'mix_team',
    alternateArrowsPerSet: 4,
    totalEnds: 4,
  },
  {
    id: 'wa-practice',
    name: 'Sesi Practice (AB lalu CD tetap)',
    category: 'Practice',
    description: 'Sesi pemanasan resmi: AB selalu menembak lebih dulu di setiap round practice.',
    roundType: 'practice',
    prepDuration: 10,
    shootDuration: 180,
    warningThreshold: 30,
    sequenceMode: 'AB-CD',
    alternateMode: 'none',
    alternateArrowsPerSet: 6,
    totalEnds: 2,
  },
];

export const DEFAULT_SETTINGS: CompetitionSettings = {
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
  shortcuts: { ...DEFAULT_SHORTCUTS },
};
