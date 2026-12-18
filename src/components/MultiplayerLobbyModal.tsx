import { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  Crown,
  Link2,
  Palette,
  Play,
  RefreshCw,
  UserX,
  Users,
  X,
} from 'lucide-react';
import { MAP_ORDER, TRACK_MAPS, getCompiledTrack } from '../game/maps';
import type { MpConnectionStatus } from '../game/multiplayerClient';
import { RIVAL_PROFILES } from '../game/rivals';
import {
  CAR_LIVERIES,
  type CarLivery,
  type CarModelId,
  type CustomLiveryData,
  type GameMode,
  type MapId,
  type PartyMatchMode,
  type PublicRoomSummary,
  type RoomSnapshot,
  type TeamSide,
} from '../game/types';
import { CarPreviewCanvas } from './CarPreviewCanvas';

function getMatchModeOptions(humanCount: number): Array<{
  id: PartyMatchMode;
  label: string;
  desc: string;
}> {
  if (humanCount <= 1) {
    return [
      { id: '1v1', label: '1v1', desc: 'You vs 1 AI Rival' },
      { id: '2v2', label: '2v2', desc: 'You + Bot vs 2 AI' },
      { id: 'FFA', label: '4-Car FFA', desc: 'You vs 3 AI Rivals' },
    ];
  }
  if (humanCount === 2) {
    return [
      { id: '1v1', label: '1v1', desc: '2 Players Head-to-Head' },
      { id: '2v2', label: '2v2', desc: '2 Players vs 2 AI Rivals' },
    ];
  }
  if (humanCount === 3) {
    return [
      { id: 'FFA', label: '1v1v1', desc: '3 Players Free-For-All' },
      { id: '2v2', label: '2v2', desc: '2v2 Teams (1 AI Fill)' },
      { id: '3v3', label: '3v3', desc: '3 Players vs 3 AI Rivals' },
    ];
  }
  return [
    { id: 'FFA', label: '1v1v1v1', desc: '4 Players Free-For-All' },
    { id: '2v2', label: '2v2', desc: '2 Players vs 2 Players' },
    { id: '4v4', label: '4v4', desc: '4 Players vs 4 AI Rivals' },
  ];
}

interface MultiplayerLobbyModalProps {
  connectionStatus: MpConnectionStatus;
  room: RoomSnapshot | null;
  localPlayerId: string;
  publicRooms: PublicRoomSummary[];
  initialJoinCode?: string;
  errorMessage: string | null;
  playerName: string;
  liveryId: string;
  customLivery: CustomLiveryData;
  carModel?: CarModelId;
  extraLiveries?: CarLivery[];
  onChangePlayerName: (name: string) => void;
  onChangeLiveryId: (id: string) => void;
  onOpenProfileEditor: () => void;
  onRefreshRooms: () => void;
  onCreateRoom: (params: {
    mode: GameMode;
    mapId: MapId;
    fillAiBots: boolean;
  }) => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onToggleReady: (ready: boolean) => void;
  onUpdateRoomSettings: (settings: {
    mode?: GameMode;
    matchMode?: PartyMatchMode;
    mapId?: MapId;
    fillAiBots?: boolean;
  }) => void;
  onKickPlayer: (targetPlayerId: string) => void;
  onSetPlayerTeam: (targetPlayerId: string, team: TeamSide) => void;
  onStartRace: () => void;
  onClose: () => void;
}

