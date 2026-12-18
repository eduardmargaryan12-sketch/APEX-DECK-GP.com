import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AchievementsModal } from './components/AchievementsModal';
import { AchievementToast, type UnlockToastItem } from './components/AchievementToast';
import { CardDraftModal } from './components/CardDraftModal';
import { DailyChallengeModal } from './components/DailyChallengeModal';
import { GameHud } from './components/GameHud';
import { GarageModal } from './components/GarageModal';
import { MultiplayerLobbyModal } from './components/MultiplayerLobbyModal';
import { ProfileSettingsModal } from './components/ProfileSettingsModal';
import {
  ChampionshipOverModal,
  PauseModal,
  RoundSummaryModal,
  type DailyResultSummaryMeta,
} from './components/RaceModals';
import { SoloDifficultyModal } from './components/SoloDifficultyModal';
import { TitleScreen } from './components/TitleScreen';
import {
  ACHIEVEMENTS,
  OWNER_ACHIEVEMENT_GRANT_KEY,
  applyStatUpdate,
  grantAllAchievements,
  loadAchievementStore,
  resetAchievementStore,
} from './game/achievements';
import { SoundEngine } from './game/audio';
import { CARDS, generateDraftChoices } from './game/cards';
import {
  createEmptyPixels,
  computeLiverySummaryColors,
  loadCustomLivery,
  saveCustomLivery,
} from './game/customLivery';
import {
  DAILY_REWARDS,
  getDailyChallengeForDate,
  loadDailyStore,
  recordDailyCompletion,
} from './game/dailyChallenge';
import {
  awardGarageCredits,
  computeRaceCreditPayout,
  equipCarModel,
  evaluateSecretCarUnlocks,
  grantAllGarageCars,
  getCarModelDef,
  loadGarageStore,
  purchaseCarModel,
  saveGarageStore,
  type CarModelDef,
  type GarageStoreState,
  type SecretUnlockContext,
} from './game/garage';
import { RacingEngine } from './game/engine';
import { MAP_ORDER, TRACK_MAPS } from './game/maps';
import { MultiplayerClient, type MpConnectionStatus } from './game/multiplayerClient';
import {
  ALL_LIVERIES,
  CAR_LIVERIES,
  type AbilityCastRecord,
  type AchievementDef,
  type AchievementStats,
  type AchievementStoreState,
  type AiDifficulty,
  type CardDef,
  type CardId,
  type CarModelId,
  type CarStanding,
  type ControlMode,
  type CustomLiveryData,
  type DailyChallengeDef,
  type DailyLeaderboardEntry,
  type DailyStoreState,
  type GameMode,
  type GamePhase,
  type HudSnapshot,
  type InputState,
  type MapId,
  type MpDraftPayload,
  type OwnedCard,
  type PublicRoomSummary,
  type RoomSnapshot,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  countdown: 3,
  countdownLabel: '3',
  raceTime: 0,
  rank: 1,
  totalCars: 4,
  lap: 1,
  totalLaps: 3,
  speedKmh: 0,
  activeCards: [],
  passiveLevels: {},
  statusEffects: { boost: 0, shield: 0, slow: 0, magnet: 0 },
  minimapCars: [],
  banner: null,
  isDrifting: false,
  weather: 'CLEAR',
};