export function MultiplayerLobbyModal({
  connectionStatus,
  room,
  localPlayerId,
  publicRooms,
  initialJoinCode,
  errorMessage,
  playerName,
  liveryId,
  customLivery,
  carModel = 'apex_gt',
  extraLiveries = [],
  onChangePlayerName,
  onChangeLiveryId,
  onOpenProfileEditor,
  onRefreshRooms,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onToggleReady,
  onUpdateRoomSettings,
  onKickPlayer,
  onSetPlayerTeam,
  onStartRace,
  onClose,
}: MultiplayerLobbyModalProps) {
  const [createMode, setCreateMode] = useState<GameMode>('CHAMPIONSHIP');
  const [createMapId, setCreateMapId] = useState<MapId>('sunstone');
  const [createFillBots, setCreateFillBots] = useState(true);
  const [joinCode, setJoinCode] = useState(initialJoinCode ?? '');
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);
  const refreshRequestedRef = useRef(false);
  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (initialJoinCode) {
      setJoinCode(initialJoinCode);
    }
  }, [initialJoinCode]);

  useEffect(
    () => () => {
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    },
    []
  );

  useEffect(() => {
    if (room) {
      refreshRequestedRef.current = false;
    } else if (!refreshRequestedRef.current) {
      refreshRequestedRef.current = true;
      onRefreshRooms();
    }
  }, [room, onRefreshRooms]);

  const handleCopy = async (kind: 'code' | 'link') => {
    if (!room) return;
    const text =
      kind === 'code'
        ? room.code
        : `${window.location.origin}${window.location.pathname}?room=${room.code}`;
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        copied = true;
      } else {
        const textarea = document.createElement('textarea');
        try {
          textarea.value = text;
          textarea.style.position = 'fixed';
          textarea.style.opacity = '0';
          document.body.appendChild(textarea);
          textarea.select();
          copied = document.execCommand('copy');
        } finally {
          textarea.remove();
        }
      }
    } catch {
      copied = false;
    }

    if (!copied) return;

    setCopiedType(kind);
    if (copiedTimerRef.current !== null) {
      window.clearTimeout(copiedTimerRef.current);
    }
    copiedTimerRef.current = window.setTimeout(() => {
      setCopiedType(null);
      copiedTimerRef.current = null;
    }, 1800);
  };

  const humanPlayers = room ? room.players.filter((p) => !p.isBot) : [];
  const botPlayers = room ? room.players.filter((p) => p.isBot) : [];
  const me = humanPlayers.find((p) => p.id === localPlayerId);
  const isHost = Boolean(me?.isHost);
  const totalCarsInRoom = room ? room.players.length : 0;
  const matchModeOptions = getMatchModeOptions(humanPlayers.length);
  const activeMatchOption =
    matchModeOptions.find((o) => o.id === room?.matchMode) ?? matchModeOptions[0];

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0b1017]/92 p-4 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-4xl my-auto rounded-2xl bg-slate-900 border border-slate-700/90 p-5 sm:p-7 animate-pop-in">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-3 mb-5 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-400/40 flex items-center justify-center text-sky-400 shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold italic text-white leading-none">
                {room ? `Race Room · ${room.code}` : 'Online Multiplayer'}
              </h2>
              <div className="flex items-center gap-2 mt-1 text-xs text-slate-400">
                <span
                  className={`inline-block w-2 h-2 rounded-sm ${
                    connectionStatus === 'connected'
                      ? 'bg-emerald-400'
                      : connectionStatus === 'connecting'
                        ? 'bg-amber-400'
                        : 'bg-rose-400'
                  }`}
                />
                <span>
                  {connectionStatus === 'connected'
                    ? 'Live Server Connected'
                    : connectionStatus === 'connecting'
                      ? 'Connecting to Race Server...'
                      : 'Reconnecting...'}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={room ? onLeaveRoom : onClose}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 border border-slate-700 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>{room ? 'Leave Room' : 'Back'}</span>
          </button>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div className="mb-4 px-4 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs sm:text-sm font-medium text-rose-300">
            {errorMessage}
          </div>
        )}

        {/* Driver Name & Car Livery Row */}
        <div className="mb-5 p-4 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex-1 max-w-xs">
            <label className="block text-[11px] font-semibold text-slate-400 mb-1.5">
              Driver Name
            </label>
            <input
              type="text"
              maxLength={14}
              value={playerName}
              onChange={(e) => onChangePlayerName(e.target.value)}
              placeholder="Your name"
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm font-semibold text-white focus:outline-none focus:border-emerald-400"
            />
          </div>

          <div>
            <div className="text-[11px] font-semibold text-slate-400 mb-1.5">
              Car Livery
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onChangeLiveryId('custom')}
                title="Custom Pixel-Art Livery"
                className={`h-8 px-2 rounded-lg border-2 flex items-center gap-1.5 transition-all cursor-pointer ${
                  liveryId === 'custom'
                    ? 'border-emerald-400 bg-emerald-500/15 text-emerald-300'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                }`}
              >
                <CarPreviewCanvas
                  carModel={carModel}
                  bodyColor={customLivery.baseColor}
                  trimColor="#ffffff"
                  customLivery={customLivery}
                  width={34}
                  height={20}
                  scale={0.62}
                  showAsphalt={false}
                />
                <span className="text-[11px] font-bold">Custom</span>
              </button>

              {[...CAR_LIVERIES, ...extraLiveries].map((liv) => {
                const active = liv.id === liveryId;
                const isDarkBody = liv.bodyColor.toLowerCase() === '#1e293b';
                return (
                  <button
                    key={liv.id}
                    type="button"
                    onClick={() => onChangeLiveryId(liv.id)}
                    title={liv.label}
                    className={`w-8 h-8 rounded-lg border-2 flex items-center justify-center transition-all cursor-pointer ${
                      active ? 'border-white scale-110' : 'border-slate-700 opacity-80 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: liv.bodyColor }}
                  >
                    {active && (
                      <Check
                        className={`w-4 h-4 stroke-[3] ${
                          isDarkBody ? 'text-emerald-400' : 'text-slate-950'
                        }`}
                      />
                    )}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={onOpenProfileEditor}
                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-semibold text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title="Open Pixel-Art Livery Editor"
              >
                <Palette className="w-3.5 h-3.5 text-emerald-400" />
                <span>Paint Livery</span>
              </button>
            </div>
          </div>
        </div>

        {/* Either HUB (Create / Join) or ACTIVE ROOM LOBBY */}
        {!room ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Create Room Panel */}
            <div className="rounded-xl bg-slate-950/60 border border-slate-800 p-4 sm:p-5 flex flex-col justify-between">
              <div>
                <h3 className="font-display text-xl font-bold text-white mb-3">
                  Host a New Room
                </h3>

                {/* Mode toggle */}
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-900 border border-slate-800 mb-3">
                  <button
                    type="button"
                    onClick={() => setCreateMode('CHAMPIONSHIP')}
                    className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      createMode === 'CHAMPIONSHIP'
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    5-Round Grand Prix
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreateMode('QUICK_RACE')}
                    className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      createMode === 'QUICK_RACE'
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Single Map Race
                  </button>
                </div>

                {createMode === 'QUICK_RACE' && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 mb-3">
                    {MAP_ORDER.map((id) => {
                      const map = TRACK_MAPS[id];
                      const selected = createMapId === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setCreateMapId(id)}
                          className={`px-2.5 py-2 rounded-lg border text-left text-xs font-medium transition-colors cursor-pointer truncate ${
                            selected
                              ? 'bg-slate-800 border-emerald-400 text-white'
                              : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {map.name}
                        </button>
                      );
                    })}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setCreateFillBots((v) => !v)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg border text-xs font-medium mb-4 transition-colors cursor-pointer ${
                    createFillBots
                      ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
                      : 'bg-slate-900 border-slate-800 text-slate-400'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <Bot className="w-4 h-4" />
                    Fill empty grid slots with AI rivals
                  </span>
                  <span className="font-mono-num font-bold">
                    {createFillBots ? 'ON' : 'OFF'}
                  </span>
                </button>
              </div>

              <button
                type="button"
                onClick={() =>
                  onCreateRoom({
                    mode: createMode,
                    mapId: createMapId,
                    fillAiBots: createFillBots,
                  })
                }
                className="w-full py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display text-lg font-extrabold tracking-wide transition-colors cursor-pointer"
              >
                Create Race Room
              </button>
            </div>

            {/* Join Room + Open Rooms Panel */}
            <div className="rounded-xl bg-slate-950/60 border border-slate-800 p-4 sm:p-5 flex flex-col justify-between">
              <div>
                <h3 className="font-display text-xl font-bold text-white mb-3">
                  Join by Room Code
                </h3>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (joinCode.trim().length === 4) {
                      onJoinRoom(joinCode.trim().toUpperCase());
                    }
                  }}
                  className="flex items-center gap-2 mb-4"
                >
                  <input
                    type="text"
                    maxLength={4}
                    value={joinCode}
                    onChange={(e) =>
                      setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                    }
                    placeholder="CODE"
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 font-mono-num text-lg font-bold tracking-[0.25em] text-white uppercase text-center focus:outline-none focus:border-sky-400"
                  />
                  <button
                    type="submit"
                    disabled={joinCode.trim().length !== 4}
                    className="px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed"
                  >
                    Join
                  </button>
                </form>

                {/* Open Public Rooms */}
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-400">
                    Open Rooms ({publicRooms.length})
                  </span>
                  <button
                    type="button"
                    onClick={onRefreshRooms}
                    className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Refresh</span>
                  </button>
                </div>

                <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                  {publicRooms.length === 0 ? (
                    <div className="px-3 py-5 rounded-xl bg-slate-900/70 border border-slate-800/80 text-center text-xs text-slate-500">
                      No open rooms waiting right now. Host one or enter a friend&apos;s code.
                    </div>
                  ) : (
                    publicRooms.map((r) => (
                      <div
                        key={r.code}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-900 border border-slate-800"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono-num text-xs font-bold text-emerald-400">
                              {r.code}
                            </span>
                            <span className="text-xs font-semibold text-white truncate">
                              {r.hostName}&apos;s Room
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {r.mode === 'CHAMPIONSHIP' ? 'Grand Prix' : TRACK_MAPS[r.mapId].name} ·{' '}
                            {r.playerCount}/{r.maxPlayers} players
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onJoinRoom(r.code)}
                          className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold shrink-0 cursor-pointer"
                        >
                          Join
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* ACTIVE ROOM WAITING LOBBY */
          <div>
            {/* Invite Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 mb-5">
              <div>
                <div className="text-[11px] font-semibold text-emerald-300">
                  Share Room Code with Friends
                </div>
                <div className="font-mono-num text-2xl font-extrabold tracking-[0.25em] text-white">
                  {room.code}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy('code')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
                >
                  {copiedType === 'code' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedType === 'code' ? 'Copied Code' : 'Copy Code'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy('link')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
                >
                  {copiedType === 'link' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Link2 className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedType === 'link' ? 'Copied Link' : 'Copy Invite Link'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 mb-5">
              {/* Starting Grid Roster */}
              <div className="md:col-span-7 rounded-xl bg-slate-950/60 border border-slate-800 p-4">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold text-slate-400">
                    Party Roster ({humanPlayers.length}/4 Players · {totalCarsInRoom} Cars on Grid)
                  </span>
                  {room.matchMode === '2v2' && isHost && humanPlayers.length >= 3 && (
                    <span className="text-[11px] text-sky-400">Click team to swap</span>
                  )}
                </div>

                <div className="space-y-2">
                  {[0, 1, 2, 3].map((slotIdx) => {
                    const p = humanPlayers[slotIdx];
                    if (!p) {
                      return (
                        <div
                          key={`open_${slotIdx}`}
                          className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-900/40 border border-dashed border-slate-800 text-xs text-slate-500"
                        >
                          <span>Party Slot #{slotIdx + 1} · Open for Player</span>
                        </div>
                      );
                    }
                    const isMe = p.id === localPlayerId;
                    const canSwapTeam =
                      isHost && room.matchMode === '2v2' && humanPlayers.length >= 3;
                    return (
                      <div
                        key={p.id}
                        className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border ${
                          isMe
                            ? 'bg-emerald-500/10 border-emerald-500/40'
                            : 'bg-slate-900 border-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <CarPreviewCanvas
                            carModel={p.carModel ?? 'apex_gt'}
                            bodyColor={p.bodyColor}
                            trimColor={p.trimColor}
                            customLivery={p.customLivery}
                            carNumber={p.number}
                            width={40}
                            height={22}
                            scale={0.72}
                            showAsphalt={false}
                            className="shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-sm font-bold text-white truncate">
                                {p.name}
                              </span>
                              {isMe && (
                                <span className="text-[10px] font-bold text-emerald-400">
                                  (YOU)
                                </span>
                              )}
                              {p.isHost && <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {p.team && (
                            <button
                              type="button"
                              disabled={!canSwapTeam}
                              onClick={() =>
                                onSetPlayerTeam(p.id, p.team === 'BLUE' ? 'RED' : 'BLUE')
                              }
                              title={canSwapTeam ? 'Switch player team' : undefined}
                              className={`px-2 py-1 rounded-md text-[11px] font-bold font-mono-num border ${
                                p.team === 'BLUE'
                                  ? 'bg-sky-500/15 border-sky-400/50 text-sky-300'
                                  : 'bg-rose-500/15 border-rose-400/50 text-rose-300'
                              } ${canSwapTeam ? 'hover:brightness-125 cursor-pointer' : 'cursor-default'}`}
                            >
                              {p.team === 'BLUE' ? 'BLUE' : 'RED'}
                            </button>
                          )}

                          <span
                            className={`text-xs font-bold font-mono-num ${
                              p.isHost
                                ? 'text-amber-400'
                                : p.ready
                                  ? 'text-emerald-400'
                                  : 'text-slate-400'
                            }`}
                          >
                            {p.isHost ? 'HOST' : p.ready ? 'READY' : 'WAITING'}
                          </span>

                          {isHost && !isMe && (
                            <button
                              type="button"
                              onClick={() => onKickPlayer(p.id)}
                              title={`Kick ${p.name} from party`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500 hover:text-white border border-rose-500/40 text-[11px] font-bold text-rose-300 transition-colors cursor-pointer"
                            >
                              <UserX className="w-3.5 h-3.5" />
                              <span>Kick</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {/* AI Rivals added by active Match Mode */}
                  {botPlayers.length > 0 && (
                    <div className="pt-2 mt-2 border-t border-slate-800/80">
                      <div className="text-[11px] font-semibold text-slate-500 mb-1.5">
                        AI Rivals ({botPlayers.length})
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {botPlayers.map((bot) => {
                          const profile = bot.rivalPersonality
                            ? RIVAL_PROFILES[bot.rivalPersonality]
                            : null;
                          return (
                            <div
                              key={bot.id}
                              className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-900/70 border border-slate-800/80 text-xs"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className="w-3 h-3 rounded-sm shrink-0"
                                  style={{ backgroundColor: bot.bodyColor }}
                                />
                                <Bot className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                <span className="text-slate-300 font-medium truncate">
                                  {bot.name}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                {profile && (
                                  <span
                                    className="text-[10px] font-semibold"
                                    style={{ color: profile.accentHex }}
                                  >
                                    {profile.label}
                                  </span>
                                )}
                                {bot.team && (
                                  <span
                                    className={`text-[10px] font-bold font-mono-num ${
                                      bot.team === 'BLUE' ? 'text-sky-400' : 'text-rose-400'
                                    }`}
                                  >
                                    {bot.team}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Room Settings Summary / Host Controls */}
              <div className="md:col-span-5 rounded-xl bg-slate-950/60 border border-slate-800 p-4 flex flex-col justify-between">
                <div>
                  <div className="text-xs font-semibold text-slate-400 mb-2">
                    Match Mode {isHost ? '(Host Chooses)' : ''}
                  </div>

                  {/* Dynamic Match Mode Selector (1v1 / 2v2 / 3v3 / 4v4 / FFA) */}
                  {isHost ? (
                    <div className="mb-3">
                      <div
                        className={`grid gap-1.5 p-1 rounded-xl bg-slate-900 border border-slate-800 ${
                          matchModeOptions.length === 2 ? 'grid-cols-2' : 'grid-cols-3'
                        }`}
                      >
                        {matchModeOptions.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => onUpdateRoomSettings({ matchMode: opt.id })}
                            className={`py-2 px-2 rounded-lg text-xs font-extrabold font-mono-num transition-colors cursor-pointer ${
                              room.matchMode === opt.id
                                ? 'bg-sky-500 text-slate-950'
                                : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                      <div className="mt-1.5 text-[11px] text-slate-400">
                        {activeMatchOption.desc}
                        {['2v2', '3v3', '4v4'].includes(room.matchMode)
                          ? ' · Friendly fire OFF'
                          : ''}
                      </div>
                    </div>
                  ) : (
                    <div className="mb-3 px-3 py-2 rounded-lg bg-slate-900 border border-slate-800">
                      <div className="text-sm font-extrabold font-mono-num text-sky-400">
                        {activeMatchOption.label}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {activeMatchOption.desc}
                      </div>
                    </div>
                  )}

                  <div className="text-xs font-semibold text-slate-400 mb-2">
                    Race Format
                  </div>

                  {isHost ? (
                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-900 border border-slate-800 mb-3">
                      <button
                        type="button"
                        onClick={() => onUpdateRoomSettings({ mode: 'CHAMPIONSHIP' })}
                        className={`py-1.5 px-2 rounded-lg text-xs font-semibold cursor-pointer ${
                          room.mode === 'CHAMPIONSHIP'
                            ? 'bg-emerald-500 text-slate-950'
                            : 'text-slate-300'
                        }`}
                      >
                        5-Map GP
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateRoomSettings({ mode: 'QUICK_RACE' })}
                        className={`py-1.5 px-2 rounded-lg text-xs font-semibold cursor-pointer ${
                          room.mode === 'QUICK_RACE'
                            ? 'bg-emerald-500 text-slate-950'
                            : 'text-slate-300'
                        }`}
                      >
                        Single Map
                      </button>
                    </div>
                  ) : (
                    <div className="text-sm font-bold text-white mb-3">
                      {room.mode === 'CHAMPIONSHIP' ? '5-Round Grand Prix' : 'Single Map Race'}
                    </div>
                  )}

                  {/* Circuit preview */}
                  <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 mb-3">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-bold text-white">
                        {TRACK_MAPS[room.mapId].name}
                      </span>
                      <span className="text-[11px] font-mono-num text-emerald-400">
                        {TRACK_MAPS[room.mapId].laps} Laps
                      </span>
                    </div>
                    <svg viewBox="0 0 100 74" className="w-full h-16" aria-hidden="true">
                      <polygon
                        points={getCompiledTrack(room.mapId)
                          .minimapPoints.map(
                            (pt) => `${(pt.x * 100).toFixed(1)},${(pt.y * 74).toFixed(1)}`
                          )
                          .join(' ')}
                        fill="none"
                        stroke="#34d399"
                        strokeWidth="4.5"
                        strokeLinejoin="round"
                      />
                    </svg>
                    {isHost && room.mode === 'QUICK_RACE' && (
                      <div className="grid grid-cols-5 gap-1 mt-2">
                        {MAP_ORDER.map((id, i) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => onUpdateRoomSettings({ mapId: id })}
                            className={`py-1 rounded text-[11px] font-mono-num font-bold cursor-pointer ${
                              room.mapId === id
                                ? 'bg-emerald-500 text-slate-950'
                                : 'bg-slate-800 text-slate-400 hover:text-white'
                            }`}
                          >
                            M{i + 1}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {room.matchMode === 'FFA' && humanPlayers.length >= 2 && humanPlayers.length < 4 && (
                    isHost ? (
                      <button
                        type="button"
                        onClick={() => onUpdateRoomSettings({ fillAiBots: !room.fillAiBots })}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-xs font-medium cursor-pointer ${
                          room.fillAiBots
                            ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
                            : 'bg-slate-900 border-slate-800 text-slate-400'
                        }`}
                      >
                        <span>Fill empty grid slots with AI</span>
                        <span className="font-mono-num font-bold">
                          {room.fillAiBots ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    ) : (
                      <div className="text-xs text-slate-400">
                        AI Fill: <span className="text-slate-200 font-semibold">{room.fillAiBots ? 'Enabled' : 'Disabled'}</span>
                      </div>
                    )
                  )}
                </div>
              </div>
            </div>

            {/* Bottom Lobby Action Row */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-800">
              <button
                type="button"
                onClick={onLeaveRoom}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-semibold cursor-pointer"
              >
                Leave Room
              </button>

              {isHost ? (
                <button
                  type="button"
                  disabled={totalCarsInRoom < 2}
                  onClick={onStartRace}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-display text-lg font-extrabold tracking-wide cursor-pointer disabled:cursor-not-allowed"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>
                    {totalCarsInRoom < 2 ? 'Waiting for 2+ Racers' : 'Start Race · Draft Cards'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onToggleReady(!me?.ready)}
                  className={`inline-flex items-center gap-2 px-6 py-3 rounded-xl font-display text-lg font-extrabold tracking-wide cursor-pointer ${
                    me?.ready
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                  }`}
                >
                  <Check className="w-4 h-4 stroke-[3]" />
                  <span>{me?.ready ? 'Ready! Waiting for Host' : 'Mark Ready'}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