function getInitialRoomCodeFromUrl(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const code = (params.get('room') ?? '').trim().toUpperCase();
    return /^[A-Z0-9]{4}$/.test(code) ? code : '';
  } catch {
    return '';
  }
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<RacingEngine | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);
  const mpClientRef = useRef<MultiplayerClient | null>(null);

  if (!soundRef.current) {
    soundRef.current = new SoundEngine();
  }

  // Input state stored in mutable ref for zero-overhead 60fps polling
  const keysHeldRef = useRef<Set<string>>(new Set());
  const touchHeldRef = useRef({
    left: false,
    right: false,
    accelerate: false,
    brake: false,
    drift: false,
  });
  const justPressedSlotsRef = useRef<[boolean, boolean, boolean]>([false, false, false]);
  const justPressedAnyRef = useRef(false);

  // Single-player / active view game state
  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const [gameMode, setGameMode] = useState<GameMode>('CHAMPIONSHIP');
  const [soloDifficulty, setSoloDifficulty] = useState<AiDifficulty>('NORMAL');
  const [selectedQuickMap, setSelectedQuickMap] = useState<MapId>('sunstone');
  const [roundIndex, setRoundIndex] = useState(0);
  const [ownedActives, setOwnedActives] = useState<OwnedCard[]>([]);
  const [passiveLevels, setPassiveLevels] = useState<Partial<Record<CardId, number>>>({});
  const [championshipPoints, setChampionshipPoints] = useState<Record<string, number>>({});
  const [draftChoices, setDraftChoices] = useState<CardDef[]>([]);
  const [lastStandings, setLastStandings] = useState<CarStanding[]>([]);
  const [lastAbilityLogs, setLastAbilityLogs] = useState<AbilityCastRecord[]>([]);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);
  const [musicEnabled, setMusicEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('apex_deck_music_enabled');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  // Multiplayer state
  const [initialRoomCode] = useState<string>(() => getInitialRoomCodeFromUrl());
  const [showMpModal, setShowMpModal] = useState<boolean>(() => Boolean(getInitialRoomCodeFromUrl()));
  const [mpStatus, setMpStatus] = useState<MpConnectionStatus>('disconnected');
  const [mpRoom, setMpRoom] = useState<RoomSnapshot | null>(null);
  const [mpLocalPlayerId, setMpLocalPlayerId] = useState<string>('');
  const [mpPublicRooms, setMpPublicRooms] = useState<PublicRoomSummary[]>([]);
  const [mpError, setMpError] = useState<string | null>(null);
  const [mpDraft, setMpDraft] = useState<MpDraftPayload | null>(null);
  const [mpFinishedRank, setMpFinishedRank] = useState<number | null>(null);

  const [driverName, setDriverName] = useState<string>(() => {
    try {
      return localStorage.getItem('apex_deck_driver_name') || 'Driver';
    } catch {
      return 'Driver';
    }
  });
  const [liveryId, setLiveryId] = useState<string>(() => {
    try {
      return localStorage.getItem('apex_deck_driver_livery') || 'emerald';
    } catch {
      return 'emerald';
    }
  });
  const [customLivery, setCustomLivery] = useState<CustomLiveryData>(() =>
    loadCustomLivery()
  );
  const [garageStore, setGarageStore] = useState<GarageStoreState>(() =>
    loadGarageStore()
  );
  const garageStoreRef = useRef<GarageStoreState>(garageStore);
  garageStoreRef.current = garageStore;
  const [lastCreditsEarned, setLastCreditsEarned] = useState<number>(0);
  const [lastUnlockedCars, setLastUnlockedCars] = useState<CarModelDef[]>([]);
  const [showGarageModal, setShowGarageModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);

  const isMultiplayer = mpRoom !== null;
  const isMultiplayerRef = useRef(isMultiplayer);
  isMultiplayerRef.current = isMultiplayer;
  const mpLocalPlayerIdRef = useRef(mpLocalPlayerId);
  mpLocalPlayerIdRef.current = mpLocalPlayerId;
  const mpRoomRef = useRef(mpRoom);
  mpRoomRef.current = mpRoom;

  // Achievements state & notification toast queue
  const [achievementStore, setAchievementStore] = useState<AchievementStoreState>(() =>
    loadAchievementStore()
  );
  const achievementStoreRef = useRef<AchievementStoreState>(achievementStore);
  achievementStoreRef.current = achievementStore;
  const [showAchievementsModal, setShowAchievementsModal] = useState(false);
  const [toastQueue, setToastQueue] = useState<UnlockToastItem[]>([]);
  const [activeToast, setActiveToast] = useState<UnlockToastItem | null>(null);

  useEffect(() => {
    const nextGarage = grantAllGarageCars(garageStoreRef.current);
    garageStoreRef.current = nextGarage;
    setGarageStore(nextGarage);

    const { nextState: nextAchievements } = grantAllAchievements(
      achievementStoreRef.current
    );
    achievementStoreRef.current = nextAchievements;
    setAchievementStore(nextAchievements);

    try {
      localStorage.setItem(OWNER_ACHIEVEMENT_GRANT_KEY, 'true');
    } catch {
      // Keep the current-session owner grant even if persistence is unavailable.
    }
  }, []);

  // Daily Challenge state
  const [dailyChallenge, setDailyChallenge] = useState<DailyChallengeDef>(() =>
    getDailyChallengeForDate()
  );
  const dailyChallengeRef = useRef<DailyChallengeDef>(dailyChallenge);
  dailyChallengeRef.current = dailyChallenge;
  const [dailyStore, setDailyStore] = useState<DailyStoreState>(() => loadDailyStore());
  const dailyStoreRef = useRef<DailyStoreState>(dailyStore);
  dailyStoreRef.current = dailyStore;
  const [dailyLeaderboard, setDailyLeaderboard] = useState<DailyLeaderboardEntry[]>([]);
  const [loadingDailyBoard, setLoadingDailyBoard] = useState(false);
  const [showDailyModal, setShowDailyModal] = useState(false);
  const [dailyResultMeta, setDailyResultMeta] = useState<DailyResultSummaryMeta | null>(null);

  const equippedLivery = useMemo(() => {
    if (liveryId === 'custom') {
      const summary = computeLiverySummaryColors(customLivery);
      return {
        id: 'custom',
        label: 'Custom Pixel Art',
        bodyColor: summary.bodyColor,
        trimColor: summary.trimColor,
        customLivery,
      };
    }
    const preset = ALL_LIVERIES.find((l) => l.id === liveryId) ?? CAR_LIVERIES[0];
    return {
      ...preset,
      customLivery: null as CustomLiveryData | null,
    };
  }, [customLivery, liveryId]);
  const equippedLiveryRef = useRef(equippedLivery);
  equippedLiveryRef.current = equippedLivery;
  const customLiveryRef = useRef(customLivery);
  customLiveryRef.current = customLivery;
  const driverNameRef = useRef(driverName);
  driverNameRef.current = driverName;

  const unlockedRewardLiveries = useMemo(
    () =>
      DAILY_REWARDS.filter((r) => dailyStore.unlockedRewards.includes(r.id)).map((r) => ({
        id: r.liveryId,
        label: r.liveryLabel,
        bodyColor: r.bodyColor,
        trimColor: r.trimColor,
      })),
    [dailyStore.unlockedRewards]
  );

  const fetchDailyChallengeData = useCallback(async () => {
    setLoadingDailyBoard(true);
    try {
      const res = await fetch('/api/daily-challenge');
      if (res.ok) {
        const data = (await res.json()) as {
          challenge?: DailyChallengeDef;
          leaderboard?: DailyLeaderboardEntry[];
        };
        if (data.challenge) setDailyChallenge(data.challenge);
        if (Array.isArray(data.leaderboard)) setDailyLeaderboard(data.leaderboard);
      }
    } catch {
      setDailyChallenge(getDailyChallengeForDate());
    } finally {
      setLoadingDailyBoard(false);
    }
  }, []);

  useEffect(() => {
    fetchDailyChallengeData();
  }, [fetchDailyChallengeData]);

  const recordAchievementStat = useCallback(
    (updater: (stats: AchievementStats) => AchievementStats) => {
      const { nextState, newlyUnlocked } = applyStatUpdate(
        achievementStoreRef.current,
        updater
      );
      achievementStoreRef.current = nextState;
      setAchievementStore(nextState);
      if (newlyUnlocked.length > 0) {
        setToastQueue((prev) => [
          ...prev,
          ...newlyUnlocked.map(
            (achievement): UnlockToastItem => ({ kind: 'ACHIEVEMENT', achievement })
          ),
        ]);
      }
    },
    []
  );

  const evaluateAndGrantSecretCars = useCallback(
    (ctx: SecretUnlockContext, storeOverride?: GarageStoreState): CarModelDef[] => {
      const baseStore = storeOverride ?? garageStoreRef.current;
      const { nextStore, newlyUnlocked } = evaluateSecretCarUnlocks(baseStore, ctx);
      if (newlyUnlocked.length > 0) {
        garageStoreRef.current = nextStore;
        setGarageStore(nextStore);
        setToastQueue((prev) => [
          ...prev,
          ...newlyUnlocked.map((car): UnlockToastItem => ({ kind: 'CAR', car })),
        ]);
      }
      return newlyUnlocked;
    },
    []
  );

  useEffect(() => {
    if (activeToast || toastQueue.length === 0) return;
    const [next, ...rest] = toastQueue;
    setActiveToast(next);
    setToastQueue(rest);
    soundRef.current?.playAchievement();
  }, [activeToast, toastQueue]);

  useEffect(() => {
    if (!activeToast) return;
    const timer = window.setTimeout(() => {
      setActiveToast(null);
    }, 3600);
    return () => window.clearTimeout(timer);
  }, [activeToast]);

  // Sync music enabled preference, phase mood, and autoplay unlock on first interaction
  useEffect(() => {
    soundRef.current?.setMusicEnabled(musicEnabled);
  }, [musicEnabled]);

  useEffect(() => {
    const sound = soundRef.current;
    if (!sound) return;
    const isRaceMusic = phase === 'PLAYING' || phase === 'PAUSED';
    sound.setMusicMode(isRaceMusic ? 'RACE' : 'MENU');
    sound.setPausedDuck(phase === 'PAUSED');
  }, [phase]);

  useEffect(() => {
    const handleUnlock = () => {
      soundRef.current?.unlock();
    };
    window.addEventListener('pointerdown', handleUnlock, { passive: true });
    window.addEventListener('keydown', handleUnlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
    };
  }, []);

  // Controls mode: AUTO detects coarse pointer / touch, or user can force TOUCH / KEYBOARD
  const [controlMode, setControlMode] = useState<ControlMode>('AUTO');
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [autoGasOverride, setAutoGasOverride] = useState<boolean | null>(null);
  const [easyAssist, setEasyAssist] = useState(true);

  useEffect(() => {
    const checkTouch = () => {
      const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
      const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      setIsTouchDevice(coarse || (hasTouch && window.innerWidth < 1024));
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    return () => window.removeEventListener('resize', checkTouch);
  }, []);

  const showTouchControls =
    controlMode === 'TOUCH' || (controlMode === 'AUTO' && isTouchDevice);
  const autoGas = autoGasOverride ?? showTouchControls;

  const activeMapId: MapId = mpRoom
    ? mpRoom.mapId
    : gameMode === 'DAILY_CHALLENGE'
      ? dailyChallenge.mapId
      : gameMode === 'CHAMPIONSHIP'
        ? MAP_ORDER[roundIndex]
        : selectedQuickMap;
  const activeMap = TRACK_MAPS[activeMapId];

  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const gameModeRef = useRef(gameMode);
  gameModeRef.current = gameMode;
  const soloDifficultyRef = useRef(soloDifficulty);
  soloDifficultyRef.current = soloDifficulty;
  const roundIndexRef = useRef(roundIndex);
  roundIndexRef.current = roundIndex;
  const autoGasRef = useRef(autoGas);
  autoGasRef.current = autoGas;
  const easyAssistRef = useRef(easyAssist);
  easyAssistRef.current = easyAssist;
  const showMpModalRef = useRef(showMpModal);
  showMpModalRef.current = showMpModal;
  const showDailyModalRef = useRef(showDailyModal);
  showDailyModalRef.current = showDailyModal;
  const showGarageModalRef = useRef(showGarageModal);
  showGarageModalRef.current = showGarageModal;
  const showProfileModalRef = useRef(showProfileModal);
  showProfileModalRef.current = showProfileModal;

  const clearAllInputs = useCallback(() => {
    keysHeldRef.current.clear();
    touchHeldRef.current = {
      left: false,
      right: false,
      accelerate: false,
      brake: false,
      drift: false,
    };
    justPressedSlotsRef.current = [false, false, false];
    justPressedAnyRef.current = false;
  }, []);

  const buildInputSnapshot = useCallback((consumeActions: boolean): InputState => {
    const keys = keysHeldRef.current;
    const touch = touchHeldRef.current;
    const slots: [boolean, boolean, boolean] = [
      justPressedSlotsRef.current[0],
      justPressedSlotsRef.current[1],
      justPressedSlotsRef.current[2],
    ];
    const anyAbility = justPressedAnyRef.current;

    if (consumeActions) {
      justPressedSlotsRef.current = [false, false, false];
      justPressedAnyRef.current = false;
    }

    return {
      accelerate: keys.has('KeyW') || keys.has('ArrowUp') || touch.accelerate,
      brake: keys.has('KeyS') || keys.has('ArrowDown') || touch.brake,
      left: keys.has('KeyA') || keys.has('ArrowLeft') || touch.left,
      right: keys.has('KeyD') || keys.has('ArrowRight') || touch.right,
      drift: keys.has('ShiftLeft') || keys.has('ShiftRight') || touch.drift,
      autoGas: autoGasRef.current,
      easyAssist: easyAssistRef.current,
      useSlotJustPressed: slots,
      useAnyJustPressed: anyAbility,
    };
  }, []);

  // Engine reads inputs; in multiplayer, engine only peeks held state (MP sender consumes actions)
  const readInputForEngine = useCallback((): InputState => {
    return buildInputSnapshot(!isMultiplayerRef.current);
  }, [buildInputSnapshot]);

  // Initialize isolated 60fps canvas engine once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !soundRef.current) return;

    const engine = new RacingEngine(canvas, soundRef.current, readInputForEngine, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onPlayerLapCompleted: ({ isPerfect }) => {
        recordAchievementStat((stats) => ({
          ...stats,
          totalLaps: stats.totalLaps + 1,
          perfectLaps: stats.perfectLaps + (isPerfect ? 1 : 0),
        }));
        if (isPerfect) {
          const stats = achievementStoreRef.current.stats;
          const unlocked = evaluateAndGrantSecretCars({
            perfectLap: true,
            totalLaps: stats.totalLaps,
            perfectLaps: stats.perfectLaps,
            totalWins: stats.totalWins,
            fireballHits: stats.fireballHits,
            shieldBlocks: stats.shieldBlocks,
            hardWins: stats.hardWins,
            hardChampionshipWins: stats.hardChampionshipWins,
            championshipWins: stats.championshipWins,
            nightStormHardWins: stats.nightStormHardWins,
          });
          if (unlocked.length > 0) {
            setLastUnlockedCars((prev) => {
              const seen = new Set(prev.map((c) => c.id));
              return [...prev, ...unlocked.filter((c) => !seen.has(c.id))];
            });
          }
        }
      },
      onPlayerFireballHit: () => {
        recordAchievementStat((stats) => ({
          ...stats,
          fireballHits: stats.fireballHits + 1,
        }));
      },
      onPlayerShieldBlock: () => {
        recordAchievementStat((stats) => ({
          ...stats,
          shieldBlocks: stats.shieldBlocks + 1,
        }));
      },
      onRaceFinished: (standings, abilityLogs, weather) => {
        setLastStandings(standings);
        setLastAbilityLogs(abilityLogs);
        const ptsMap: Record<string, number> = {};
        for (const s of standings) {
          ptsMap[s.id] = s.totalPoints;
        }
        setChampionshipPoints(ptsMap);

        const playerRow = standings.find((s) => s.isPlayer);
        const wonRace = playerRow?.rank === 1;
        const isFinalRound =
          gameModeRef.current === 'CHAMPIONSHIP' &&
          roundIndexRef.current >= MAP_ORDER.length - 1;
        let wonChampionship = false;
        if (isFinalRound) {
          const overallSorted = [...standings].sort((a, b) => b.totalPoints - a.totalPoints);
          wonChampionship = overallSorted[0]?.isPlayer ?? false;
        }

        recordAchievementStat((stats) => ({
          ...stats,
          totalRaces: stats.totalRaces + 1,
          totalWins: stats.totalWins + (wonRace ? 1 : 0),
          championshipWins: stats.championshipWins + (wonChampionship ? 1 : 0),
          hardWins: stats.hardWins + (wonRace && soloDifficultyRef.current === 'HARD' ? 1 : 0),
          hardChampionshipWins:
            stats.hardChampionshipWins +
            (wonChampionship && soloDifficultyRef.current === 'HARD' ? 1 : 0),
          nightStormHardWins:
            stats.nightStormHardWins +
            (wonRace &&
            soloDifficultyRef.current === 'HARD' &&
            (weather === 'NIGHT' || weather === 'STORM')
              ? 1
              : 0),
        }));

        if (gameModeRef.current === 'DAILY_CHALLENGE' && playerRow) {
          const challenge = dailyChallengeRef.current;
          const { nextStore, newlyUnlocked, isNewBest } = recordDailyCompletion(
            dailyStoreRef.current,
            challenge.dateKey,
            playerRow.finishTime,
            playerRow.rank,
            challenge.targetTimeSec
          );
          dailyStoreRef.current = nextStore;
          setDailyStore(nextStore);
          setDailyResultMeta({
            leaderboardRank: null,
            targetTimeSec: challenge.targetTimeSec,
            newlyUnlocked,
            isNewBest,
          });

          fetch('/api/daily-challenge/submit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              dateKey: challenge.dateKey,
              playerId: nextStore.playerId,
              playerName: driverNameRef.current,
              bodyColor: equippedLiveryRef.current.bodyColor,
              finishTime: playerRow.finishTime,
              raceRank: playerRow.rank,
            }),
          })
            .then((r) => (r.ok ? r.json() : null))
            .then((data) => {
              if (!data) return;
              if (Array.isArray(data.leaderboard)) {
                setDailyLeaderboard(data.leaderboard);
              }
              if (typeof data.playerRank === 'number') {
                setDailyResultMeta((prev) =>
                  prev ? { ...prev, leaderboardRank: data.playerRank } : prev
                );
              }
            })
            .catch(() => {});
        } else {
          setDailyResultMeta(null);
        }

        const beatDailyTarget =
          gameModeRef.current === 'DAILY_CHALLENGE' &&
          Boolean(playerRow && playerRow.finishTime <= dailyChallengeRef.current.targetTimeSec);
        const earned = computeRaceCreditPayout({
          rank: playerRow?.rank ?? standings.length,
          wonChampionship,
          beatDailyTarget,
        });
        const nextGarage = awardGarageCredits(garageStoreRef.current, earned);
        garageStoreRef.current = nextGarage;
        setGarageStore(nextGarage);
        setLastCreditsEarned(earned);

        const raceUnlockedCars = evaluateAndGrantSecretCars(
          {
            wonRace,
            weather,
            difficulty: soloDifficultyRef.current,
            wonChampionship,
            beatDailyTarget,
            totalLaps: achievementStoreRef.current.stats.totalLaps,
            perfectLaps: achievementStoreRef.current.stats.perfectLaps,
            totalWins: achievementStoreRef.current.stats.totalWins,
            fireballHits: achievementStoreRef.current.stats.fireballHits,
            shieldBlocks: achievementStoreRef.current.stats.shieldBlocks,
            hardWins: achievementStoreRef.current.stats.hardWins,
            hardChampionshipWins: achievementStoreRef.current.stats.hardChampionshipWins,
            championshipWins: achievementStoreRef.current.stats.championshipWins,
            nightStormHardWins: achievementStoreRef.current.stats.nightStormHardWins,
          },
          nextGarage
        );
        if (raceUnlockedCars.length > 0) {
          setLastUnlockedCars((prev) => {
            const seen = new Set(prev.map((c) => c.id));
            return [...prev, ...raceUnlockedCars.filter((c) => !seen.has(c.id))];
          });
        }

        if (isFinalRound) {
          setPhase('CHAMPIONSHIP_OVER');
        } else {
          setPhase('ROUND_SUMMARY');
        }
      },
    });

    engineRef.current = engine;
    engine.startAttractMode('sunstone');

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [evaluateAndGrantSecretCars, readInputForEngine, recordAchievementStat]);

  // Initialize Multiplayer WebSocket client once
  useEffect(() => {
    const client = new MultiplayerClient({
      onStatusChange: (status) => {
        setMpStatus(status);
      },
      onRoomsList: (rooms) => {
        setMpPublicRooms(rooms);
      },
      onRoomUpdate: (room, localId) => {
        setMpError(null);
        setMpRoom(room);
        setMpLocalPlayerId(localId);

        if (room.phase === 'LOBBY') {
          setShowMpModal(true);
          setMpDraft(null);
          setMpFinishedRank(null);
          setPhase('TITLE_MENU');
        } else if (room.phase === 'CARD_DRAFT') {
          setShowMpModal(false);
          setMpFinishedRank(null);
          setPhase('CARD_DRAFT');
        }
      },
      onKicked: (message) => {
        clearAllInputs();
        setMpRoom(null);
        setMpLocalPlayerId('');
        setMpDraft(null);
        setMpFinishedRank(null);
        setMpError(message);
        setShowMpModal(true);
        setPhase('TITLE_MENU');
        engineRef.current?.startAttractMode('sunstone');
        client.requestRoomsList();
      },
      onDraftReceived: (draft) => {
        setShowMpModal(false);
        setMpDraft(draft);
        setMpFinishedRank(null);
        setPhase('CARD_DRAFT');
      },
      onRaceStart: (mapId, initialState) => {
        clearAllInputs();
        setShowMpModal(false);
        setMpDraft(null);
        setMpFinishedRank(null);
        setLastUnlockedCars([]);
        const myId = client.getPlayerId() || mpLocalPlayerIdRef.current;
        engineRef.current?.startMultiplayerRace(mapId, myId, initialState);
        setPhase('PLAYING');
      },
      onRaceState: (state) => {
        engineRef.current?.applyMultiplayerState(state);
        const myId = client.getPlayerId() || mpLocalPlayerIdRef.current;
        const myCar = state.cars.find((c) => c.id === myId);
        if (myCar?.finished) {
          setMpFinishedRank((prev) => prev ?? myCar.rank);
        }
      },
      onRaceEvents: (events) => {
        engineRef.current?.applyMultiplayerEvents(events);
      },
      onRaceFinished: (standings, room, abilityLogs) => {
        const myId = client.getPlayerId() || mpLocalPlayerIdRef.current;
        const tagged = standings.map((s) => ({
          ...s,
          isPlayer: s.id === myId,
        }));
        const taggedLogs = abilityLogs.map((entry) => ({
          ...entry,
          isPlayer: entry.carId === myId,
        }));
        const raceWeather = engineRef.current?.getWeather() ?? 'CLEAR';
        engineRef.current?.finishMultiplayerRace();
        setMpRoom(room);
        setLastStandings(tagged);
        setLastAbilityLogs(taggedLogs);
        setMpFinishedRank(null);

        const playerRow = tagged.find((s) => s.isPlayer);
        const wonRace = playerRow?.rank === 1;
        const isFinalRound = room.phase === 'CHAMPIONSHIP_OVER';
        let wonChampionship = false;
        if (isFinalRound) {
          const overallSorted = [...tagged].sort((a, b) => b.totalPoints - a.totalPoints);
          wonChampionship = overallSorted[0]?.isPlayer ?? false;
        }

        recordAchievementStat((stats) => ({
          ...stats,
          totalRaces: stats.totalRaces + 1,
          totalWins: stats.totalWins + (wonRace ? 1 : 0),
          championshipWins: stats.championshipWins + (wonChampionship ? 1 : 0),
        }));

        const earned = computeRaceCreditPayout({
          rank: playerRow?.rank ?? tagged.length,
          wonChampionship,
        });
        const nextGarage = awardGarageCredits(garageStoreRef.current, earned);
        garageStoreRef.current = nextGarage;
        setGarageStore(nextGarage);
        setLastCreditsEarned(earned);

        const raceUnlockedCars = evaluateAndGrantSecretCars(
          {
            wonRace,
            weather: raceWeather,
            wonChampionship,
          },
          nextGarage
        );
        setLastUnlockedCars(raceUnlockedCars);

        setPhase(isFinalRound ? 'CHAMPIONSHIP_OVER' : 'ROUND_SUMMARY');
      },
      onError: (msg) => {
        setMpError(msg);
      },
    });

    mpClientRef.current = client;
    if (initialRoomCode) {
      client.connect();
    }

    return () => {
      client.disconnect();
      mpClientRef.current = null;
    };
  }, [clearAllInputs, evaluateAndGrantSecretCars, initialRoomCode, recordAchievementStat]);

  // Multiplayer 30Hz input pump while racing
  useEffect(() => {
    if (!isMultiplayer || (phase !== 'PLAYING' && phase !== 'PAUSED')) return;
    const timer = window.setInterval(() => {
      const input =
        phaseRef.current === 'PLAYING'
          ? buildInputSnapshot(true)
          : {
              accelerate: false,
              brake: false,
              left: false,
              right: false,
              drift: false,
              autoGas: false,
              easyAssist: easyAssistRef.current,
              useSlotJustPressed: [false, false, false] as [boolean, boolean, boolean],
              useAnyJustPressed: false,
            };
      mpClientRef.current?.sendRaceInput(input);
    }, 33);
    return () => window.clearInterval(timer);
  }, [buildInputSnapshot, isMultiplayer, phase]);

  // Start single-player game flow: always prompt Easy / Normal / Hard selection first
  const beginGameFromTitle = useCallback(() => {
    soundRef.current?.playCardPick();
    setGameMode((prev) => (prev === 'DAILY_CHALLENGE' ? 'CHAMPIONSHIP' : prev));
    setDailyResultMeta(null);
    setRoundIndex(0);
    setOwnedActives([]);
    setPassiveLevels({});
    setChampionshipPoints({});
    setLastStandings([]);
    setPhase('SOLO_DIFFICULTY');
  }, []);

  const handleStartDailyChallenge = useCallback(() => {
    soundRef.current?.playCardPick();
    const challenge = dailyChallengeRef.current;
    const activesCopy = challenge.fixedActives.map((c) => ({ ...c, cooldownRemaining: 0 }));
    const passivesCopy = { ...challenge.fixedPassives };
    setShowDailyModal(false);
    setGameMode('DAILY_CHALLENGE');
    setSoloDifficulty(challenge.difficulty);
    setRoundIndex(0);
    setOwnedActives(activesCopy);
    setPassiveLevels(passivesCopy);
    setChampionshipPoints({});
    setLastStandings([]);
    setLastUnlockedCars([]);
    setDailyResultMeta(null);
    clearAllInputs();
    engineRef.current?.startRace(
      challenge.mapId,
      activesCopy,
      passivesCopy,
      {},
      challenge.difficulty,
      challenge.weather,
      {
        bodyColor: equippedLiveryRef.current.bodyColor,
        trimColor: equippedLiveryRef.current.trimColor,
        customLivery: equippedLiveryRef.current.customLivery,
        carModel: garageStoreRef.current.equippedCar,
        name: driverNameRef.current || 'You',
      }
    );
    setPhase('PLAYING');
  }, [clearAllInputs]);

  const handleSelectSoloDifficulty = useCallback((difficulty: AiDifficulty) => {
    soundRef.current?.playCardPick();
    setSoloDifficulty(difficulty);
    const choices = generateDraftChoices(0, [], {});
    setDraftChoices(choices);
    setPhase('CARD_DRAFT');
  }, []);

  // Global keyboard bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      if (phaseRef.current === 'TITLE_MENU') {
        if (showGarageModalRef.current) {
          if (e.code === 'Escape') {
            e.preventDefault();
            setShowGarageModal(false);
          }
          return;
        }
        if (showProfileModalRef.current) {
          if (e.code === 'Escape') {
            e.preventDefault();
            setShowProfileModal(false);
          }
          return;
        }
        if (showMpModalRef.current) {
          if (e.code === 'Escape' && !mpRoomRef.current) {
            e.preventDefault();
            setShowMpModal(false);
          }
          return;
        }
        if (showDailyModalRef.current) {
          if (e.code === 'Escape') {
            e.preventDefault();
            setShowDailyModal(false);
          }
          return;
        }
        if (showAchievementsModal) {
          if (e.code === 'Escape') {
            e.preventDefault();
            setShowAchievementsModal(false);
          }
          return;
        }
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          beginGameFromTitle();
        }
        return;
      }

      if (phaseRef.current === 'PLAYING') {
        if (e.code === 'Escape' || e.code === 'KeyP') {
          e.preventDefault();
          clearAllInputs();
          if (!isMultiplayerRef.current) {
            engineRef.current?.setPaused(true);
          }
          setPhase('PAUSED');
          return;
        }

        if (
          ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)
        ) {
          e.preventDefault();
        }

        if (!e.repeat) {
          if (e.code === 'Digit1') justPressedSlotsRef.current[0] = true;
          if (e.code === 'Digit2') justPressedSlotsRef.current[1] = true;
          if (e.code === 'Digit3') justPressedSlotsRef.current[2] = true;
          if (e.code === 'Space' || e.code === 'KeyE') justPressedAnyRef.current = true;
        }

        keysHeldRef.current.add(e.code);
      } else if (phaseRef.current === 'PAUSED') {
        if (e.code === 'Escape' || e.code === 'KeyP') {
          e.preventDefault();
          if (!isMultiplayerRef.current) {
            engineRef.current?.setPaused(false);
          }
          setPhase('PLAYING');
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysHeldRef.current.delete(e.code);
    };

    const onBlur = () => {
      clearAllInputs();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [beginGameFromTitle, clearAllInputs, showAchievementsModal]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const handleToggleMusic = useCallback(() => {
    setMusicEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('apex_deck_music_enabled', String(next));
      } catch {
        // Ignore storage error
      }
      soundRef.current?.setMusicEnabled(next);
      return next;
    });
  }, []);

  const handleCycleControlMode = useCallback(() => {
    setControlMode((prev) =>
      prev === 'AUTO' ? 'TOUCH' : prev === 'TOUCH' ? 'KEYBOARD' : 'AUTO'
    );
  }, []);

  const handlePickCard = useCallback(
    (cardId: CardId, replaceSlotIndex?: number) => {
      soundRef.current?.playCardPick();

      if (isMultiplayerRef.current) {
        mpClientRef.current?.pickDraftCard(cardId, replaceSlotIndex);
        return;
      }

      const def = CARDS[cardId];
      let nextActives = ownedActives.map((c) => ({ ...c, cooldownRemaining: 0 }));
      const nextPassives = { ...passiveLevels };

      if (def.kind === 'ACTIVE') {
        const existingIdx = nextActives.findIndex((c) => c.id === cardId);
        if (existingIdx !== -1) {
          nextActives[existingIdx] = {
            ...nextActives[existingIdx],
            level: Math.min(3, nextActives[existingIdx].level + 1),
          };
        } else if (replaceSlotIndex !== undefined && nextActives[replaceSlotIndex]) {
          nextActives[replaceSlotIndex] = { id: cardId, level: 1, cooldownRemaining: 0 };
        } else {
          nextActives = [...nextActives, { id: cardId, level: 1, cooldownRemaining: 0 }];
        }
      } else {
        nextPassives[cardId] = Math.min(3, (nextPassives[cardId] ?? 0) + 1);
      }

      setOwnedActives(nextActives);
      setPassiveLevels(nextPassives);
      setLastUnlockedCars([]);

      clearAllInputs();
      const mapToRace = gameMode === 'CHAMPIONSHIP' ? MAP_ORDER[roundIndex] : selectedQuickMap;
      engineRef.current?.startRace(
        mapToRace,
        nextActives,
        nextPassives,
        championshipPoints,
        soloDifficulty,
        undefined,
        {
          bodyColor: equippedLiveryRef.current.bodyColor,
          trimColor: equippedLiveryRef.current.trimColor,
          customLivery: equippedLiveryRef.current.customLivery,
          carModel: garageStoreRef.current.equippedCar,
          name: driverNameRef.current || 'You',
        }
      );
      setPhase('PLAYING');
    },
    [
      championshipPoints,
      clearAllInputs,
      gameMode,
      ownedActives,
      passiveLevels,
      roundIndex,
      selectedQuickMap,
      soloDifficulty,
    ]
  );

  const handleNextChampionshipRound = useCallback(() => {
    if (isMultiplayerRef.current) {
      mpClientRef.current?.requestNextRound();
      return;
    }
    const nextRound = roundIndex + 1;
    setRoundIndex(nextRound);
    const choices = generateDraftChoices(nextRound, ownedActives, passiveLevels);
    setDraftChoices(choices);
    setPhase('CARD_DRAFT');
  }, [ownedActives, passiveLevels, roundIndex]);

  const handleReplayQuickRace = useCallback(() => {
    if (isMultiplayerRef.current) {
      mpClientRef.current?.requestNextRound();
      return;
    }
    if (gameMode === 'DAILY_CHALLENGE') {
      handleStartDailyChallenge();
      return;
    }
    setLastUnlockedCars([]);
    clearAllInputs();
    engineRef.current?.startRace(
      selectedQuickMap,
      ownedActives,
      passiveLevels,
      {},
      soloDifficulty,
      undefined,
      {
        bodyColor: equippedLiveryRef.current.bodyColor,
        trimColor: equippedLiveryRef.current.trimColor,
        customLivery: equippedLiveryRef.current.customLivery,
        carModel: garageStoreRef.current.equippedCar,
        name: driverNameRef.current || 'You',
      }
    );
    setPhase('PLAYING');
  }, [
    clearAllInputs,
    gameMode,
    handleStartDailyChallenge,
    ownedActives,
    passiveLevels,
    selectedQuickMap,
    soloDifficulty,
  ]);

  const handleRestartCurrentRound = useCallback(() => {
    if (gameMode === 'DAILY_CHALLENGE') {
      handleStartDailyChallenge();
      return;
    }
    setLastUnlockedCars([]);
    clearAllInputs();
    engineRef.current?.startRace(
      activeMapId,
      ownedActives,
      passiveLevels,
      championshipPoints,
      soloDifficulty,
      undefined,
      {
        bodyColor: equippedLiveryRef.current.bodyColor,
        trimColor: equippedLiveryRef.current.trimColor,
        customLivery: equippedLiveryRef.current.customLivery,
        carModel: garageStoreRef.current.equippedCar,
        name: driverNameRef.current || 'You',
      }
    );
    setPhase('PLAYING');
  }, [
    activeMapId,
    championshipPoints,
    clearAllInputs,
    gameMode,
    handleStartDailyChallenge,
    ownedActives,
    passiveLevels,
    soloDifficulty,
  ]);

  const handleQuitToTitle = useCallback(() => {
    clearAllInputs();
    setDailyResultMeta(null);
    setGameMode((prev) => (prev === 'DAILY_CHALLENGE' ? 'CHAMPIONSHIP' : prev));
    if (isMultiplayerRef.current) {
      mpClientRef.current?.leaveRoom();
      setMpRoom(null);
      setMpLocalPlayerId('');
      setMpDraft(null);
      setMpFinishedRank(null);
      setShowMpModal(false);
    }
    engineRef.current?.startAttractMode(selectedQuickMap);
    setPhase('TITLE_MENU');
  }, [clearAllInputs, selectedQuickMap]);

  const touchCallbacks = useMemo(
    () => ({
      setSteerLeft: (v: boolean) => {
        touchHeldRef.current.left = v;
      },
      setSteerRight: (v: boolean) => {
        touchHeldRef.current.right = v;
      },
      setAccelerate: (v: boolean) => {
        touchHeldRef.current.accelerate = v;
      },
      setBrake: (v: boolean) => {
        touchHeldRef.current.brake = v;
      },
      setDrift: (v: boolean) => {
        touchHeldRef.current.drift = v;
      },
      triggerSlot: (idx: number) => {
        if (idx >= 0 && idx < 3) {
          justPressedSlotsRef.current[idx] = true;
        }
      },
    }),
    []
  );

  // Multiplayer helpers
  const handleOpenMultiplayer = useCallback(() => {
    setMpError(null);
    setShowMpModal(true);
    mpClientRef.current?.connect();
    mpClientRef.current?.requestRoomsList();
  }, []);

  const handleChangeDriverName = useCallback((name: string) => {
    setDriverName(name);
    try {
      localStorage.setItem('apex_deck_driver_name', name);
    } catch {
      // Ignore storage error
    }
    if (mpRoomRef.current) {
      mpClientRef.current?.updateProfile(
        name,
        liveryId,
        liveryId === 'custom' ? customLiveryRef.current : null,
        garageStoreRef.current.equippedCar
      );
    }
  }, [liveryId]);

  const handleChangeLiveryId = useCallback((id: string) => {
    setLiveryId(id);
    try {
      localStorage.setItem('apex_deck_driver_livery', id);
    } catch {
      // Ignore storage error
    }
    if (mpRoomRef.current) {
      mpClientRef.current?.updateProfile(
        driverName,
        id,
        id === 'custom' ? customLiveryRef.current : null,
        garageStoreRef.current.equippedCar
      );
    }
  }, [driverName]);

  const handleSaveProfile = useCallback(
    (params: {
      driverName: string;
      liveryId: string;
      customLivery: CustomLiveryData;
    }) => {
      setDriverName(params.driverName);
      setLiveryId(params.liveryId);
      setCustomLivery(params.customLivery);
      saveCustomLivery(params.customLivery);
      try {
        localStorage.setItem('apex_deck_driver_name', params.driverName);
        localStorage.setItem('apex_deck_driver_livery', params.liveryId);
      } catch {
        // Ignore storage error
      }
      if (mpRoomRef.current) {
        mpClientRef.current?.updateProfile(
          params.driverName,
          params.liveryId,
          params.liveryId === 'custom' ? params.customLivery : null,
          garageStoreRef.current.equippedCar
        );
      }
      setShowProfileModal(false);
    },
    []
  );

  const handlePurchaseCar = useCallback(
    (carId: CarModelId) => {
      const { nextStore, purchased } = purchaseCarModel(garageStoreRef.current, carId);
      if (purchased) {
        soundRef.current?.playGarageBuy();
      } else {
        soundRef.current?.playCardPick();
      }
      garageStoreRef.current = nextStore;
      setGarageStore(nextStore);
      if (purchased) {
        evaluateAndGrantSecretCars({}, nextStore);
      }
      if (mpRoomRef.current) {
        mpClientRef.current?.updateProfile(
          driverNameRef.current,
          liveryId,
          liveryId === 'custom' ? customLiveryRef.current : null,
          nextStore.equippedCar
        );
      }
    },
    [evaluateAndGrantSecretCars, liveryId]
  );

  const handleEquipCar = useCallback((carId: CarModelId) => {
    soundRef.current?.playCardPick();
    const nextStore = equipCarModel(garageStoreRef.current, carId);
    garageStoreRef.current = nextStore;
    setGarageStore(nextStore);
    if (mpRoomRef.current) {
      mpClientRef.current?.updateProfile(
        driverNameRef.current,
        liveryId,
        liveryId === 'custom' ? customLiveryRef.current : null,
        nextStore.equippedCar
      );
    }
  }, [liveryId]);

  const handleSprayPaint = useCallback((color: string) => {
    const nextLivery: CustomLiveryData = {
      baseColor: color.toLowerCase(),
      pixels: createEmptyPixels(),
    };
    setCustomLivery(nextLivery);
    setLiveryId('custom');
    saveCustomLivery(nextLivery);
    try {
      localStorage.setItem('apex_deck_driver_livery', 'custom');
    } catch {
      // Ignore storage error
    }
    if (mpRoomRef.current) {
      mpClientRef.current?.updateProfile(
        driverNameRef.current,
        'custom',
        nextLivery,
        garageStoreRef.current.equippedCar
      );
    }
  }, []);

  const handleOwnerUnlock = useCallback(async (secret: string) => {
    const response = await fetch('/api/owner/unlock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret }),
    });
    const result = (await response.json()) as {
      authorized?: boolean;
      error?: string;
    };
    if (!response.ok || result.authorized !== true) {
      throw new Error(result.error || `Owner unlock failed (${response.status}).`);
    }

    const nextGarage = grantAllGarageCars(garageStoreRef.current);
    garageStoreRef.current = nextGarage;
    setGarageStore(nextGarage);

    const { nextState: nextAchievements } = grantAllAchievements(
      achievementStoreRef.current
    );
    achievementStoreRef.current = nextAchievements;
    setAchievementStore(nextAchievements);
    try {
      localStorage.setItem(OWNER_ACHIEVEMENT_GRANT_KEY, 'true');
    } catch {
      // Keep the current-session owner grant even if persistence is unavailable.
    }
  }, []);

  const handleTriggerSecretVault = useCallback((): boolean => {
    const unlocked = evaluateAndGrantSecretCars({ vaultEasterEgg: true });
    if (unlocked.length > 0) {
      soundRef.current?.playAchievement();
      return true;
    }
    return false;
  }, [evaluateAndGrantSecretCars]);

  const mpHumanPlayers = mpRoom ? mpRoom.players.filter((p) => !p.isBot) : [];
  const mpMe = mpHumanPlayers.find((p) => p.id === mpLocalPlayerId);
  const mpIsHost = Boolean(mpMe?.isHost);
  const mpPickedCount = mpHumanPlayers.filter((p) => p.pickedCard).length;

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#0b1017] touch-surface">
      {/* Isolated 60fps Game Viewport Canvas */}
      <div className="absolute inset-0 w-full h-full">
        <canvas ref={canvasRef} className="block w-full h-full touch-surface" />
      </div>

      {/* Title Screen */}
      {phase === 'TITLE_MENU' && (
        <TitleScreen
          selectedMode={gameMode === 'DAILY_CHALLENGE' ? 'CHAMPIONSHIP' : gameMode}
          onSelectMode={setGameMode}
          selectedMap={selectedQuickMap}
          onSelectMap={(mapId) => {
            setSelectedQuickMap(mapId);
            engineRef.current?.startAttractMode(mapId);
          }}
          controlMode={controlMode}
          onCycleControlMode={handleCycleControlMode}
          muted={muted}
          onToggleMute={handleToggleMute}
          musicEnabled={musicEnabled}
          onToggleMusic={handleToggleMusic}
          unlockedCount={Object.keys(achievementStore.unlocked).length}
          totalAchievements={ACHIEVEMENTS.length}
          onOpenAchievements={() => setShowAchievementsModal(true)}
          onOpenDailyChallenge={() => {
            fetchDailyChallengeData();
            setShowDailyModal(true);
          }}
          dailyCompletedToday={dailyStore.completedDates.includes(dailyChallenge.dateKey)}
          driverName={driverName}
          liveryColor={equippedLivery.bodyColor}
          credits={garageStore.credits}
          equippedCarName={getCarModelDef(garageStore.equippedCar).name}
          onOpenGarage={() => setShowGarageModal(true)}
          onOpenProfile={() => setShowProfileModal(true)}
          onOpenMultiplayer={handleOpenMultiplayer}
          onStart={beginGameFromTitle}
        />
      )}

      {/* Daily Challenge Hub & Leaderboard */}
      {showDailyModal && (
        <DailyChallengeModal
          challenge={dailyChallenge}
          leaderboard={dailyLeaderboard}
          loadingLeaderboard={loadingDailyBoard}
          dailyStore={dailyStore}
          equippedLiveryId={liveryId}
          onSelectLivery={handleChangeLiveryId}
          onRefreshLeaderboard={fetchDailyChallengeData}
          onStartRace={handleStartDailyChallenge}
          onClose={() => setShowDailyModal(false)}
        />
      )}

      {/* Online Multiplayer Hub & Waiting Lobby */}
      {showMpModal && (
        <MultiplayerLobbyModal
          connectionStatus={mpStatus}
          room={mpRoom}
          localPlayerId={mpLocalPlayerId}
          publicRooms={mpPublicRooms}
          initialJoinCode={initialRoomCode}
          errorMessage={mpError}
          playerName={driverName}
          liveryId={liveryId}
          customLivery={customLivery}
          carModel={garageStore.equippedCar}
          extraLiveries={unlockedRewardLiveries}
          onChangePlayerName={handleChangeDriverName}
          onChangeLiveryId={handleChangeLiveryId}
          onOpenProfileEditor={() => setShowProfileModal(true)}
          onRefreshRooms={() => mpClientRef.current?.requestRoomsList()}
          onCreateRoom={({ mode, mapId, fillAiBots }) => {
            setMpError(null);
            mpClientRef.current?.createRoom({
              playerName: driverName,
              liveryId,
              customLivery: liveryId === 'custom' ? customLivery : null,
              carModel: garageStore.equippedCar,
              mode,
              mapId,
              fillAiBots,
            });
          }}
          onJoinRoom={(code) => {
            setMpError(null);
            mpClientRef.current?.joinRoom({
              code,
              playerName: driverName,
              liveryId,
              customLivery: liveryId === 'custom' ? customLivery : null,
              carModel: garageStore.equippedCar,
            });
          }}
          onLeaveRoom={handleQuitToTitle}
          onToggleReady={(ready) => mpClientRef.current?.setReady(ready)}
          onUpdateRoomSettings={(settings) => mpClientRef.current?.updateRoomSettings(settings)}
          onKickPlayer={(targetPlayerId) => mpClientRef.current?.kickPlayer(targetPlayerId)}
          onSetPlayerTeam={(targetPlayerId, team) =>
            mpClientRef.current?.setPlayerTeam(targetPlayerId, team)
          }
          onStartRace={() => mpClientRef.current?.startRoomRace()}
          onClose={() => {
            setMpError(null);
            setShowMpModal(false);
          }}
        />
      )}

      {/* Solo Difficulty Selection (Required before Solo Mode) */}
      {phase === 'SOLO_DIFFICULTY' && (
        <SoloDifficultyModal
          mode={gameMode}
          firstMap={TRACK_MAPS[gameMode === 'CHAMPIONSHIP' ? MAP_ORDER[0] : selectedQuickMap]}
          onSelectDifficulty={handleSelectSoloDifficulty}
          onBack={() => setPhase('TITLE_MENU')}
        />
      )}

      {/* Pre-Round Ability Card Draft */}
      {phase === 'CARD_DRAFT' && (
        <CardDraftModal
          roundNumber={
            mpDraft
              ? mpDraft.roundIndex + 1
              : gameMode === 'CHAMPIONSHIP'
                ? roundIndex + 1
                : 1
          }
          totalRounds={
            mpDraft
              ? mpDraft.totalRounds
              : gameMode === 'CHAMPIONSHIP'
                ? MAP_ORDER.length
                : 1
          }
          nextMap={mpDraft ? TRACK_MAPS[mpDraft.mapId] : activeMap}
          choices={mpDraft ? mpDraft.choices : draftChoices}
          ownedActives={mpDraft ? mpDraft.ownedActives : ownedActives}
          passiveLevels={mpDraft ? mpDraft.passiveLevels : passiveLevels}
          onPickCard={handlePickCard}
          draftDeadlineMs={mpRoom?.draftDeadlineMs ?? mpDraft?.deadlineMs}
          mpPickedCount={isMultiplayer ? mpPickedCount : undefined}
          mpTotalHumans={isMultiplayer ? mpHumanPlayers.length : undefined}
          mpHasPicked={isMultiplayer ? Boolean(mpMe?.pickedCard) : undefined}
        />
      )}

      {/* Active Race HUD & PC/Mobile Controls */}
      {(phase === 'PLAYING' || phase === 'PAUSED') && (
        <GameHud
          hud={hud}
          mapId={activeMapId}
          roundLabel={
            isMultiplayer
              ? (() => {
                  const base =
                    mpRoom.mode === 'CHAMPIONSHIP'
                      ? `R${mpRoom.roundIndex + 1}/${MAP_ORDER.length} · ${activeMap.name}`
                      : activeMap.name;
                  const modeTag = mpRoom.matchMode === 'FFA' ? 'FFA' : mpRoom.matchMode;
                  const teamTag = mpMe?.team
                    ? ` · ${mpMe.team === 'BLUE' ? 'Blue' : 'Red'}`
                    : '';
                  return `${base} · ${modeTag}${teamTag}`;
                })()
                : gameMode === 'DAILY_CHALLENGE'
                  ? `Daily · ${activeMap.name} · ${soloDifficulty[0] + soloDifficulty.slice(1).toLowerCase()}`
                  : gameMode === 'CHAMPIONSHIP'
                    ? `R${roundIndex + 1}/${MAP_ORDER.length} · ${activeMap.name} · ${soloDifficulty[0] + soloDifficulty.slice(1).toLowerCase()}`
                    : `${activeMap.name} · ${soloDifficulty[0] + soloDifficulty.slice(1).toLowerCase()}`
          }
          roomCode={mpRoom?.code ?? null}
          finishedRank={isMultiplayer ? mpFinishedRank : null}
          showTouchControls={showTouchControls}
          controlMode={controlMode}
          onCycleControlMode={handleCycleControlMode}
          autoGas={autoGas}
          onToggleAutoGas={() => setAutoGasOverride(!autoGas)}
          easyAssist={easyAssist}
          onToggleEasyAssist={() => setEasyAssist((prev) => !prev)}
          muted={muted}
          onToggleMute={handleToggleMute}
          musicEnabled={musicEnabled}
          onToggleMusic={handleToggleMusic}
          onPause={() => {
            clearAllInputs();
            if (!isMultiplayer) {
              engineRef.current?.setPaused(true);
            }
            setPhase('PAUSED');
          }}
          touchCallbacks={touchCallbacks}
        />
      )}

      {/* Pause / Live Race Menu Modal */}
      {phase === 'PAUSED' && (
        <PauseModal
          mapName={activeMap.name}
          isMultiplayer={isMultiplayer}
          onResume={() => {
            if (!isMultiplayer) {
              engineRef.current?.setPaused(false);
            }
            setPhase('PLAYING');
          }}
          onRestartRound={handleRestartCurrentRound}
          onQuitToTitle={handleQuitToTitle}
        />
      )}

      {/* Round Complete Summary */}
      {phase === 'ROUND_SUMMARY' && (
        <RoundSummaryModal
          mode={mpRoom ? mpRoom.mode : gameMode}
          roundNumber={(mpRoom ? mpRoom.roundIndex : roundIndex) + 1}
          totalRounds={MAP_ORDER.length}
          map={activeMap}
          standings={lastStandings}
          abilityLogs={lastAbilityLogs}
          dailyMeta={gameMode === 'DAILY_CHALLENGE' ? dailyResultMeta : null}
          creditsEarned={lastCreditsEarned}
          totalCredits={garageStore.credits}
          newlyUnlockedCars={lastUnlockedCars}
          isMultiplayer={isMultiplayer}
          isHost={isMultiplayer ? mpIsHost : true}
          onNextRound={handleNextChampionshipRound}
          onReplay={handleReplayQuickRace}
          onOpenDailyLeaderboard={() => {
            handleQuitToTitle();
            fetchDailyChallengeData();
            setShowDailyModal(true);
          }}
          onQuitToTitle={handleQuitToTitle}
        />
      )}

      {/* Final 5-Map Championship Podium */}
      {phase === 'CHAMPIONSHIP_OVER' && (
        <ChampionshipOverModal
          map={activeMap}
          standings={lastStandings}
          abilityLogs={lastAbilityLogs}
          creditsEarned={lastCreditsEarned}
          totalCredits={garageStore.credits}
          newlyUnlockedCars={lastUnlockedCars}
          isMultiplayer={isMultiplayer}
          isHost={isMultiplayer ? mpIsHost : true}
          onPlayAgain={isMultiplayer ? handleNextChampionshipRound : beginGameFromTitle}
          onQuitToTitle={handleQuitToTitle}
        />
      )}

      {/* Achievements / Milestones Modal */}
      {showAchievementsModal && (
        <AchievementsModal
          store={achievementStore}
          onClose={() => setShowAchievementsModal(false)}
          onReset={() => {
            const fresh = resetAchievementStore();
            achievementStoreRef.current = fresh;
            setAchievementStore(fresh);
          }}
        />
      )}

      {/* Custom Car Garage (Cosmetic Chassis Showroom) */}
      {showGarageModal && (
        <GarageModal
          garageStore={garageStore}
          bodyColor={equippedLivery.bodyColor}
          trimColor={equippedLivery.trimColor}
          customLivery={equippedLivery.customLivery}
          driverName={driverName}
          onPurchaseCar={handlePurchaseCar}
          onEquipCar={handleEquipCar}
          onSprayPaint={handleSprayPaint}
          onTriggerSecretVault={handleTriggerSecretVault}
          onOwnerUnlock={handleOwnerUnlock}
          onOpenPaintStudio={() => {
            setShowGarageModal(false);
            setShowProfileModal(true);
          }}
          onClose={() => setShowGarageModal(false)}
        />
      )}

      {/* Driver Profile & Pixel-Art Livery Editor */}
      {showProfileModal && (
        <ProfileSettingsModal
          driverName={driverName}
          liveryId={liveryId}
          customLivery={customLivery}
          carModel={garageStore.equippedCar}
          extraLiveries={unlockedRewardLiveries}
          onSaveProfile={handleSaveProfile}
          onClose={() => setShowProfileModal(false)}
        />
      )}

      {/* Achievement & Secret Car Unlocked Notification Overlay */}
      <AchievementToast toast={activeToast} />
    </main>
  );
}
